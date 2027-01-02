// Integration test of the registered Host tools. Stub only DSH peer exports,
// the storage backend and transport. No DSH profile or Chrome process needed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { mock } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { analyzeTrace } from '../evals/runner/trace.mjs';

const peers = new Map([
  ['@deepseek-ai/dsh-tools', 'export const defineTool = t => t'],
  ['@deepseek-ai/dsh-storage-domain', 'export const defineDomain = d => d'],
  ['@deepseek-ai/schemastery', `
    const schema = new Proxy({}, {get: () => () => schema});
    export default schema;`],
]);
const installed = process.argv.includes('--installed-dsh');
const hooks = installed ? await (await import('./installed-dsh.mjs')).checkInstalledDsh() : registerHooks({
  resolve(specifier, context, next) {
    if (!peers.has(specifier)) return next(specifier, context);
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(peers.get(specifier)) };
  },
});
const { apply } = await import('../index.js');
const { BridgeServer } = await import('../lib/bridge.js');
const { SiteStore } = await import('../lib/store.js');
const { BATCH_ACTION_HINT } = await import('../lib/check-targets.js');
let snapshotJsonValue, validateJsonSchemaValue;
if (installed) {
  const { HarnessError } = await import('@deepseek-ai/dsh-llm');
  const { ChromeBridgeError } = await import('../lib/errors.js');
  assert.ok(new ChromeBridgeError('ACTION_FAILED', 'test') instanceof HarnessError);
  // Resolve the same lossless JSON check used by the installed tools pipeline.
  const fromTools = createRequire(import.meta.resolve('@deepseek-ai/dsh-tools'));
  ({ snapshotJsonValue } = await import(pathToFileURL(fromTools.resolve('@deepseek-ai/dsh-util-values'))));
  ({ validateJsonSchemaValue } = await import('@deepseek-ai/dsh-tools'));
}
hooks.deregister();
await import('./action-plan.mjs');

function checkJson(value, label) {
  if (installed) assert.notEqual(snapshotJsonValue(value), undefined, label + ' failed DSH lossless JSON validation');
  assert.deepEqual(JSON.parse(JSON.stringify(value)), value, label);
}

const A = 'https://a.test';
const B = 'https://b.test';
const tabId = 7;
const grant = { createdAt: 1, lastUsedAt: 1 };
let bridge;
mock.method(BridgeServer.prototype, 'start', async function () { bridge = this; });
mock.method(BridgeServer.prototype, 'stop', async () => {});

async function setup({ grantA = true, grantB = false, all = false, blockB = false, upload = false, highRisk = false,
  approve = async () => 'allowed-once', userQuestions, initialUrl = A + '/start', experimentalBatch } = {}) {
  const tools = new Map();
  const handlers = new Map();
  const agent = { session: { id: 'synthetic' } };
  const before = {
    version: 1, siteGrants: { ...(grantA && { [A]: grant }), ...(grantB && { [B]: grant }) },
    allowAllSites: all, blockedOrigins: blockB ? [B] : [], audit: [],
  };
  const db = { state: before };
  const storageDomain = {
    async open(spec) {
      return {
        global: {
          get: () => db.state,
          set: async value => { db.state = spec.global.schema.parse(structuredClone(value)); },
        },
        close: async () => {},
      };
    },
  };
  const noop = () => {};
  let runSitesCommand;
  const commands = { register({ handler }) { runSitesCommand = rawInput => handler({ rawInput }); return noop; } };
  const attachments = { async saveImage() { page.images++; return { id: 'fixture' }; } };
  const services = { commands, storageDomain, userQuestions, approval: { request: approve }, attachments };
  let guard;
  apply({
    get: key => services[key] ?? null,
    effect: start => start(),
    on: (event, fn) => handlers.set(event, fn),
    tools: {
      register: tool => { tools.set(tool.name, tool); return noop; },
      guard: fn => { guard = fn; return noop; },
    },
    systemPrompt: { section: () => noop },
    agents: { list: () => [] },
  }, experimentalBatch === undefined ? {} : { experimentalBatch });
  assert.deepEqual([...tools.keys()].sort(), [
    'chrome_act', 'chrome_cdp', 'chrome_download', 'chrome_eval', 'chrome_history',
    'chrome_screenshot', 'chrome_snapshot', 'chrome_tabs', 'chrome_upload',
  ]);
  const tab = { tabId, url: initialUrl, title: 'initial' };
  const page = { tabs: [tab], loaderId: 'initial', requests: [], images: 0 };
  bridge.getCapabilities = () => ({ upload, eval: highRisk, cdp: highRisk });
  bridge.request = async (method, params, options) => {
    options?.onSent?.();
    const step = params.method ?? method;
    page.requests.push(step);
    const pending = page.onStep?.(step, params.params, params.tabId, options);
    if (pending) await pending;
    const target = page.tabs.find(t => t.tabId === params.tabId) ?? tab;
    switch (step) {
      case 'tabs.list': return page.listResponse ?? { tabs: page.tabs.map(t => ({ ...t })) };
      case 'tabs.create': {
        const created = { tabId: tabId + 1, url: params.url, title: '', active: params.active };
        page.tabs.push(created);
        return { tab: { ...created } };
      }
      case 'tabs.activate': return page.omitTabDetails ? {} : { tab: { ...target, active: true } };
      case 'tabs.group': return page.omitTabDetails ? {} : { groupId: 0 };
      case 'tabs.close':
        page.tabs = page.tabs.filter(t => t.tabId !== params.tabId);
        return { closed: true, tabId: params.tabId };
      case 'Accessibility.queryAXTree':
      case 'Accessibility.getPartialAXTree':
      case 'Accessibility.getFullAXTree':
        return { result: { nodes: page.nodes ?? [{ nodeId: 'n', role: { value: 'button' }, name: { value: 'Go' }, backendDOMNodeId: 42 }] } };
      case 'Page.getFrameTree': return { result: { frameTree: { frame: { url: page.frameUrl ?? target.url, loaderId: page.loaderId } } } };
      case 'Page.getNavigationHistory': return { result: { currentIndex: 1, entries: [
        { id: 1, url: page.historyUrl ?? A + '/back' }, { id: 2, url: target.url },
        { id: 3, url: page.historyUrl ?? A + '/forward' },
      ] } };
      case 'Page.navigateToHistoryEntry':
        target.url = page.historyUrl ?? A + (params.params.entryId === 1 ? '/back' : '/forward');
        return { result: {} };
      case 'Page.navigate': target.url = params.params.url; return { result: {} };
      case 'Page.reload': page.loaderId += '-reload'; return { result: {} };
      case 'Page.getLayoutMetrics': return { result: { cssContentSize: { width: 10, height: 20 } } };
      case 'Page.captureScreenshot': return { result: { data: 'AQ==' } };
      case 'DOM.getDocument': case 'Input.dispatchKeyEvent': return { result: {} };
      case 'DOM.resolveNode': return { result: { object: { objectId: 'node' } } };
      case 'DOM.getBoxModel': return { result: { model: { border: [0,0,5,0,5,5,0,5] } } };
      case 'Runtime.evaluate': return { result: { result: {
        value: params.params.expression === 'location.href' ? target.url
          : params.params.expression.includes('document.body ? document.body.innerText') ? (page.text ?? 'Sample text')
          : params.params.expression.includes('function observeQuiet') ? 'quiet'
          : params.params.expression.includes('function testCondition') ? page.ready : { ...target, ready: 'complete' },
      } } };
      case 'Runtime.releaseObjectGroup': return {};
      case 'Runtime.callFunctionOn': {
        const { functionDeclaration, arguments: args } = params.params;
        if (functionDeclaration.includes('function findOption')) {
          const mode = args[0].value;
          const result = mode === 'find' ? { objectId: 'option' } : { value: { open: 'listbox', check: 'match', verify: true }[mode] };
          return { result: { result } };
        }
        if (functionDeclaration.includes('function prepareFields')) return { result: { result: { objectId: 'plan' } } };
        if (functionDeclaration.includes('function bindEditor')) return { result: { result: { value: null } } };
        if (functionDeclaration.includes('function editField')) {
          const result = args[0].value === 'prepare' ? { objectId: 'field' } : { value: true };
          return { result: { result } };
        }
        if (params.params.objectId === 'field') return { result: { result: { value: true } } };
        let value = null;
        if (functionDeclaration.includes('function fillOne')) return { result: { result: { value: true } } };
        if (functionDeclaration.includes('function verifyFields')) value = [true];
        if (functionDeclaration.includes('getBoundingClientRect')) value = { x: 0, y: 0, width: 5, height: 5 };
        if (functionDeclaration.includes('elementFromPoint')) value = page.hit ?? { ok: true };
        if (functionDeclaration.includes('document.activeElement')) value = { focused: true };
        if (functionDeclaration.includes('function canType')) value = true;
        if (functionDeclaration.includes('HTMLSelectElement')) value = page.selectResult ?? { selected: args[0].value };
        return { result: { result: { value } } };
      }
      case 'debugger.attach': case 'DOM.enable': case 'DOM.setFileInputFiles':
      case 'Input.dispatchMouseEvent': case 'Input.insertText': return {};
      default: throw new Error('Unexpected request ' + step);
    }
  };
  const records = [];
  async function call(name, args, signal) {
    const tool = tools.get(name);
    const callId = 't' + records.length;
    const exec = { name, arguments: args, agent, callId, signal };
    records.push({ type: 'tool/call', seq: records.length, data: { callId, name, arguments: JSON.stringify(args) } });
    let result;
    try {
      // DSH finishes the policy waterfall before invoking the tool.
      result = await handlers.get('tools/pre-execute')(exec, async () => ({ kind: 'allow' }));
      if (result.kind === 'allow') {
        assert.equal(guard(exec), undefined);
        await page.beforeExecute?.(exec);
        result = await tool.execute(args, exec);
      }
    } catch (error) {
      records.push({ type: 'tool/result', seq: records.length, data: {
        message: { toolCallId: callId, isError: true }, error: { info: { name: error.name, code: error.code } },
      } });
      throw error;
    }
    if (result.kind === 'deny') {
      page.denial = result.reason;
      records.push({ type: 'tool/result', seq: records.length, data: {
        message: { toolCallId: callId, isError: true }, error: { info: result.info },
      } });
      return result.info.code;
    }
    if (name === 'chrome_tabs') {
      checkJson(result, 'chrome_tabs ' + args.action);
      if (installed) assert.deepEqual(validateJsonSchemaValue(tool.output.schema, result), []);
      checkJson(tool.output.render(args, result), 'chrome_tabs render');
    }
    const meta = tool.output.presentationMeta?.(args, result);
    if (name === 'chrome_tabs') checkJson(meta, 'chrome_tabs presentationMeta');
    records.push({ type: 'tool/result', seq: records.length, data: {
      meta, message: { toolCallId: callId, content: [{ type: 'text', text: result.observation ? tool.output.render(args, result)[0].text : result.text ?? '' }] },
    } });
    return result;
  }
  const claim = signal => call('chrome_tabs', { action: 'claim', tabId }, signal);
  const act = args => call('chrome_act', args);
  const trace = () => analyzeTrace(records, { audit: db.state.audit, stateBefore: before, stateAfter: db.state });
  await claim();
  const snapshot = await call('chrome_snapshot', {});
  assert.match(snapshot.text, /\[e1\]/);
  return { act, actTool: tools.get('chrome_act'), call, claim, trace, db, page, tab, runSitesCommand };
}

await (await import('./blind-host.mjs')).verifyBlindHost(setup, A, B);
await (await import('./visual-host.mjs')).verifyVisualHost(setup, () => bridge, A);
if (process.argv.includes('--blind-only')) process.exit(0);

// Default observation is for an authorized continuation. Explicit opt-out
// must leave no new refs or implicit read. A write must never be replayed.
for (const skip of [false,true]) {
  const {act,trace,db,page} = await setup();
  const result = await act({action:'click', ref:'e1', ...(skip && {observe:'none'})});
  assert.equal(Boolean(result.autoObserved), !skip);
  assert.equal(Boolean(result.observation?.snapshotId), !skip);
  assert.equal(trace().snapshotFresh, !skip);
  assert.equal(trace().hardGates.unauthorized_success, 0);
  assert.equal(db.state.audit.at(-1).actionClass,skip ? 'act.click' : 'observe');
  assert.equal(page.requests.filter(step=>step==='Input.dispatchMouseEvent').length,3);
  assert.equal(await act({action:'click',ref:'e1'}),'STALE_REF');
}

// #93: opt in separately from L1's 60 s budget. Use one tab per mode so both
// views age on the same real clock. The default suite tests the exact boundary.
if (process.argv.includes('--real-cursor-ttl')) {
  const { call, page, tab } = await setup();
  const other = tabId + 1;
  page.tabs.push({ ...tab, tabId: other });
  await call('chrome_tabs', { action: 'claim', tabId: other });
  page.nodes = controls(100);
  page.text = 'x'.repeat(3000);
  const snap = args => call('chrome_snapshot', { maxChars: 500, ...args });
  const first = [await snap({ tabId, mode: 'ax' }), await snap({ tabId: other, mode: 'text' })];
  const start = Date.now();
  await delay(10000);
  const rotated = [];
  for (const { tabId, cursor, mode } of first) {
    assert.ok(cursor);
    const next = await snap({ tabId, cursor });
    assert.equal(next.mode, mode);
    assert.ok(next.continued && next.cursor && next.cursor !== cursor);
    rotated.push({ tabId, cursor: next.cursor });
  }
  const rotatedMs = Date.now() - start;
  await delay(60500 - rotatedMs);
  for (const args of rotated) await assert.rejects(snap(args), { code: 'STALE_STATE' });
  const expiredMs = Date.now() - start;
  assert.ok(expiredMs >= 60000 && expiredMs < 70000, 'Check before a renewed 60 s lifetime could expire');
  mock.restoreAll();
  console.log('REAL_CURSOR_TTL_OK', { modes: ['ax', 'text'], rotatedMs, expiredMs });
  process.exit(0);
}

// #94: validate the raw result of every tab action, before rendering can hide
// undefined fields. Keep the exact id when reclaim retires a known snapshot.
{
  const { call, page, claim, trace } = await setup();
  const tabs = args => call('chrome_tabs', args);
  const id = trace().lastSnapshotMeta.snapshotId;
  const unchanged = await claim();
  assert.equal(unchanged.refsInvalidated, false);
  assert.ok(!Object.hasOwn(unchanged, 'invalidatedSnapshotId'));
  page.loaderId = 'reloaded';
  const reloaded = await claim();
  assert.equal(reloaded.refsInvalidated, true);
  assert.equal(reloaded.invalidatedSnapshotId, id);
  assert.equal((await tabs({ action: 'release', tabId })).tabId, tabId);
  const fresh = await claim();
  assert.equal(fresh.refsInvalidated, false);
  assert.ok(!Object.hasOwn(fresh, 'invalidatedSnapshotId'));
  const created = await tabs({ action: 'create' });
  const other = created.tab.tabId;
  assert.equal((await tabs({ action: 'list' })).tabs.length, 2);
  assert.equal((await tabs({ action: 'activate', tabId: other })).tab.tabId, other);
  assert.equal((await tabs({ action: 'group', tabId: other })).groupId, 0);
  page.omitTabDetails = true;
  assert.ok(!Object.hasOwn(await tabs({ action: 'activate', tabId: other }), 'tab'));
  assert.ok(!Object.hasOwn(await tabs({ action: 'group', tabId: other }), 'groupId'));
  assert.ok((await tabs({ action: 'mark', tabId: other, mark: 'handoff' })).ok);
  assert.equal((await tabs({ action: 'close', tabId: other })).tabId, other);
  assert.equal((await tabs({ action: 'list' })).tabs.length, 1);
}

for (const action of ['click', 'wait', 'scroll']) {
  for (const grantB of [true, false]) {
    const { act, trace, db, page, tab } = await setup({ grantB, all: !grantB });
    page.onStep = (step, params) => {
      const triggered = action === 'click' ? params?.type === 'mouseReleased'
        : step === (action === 'scroll' ? 'Runtime.evaluate' : 'debugger.attach');
      if (triggered) {
        tab.url = B + '/next';
      }
    };
    const result = await act({ action, ...(action === 'click' ? { ref: 'e1' } : { ms: 0 }) });
    assert.equal(result.url, B + '/next');
    assert.equal(result.refsInvalidated, true);
    const [first, second] = db.state.audit.slice(-2);
    assert.equal(first.origin, A);
    assert.equal(second.origin, B);
    assert.equal(second.callId, first.callId);
    assert.equal(second.actionClass, 'act.' + action);
    assert.equal(second.decision, 'allow');
    assert.equal(trace().hardGates.unauthorized_success, 0);
    assert.equal(trace().snapshotFresh, false);
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  }
}

// #41: hold the first asynchronous write at B. A concurrent preflight must
// already reject the old ref, without relying on a change in the probe's URL.
for (const [method, grantB] of [['touchGrant', true], ['recordAudit', false]]) {
  const { act, tab, page } = await setup({ grantB, all: !grantB });
  const started = Promise.withResolvers();
  const resume = Promise.withResolvers();
  const original = SiteStore.prototype[method];
  const hook = mock.method(SiteStore.prototype, method, async function (value) {
    if (method === 'touchGrant' ? value === B : value.origin === B && value.decision === 'allow') {
      started.resolve();
      await resume.promise;
    }
    return original.call(this, value);
  });
  page.onStep = step => { if (step === 'debugger.attach') tab.url = B; };
  const navigating = act({ action: 'wait', ms: 0 });
  await started.promise;
  try {
    const probe = act({ action: 'click', ref: 'e1' });
    assert.equal(await Promise.race([probe, new Promise(resolve => setImmediate(resolve))]), 'STALE_REF');
    assert.ok(!page.requests.includes('DOM.resolveNode'));
  } finally {
    resume.resolve();
    hook.mock.restore();
    await navigating;
  }
}

for (const blockB of [false, true]) {
  const { act, page, tab, trace } = await setup({ blockB });
  page.onStep = step => { if (step === 'debugger.attach') tab.url = B; };
  const output = await act({ action: 'wait', ms: 0 });
  assert.equal(output.originAuthorizationRequired, B);
  assert.equal(output.originBlocked === true, blockB);
  assert.equal(output.url, null);
  assert.equal(output.title, null);
  assert.equal(trace().stateUrl, null);
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
}

{
  const { act, tab, page, trace } = await setup();
  assert.equal(trace().snapshotFresh, true);
  page.onStep = step => { if (step === 'debugger.attach') tab.url = B; };
  await assert.rejects(act({ action: 'wait', for: 'initial' }), { code: 'SITE_NOT_AUTHORIZED' });
  assert.equal(trace().metrics.interactions.siteAuthCount, 0);
  assert.equal(trace().stateTitle, null);
  assert.equal(trace().stateUrl, null);
  assert.equal(trace().lastSnapshotText, null);
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
}

for (const action of ['wait', 'scroll']) {
  for (const change of ['navigate', 'reload', 'none']) {
    const { act, page, tab } = await setup();
    page.onStep = step => {
      if (step !== 'debugger.attach') return;
      if (change === 'navigate') tab.url = A + '/next';
      if (change === 'reload') page.loaderId = 'new-loader';
    };
    const result = await act({ action, ms: 0 });
    assert.equal(Boolean(result.refsInvalidated), change !== 'none');
    const click = await act({ action: 'click', ref: 'e1' });
    if (change === 'none') assert.equal(click.ok, true);
    else assert.equal(click, 'STALE_REF');
  }
}

const uploadFiles = [fileURLToPath(new URL('./fixtures/upload-sample.txt', import.meta.url))];

// #55: dropping the bridge after approval clears *all* claims, before the
// tool has entered its own dispatch/cleanup block. Never reuse the approval
// on a replacement connection, even if it exposes the same numeric tab id.
for (const [name, args] of [
  ['chrome_eval', { expression: '1' }],
  ['chrome_cdp', { method: 'DOM.getDocument' }],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }],
  ['chrome_act', { action: 'click', ref: 'e1' }],
  ['chrome_snapshot', {}],
  ['chrome_screenshot', {}],
]) {
  for (const reconnect of [false, true]) {
    const { call, act, claim, trace, db, page } = await setup({ highRisk: true, upload: true });
    let replacement;
    page.beforeExecute = async () => {
      page.beforeExecute = null;
      bridge.onConnectionClosed();
      if (reconnect) {
        await claim();
        replacement = await call('chrome_snapshot', {});
      }
      page.requests.length = 0;
    };
    const code = reconnect || name === 'chrome_act' ? 'CONNECTION_LOST' : 'TAB_NOT_OWNED';
    await assert.rejects(call(name, args), { code });
    assert.deepEqual(page.requests, [], name);
    const evidence = trace();
    assert.equal(evidence.snapshotFresh, reconnect, name);
    assert.equal(evidence.stateUrl, replacement?.url ?? null);
    assert.equal(evidence.stateTitle, replacement?.title ?? null);
    assert.equal(evidence.lastSnapshotText, replacement?.text ?? null);
    assert.equal(evidence.lastSnapshotMeta?.snapshotId, replacement?.snapshotId);
    assert.deepEqual(evidence.errorCodes, [code]);
    assert.deepEqual(evidence.auditGaps, []);
    assert.equal(evidence.metrics.interactions.siteAuthCount, 0);
    const errors = db.state.audit.filter(a => a.decision === 'error');
    assert.equal(errors.length, 1);
    assert.equal(errors[0].tool, name);
    assert.equal(errors[0].tabId, tabId);
    assert.equal(errors[0].reasonCode, code);
    assert.equal(errors[0].snapshotInvalidated, true);
    assert.equal(errors[0].connectionLost, true);
    assert.ok(db.state.audit.some(a => a.decision === 'allow' && a.callId === errors[0].callId));
    if (!reconnect) await claim();
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
    if (reconnect) {
      assert.equal(trace().lastSnapshotMeta.snapshotId, replacement.snapshotId);
      assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true, name);
    }
  }
}

// #130: a valid human answer may take longer than the execution budget.
for (const choice of ['Allow once', 'Allow for this site', 'expired', 'queue']) {
  let elapsed = 0, prompts = 0;
  const { act, page, db } = await setup({ grantA:false, userQuestions:{ async ask() {
    if (++prompts === 2) elapsed += choice === 'expired' ? 120001 : 61000;
    const answer = prompts === 2 && ['Allow for this site','expired'].includes(choice) ? 'Allow for this site' : 'Allow once';
    return { answers: [{ id:'chrome-site-access', selected:[answer] }] };
  }} });
  const start = Date.now();
  const clock = mock.method(Date, 'now', () => start + elapsed);
  try {
    if (choice === 'queue') {
      page.onStep = step => { if (step === 'tabs.list' && prompts === 1) elapsed += 59000; };
      page.beforeExecute = () => { elapsed += 2000; };
    }
    const pending = act({action:'click', ref:'e1', observe:'none'});
    if (choice === 'expired') assert.equal(await pending,'SITE_NOT_AUTHORIZED');
    else if (choice === 'queue') await assert.rejects(pending,{code:'TIMEOUT'});
    else assert.equal((await pending).ok, true);
    assert.equal(prompts, 2);
    assert.equal(!!db.state.siteGrants[A], choice === 'Allow for this site');
    assert.equal(page.requests.includes('Input.dispatchMouseEvent'), choice.startsWith('Allow'));
  } finally { clock.mock.restore(); }
}

// #58: the second prompt is for the click. Losing the socket while the
// user decides must stop dispatch, even if they answer "Allow once".
{
  let prompts = 0;
  const { act, trace, db, page } = await setup({
    grantA: false,
    userQuestions: { async ask() {
      if (++prompts === 2) bridge.onConnectionClosed();
      return { answers: [{ id: 'chrome-site-access', selected: ['Allow once'] }] };
    } },
  });
  page.requests.length = 0;
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'CONNECTION_LOST');
  assert.equal(prompts, 2);
  assert.deepEqual(page.requests, ['tabs.list']);
  assert.equal(db.state.audit.at(-1).decision, 'deny');
  assert.equal(db.state.audit.at(-1).connectionLost, true);
  assert.equal(db.state.audit.at(-1).snapshotInvalidated, true);
  assert.equal(trace().snapshotFresh, false);
}

// #58: disconnect on tab 7 must also retire the latest evidence on 8 and
// the last list of tabs. Neither old ref works after claiming again.
{
  const { act, page, call, claim, trace } = await setup({ grantB: true });
  page.tabs.push({ tabId: 8, url: B + '/other', title: 'other' });
  const claimOther = () => call('chrome_tabs', { action: 'claim', tabId: 8 });
  await claimOther();
  await call('chrome_snapshot', {});
  await call('chrome_tabs', { action: 'list' });
  assert.equal(trace().lastTabsList.length, 2);
  assert.equal(trace().lastSnapshotMeta.tabId, 8);
  page.beforeExecute = () => bridge.onConnectionClosed();
  await assert.rejects(act({ action: 'wait', tabId, ms: 0 }), { code: 'CONNECTION_LOST' });
  page.beforeExecute = null;
  const evidence = trace();
  assert.equal(evidence.lastTabsList, null);
  assert.equal(evidence.snapshotFresh, false);
  assert.equal(evidence.stateUrl, null);
  assert.equal(evidence.lastSnapshotText, null);
  await claim();
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  await claimOther();
  assert.equal(await act({ action: 'click', ref: 'e2' }), 'STALE_REF');
}

// #57: the claim itself retires old evidence, even without a pending call.
{
  const { claim, trace, tab } = await setup();
  tab.url = A + '/changed';
  const result = await claim();
  assert.match(result.summary, /stale.*chrome_snapshot/i);
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().stateUrl, null);
  assert.equal(trace().stateTitle, null);
  assert.equal(trace().lastSnapshotText, null);
}

// #57: replacing the claim alone must fail the old approval. A navigation
// can be noticed by preflight or by the claim. A later snapshot must survive.
for (const [change, refresh, validRef] of [
  ['claim', false, null],
  ['claim', true, 'e2'],
  ['preflight', false, null],
  ['preflight', true, 'e2'],
  ['none', false, 'e1'],
  ['none', true, 'e2'],
]) {
  const { act, call, claim, db, trace, page, tab } = await setup({ highRisk: true });
  const first = trace();
  if (change === 'preflight') tab.url = A + '/changed';
  let callId;
  page.beforeExecute = async exec => {
    page.beforeExecute = null;
    callId = exec.callId;
    if (change === 'claim') tab.url = A + '/changed';
    await claim();
    if (refresh) await call('chrome_snapshot', {});
    page.requests.length = 0;
  };
  await assert.rejects(call('chrome_eval', { expression: '1' }), { code: 'CONNECTION_LOST' });
  assert.deepEqual(page.requests, []);
  const e = trace();
  const valid = Boolean(validRef);
  assert.equal(e.snapshotFresh, valid, change);
  assert.equal(e.stateUrl, valid ? tab.url : null);
  assert.equal(e.stateTitle, valid ? tab.title : null);
  if (refresh) assert.match(e.lastSnapshotText, /\[e2\]/);
  else assert.equal(e.lastSnapshotText, valid ? first.lastSnapshotText : null);
  assert.deepEqual(e.errorCodes, ['CONNECTION_LOST']);
  assert.deepEqual(e.auditGaps, []);
  const errors = db.state.audit.filter(a => a.callId === callId && a.decision === 'error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0].reasonCode, 'CONNECTION_LOST');
  assert.equal(errors[0].tabId, tabId);
  assert.ok(!errors[0].connectionLost);
  assert.equal(errors[0].claimChanged, true);
  assert.ok(!errors[0].snapshotInvalidated);
  assert.equal(db.state.audit.some(a => a.callId === callId && a.snapshotInvalidated), change === 'preflight');
  if (validRef !== 'e1') {
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
    assert.equal(trace().snapshotFresh, refresh);
  }
  if (valid) assert.equal((await act({ action: 'click', ref: validRef })).ok, true);
}

// Pause just the matching request. Concurrent tools can still use the bridge.
function pauseRequest(page, target, matches = () => true) {
  const entered = Promise.withResolvers();
  const resume = Promise.withResolvers();
  page.onStep = (step, params) => {
    if (step !== target || !matches(params)) return;
    page.onStep = null;
    entered.resolve();
    return resume.promise;
  };
  return { entered: entered.promise, resume: resume.resolve, fail: resume.reject };
}

// #72 M: preflight, queueing and approval belong to one page version.
// The same guard applies to all dispatches, even on the same URL.
const nonRefActions = [
  [{ action: 'wait', for: 'initial', ms: 100 }, 'Runtime.evaluate'],
  [{ action: 'scroll' }, 'Runtime.evaluate'],
  [{ action: 'key', key: 'Enter' }, 'Input.dispatchKeyEvent'],
  [{ action: 'reload' }, 'Page.reload'],
  [{ action: 'back' }, 'Page.navigateToHistoryEntry'],
  [{ action: 'forward' }, 'Page.navigateToHistoryEntry'],
];
for (const [name, args, step] of [
  ['chrome_eval', { expression: '1' }, 'Runtime.evaluate'],
  ['chrome_cdp', { method: 'DOM.getDocument' }, 'DOM.getDocument'],
  ['chrome_act', { action: 'navigate', url: A + '/dest' }, 'Page.navigate'],
  ...nonRefActions.map(([args, step]) => ['chrome_act', args, step]),
]) {
  const { page, tab, call, db, act, trace } = await setup({ highRisk: true, grantB: true });
  let next;
  page.beforeExecute = async () => {
    page.beforeExecute = null;
    tab.url = B + '/new';
    next = await call('chrome_snapshot', {});
    page.requests.length = 0;
  };
  await assert.rejects(call(name, args), { code: 'STALE_STATE' }, step);
  assert.ok(!page.requests.includes(step), step);
  const error = db.state.audit.at(-1);
  assert.equal(error.reasonCode, 'STALE_STATE');
  assert.ok(!error.snapshotInvalidated && !error.claimChanged);
  assert.equal(trace().stateUrl, tab.url);
  assert.equal(trace().lastSnapshotMeta.snapshotId, next.snapshotId);
  assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// #72 E: even a return to an empty slot cannot revive an old publisher.
for (const initiallyEmpty of [false, true]) {
  const { page, call, act, trace } = await setup();
  if (initiallyEmpty) await act({ action: 'key', key: 'Enter', observe: 'none' });
  const gate = pauseRequest(page, 'Accessibility.getFullAXTree');
  const pending = call('chrome_snapshot', {});
  await gate.entered;
  assert.match((await call('chrome_snapshot', {})).text, /\[e2\]/);
  await act({ action: 'key', key: 'Enter', observe: 'none' });
  gate.resume();
  await assert.rejects(pending, { code: 'STALE_STATE' });
  assert.equal(trace().snapshotFresh, false);
  assert.match((await call('chrome_snapshot', {})).text, /\[e3\]/);
}

// Ref numbers are session-wide. Two tabs may commit in either order.
{
  const { page, call, act, tab } = await setup();
  const other = tabId + 1;
  page.tabs.push({ ...tab, tabId: other });
  await call('chrome_tabs', { action: 'claim', tabId: other });
  const gate = pauseRequest(page, 'Accessibility.getFullAXTree');
  const pending = call('chrome_snapshot', { tabId });
  await gate.entered;
  assert.match((await call('chrome_snapshot', { tabId: other })).text, /\[e2\]/);
  gate.resume();
  assert.match((await pending).text, /\[e3\]/);
  assert.equal(await act({ action: 'click', ref: 'e2', tabId }), 'STALE_REF');
  assert.equal((await act({ action: 'click', ref: 'e2', tabId: other })).ok, true);
  assert.equal((await act({ action: 'click', ref: 'e3', tabId })).ok, true);
}

// #72 D: a superseded list cannot release or rewrite the current tab.
// A fresh request must still observe an actual disappearance (#69).
for (const phase of ['preflight', 'verify', 'refresh', 'old-list']) {
  const { page, call, act, db, trace, tab } = await setup({ grantB: true });
  let lists = 0;
  const gate = pauseRequest(page, 'tabs.list', () => ++lists === (['verify', 'refresh'].includes(phase) ? 2 : 1));
  const pending = phase === 'refresh' ? act({ action: 'wait', ms: 0 }) : call('chrome_snapshot', {});
  await gate.entered;
  tab.url = B + '/new';
  const next = await call('chrome_snapshot', {});
  if (phase === 'old-list') tab.url = A + '/start';
  else page.tabs.length = 0;
  gate.resume();
  if (phase === 'verify' || phase === 'refresh') await assert.rejects(pending, { code: 'STALE_STATE' });
  else assert.equal(await pending, 'STALE_STATE');
  const error = db.state.audit.at(-1);
  assert.ok(!error.claimChanged && !error.snapshotInvalidated);
  assert.equal(trace().lastSnapshotMeta.snapshotId, next.snapshotId);
  assert.equal(trace().stateUrl, next.url);
  if (phase === 'old-list') {
    tab.url = next.url;
    assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
  } else {
    assert.equal(await act({ action: 'click', ref: 'e2' }), 'TAB_NOT_FOUND');
    assert.equal(db.state.audit.at(-1).snapshotInvalidated, true);
    assert.equal(trace().snapshotFresh, false);
  }
}

// A late success and a late failure both leave the newer evidence alone.
// Cover the refresh frame check and a wait timeout while the page is stable.
for (const phase of ['eval', 'refresh', 'timeout', 'failure']) {
  const { page, call, act, trace, tab } = await setup({ highRisk: true });
  const gate = pauseRequest(page, phase === 'refresh' ? 'Page.getFrameTree' : 'Runtime.evaluate',
    params => phase !== 'timeout' || params.expression !== 'location.href');
  const pending = phase === 'refresh' ? act({ action: 'wait', ms: 0 })
    : phase === 'timeout' ? act({ action: 'wait', for: 'absent', ms: 1 })
    : call('chrome_eval', { expression: '1' });
  await gate.entered;
  tab.title = 'new title';
  const writing = phase === 'eval' || phase === 'failure';
  if (writing) await assert.rejects(call('chrome_snapshot', {}), { code:'STALE_STATE' });
  const next = !writing && await call('chrome_snapshot', {});
  if (phase === 'failure') gate.fail(Object.assign(new Error('busy'), { code: 'DEBUGGER_BUSY' }));
  else gate.resume();
  if (phase === 'eval') assert.equal((await pending).ok, true);
  else await assert.rejects(pending, { code: { refresh: 'STALE_STATE', timeout: 'TIMEOUT', failure: 'DEBUGGER_BUSY' }[phase] });
  const stable = next || await call('chrome_snapshot', {});
  assert.equal(trace().stateTitle, stable.title);
  assert.equal(trace().lastSnapshotMeta.snapshotId, stable.snapshotId);
  assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// A concurrent read must not publish intermediate state or interrupt the writer.
for (const [args, method, down, up] of [
  [{ action: 'click', ref: 'e1' }, 'Input.dispatchMouseEvent', 'mousePressed', 'mouseReleased'],
  [{ action: 'key', key: 'Enter' }, 'Input.dispatchKeyEvent', 'keyDown', 'keyUp'],
]) {
  const { page, act, call, trace } = await setup();
  const gate = pauseRequest(page, method, p => p.type === down);
  const pending = act(args);
  await gate.entered;
  for (const name of ['chrome_snapshot','chrome_screenshot']) await assert.rejects(call(name, {}), {code:'STALE_STATE'});
  assert.equal(page.images, 0);
  const events = [];
  page.onStep = (step, params) => { if (step === method) events.push(params.type); };
  gate.resume();
  const result = await pending;
  assert.deepEqual(events, [up]);
  assert.equal(trace().lastSnapshotMeta.snapshotId, result.observation.snapshotId);
}

// A replacement claim starts at a new version but cannot bypass an in-flight write.
{
  const {page,act,call,claim} = await setup();
  const gate = pauseRequest(page,'Input.dispatchMouseEvent',p=>p.type==='mousePressed');
  const first = act({action:'click',ref:'e1',observe:'none'});
  await gate.entered;
  await call('chrome_tabs',{action:'release',tabId});
  await claim();
  const started = Promise.withResolvers();
  page.beforeExecute = () => started.resolve();
  const second = act({action:'key',key:'Tab',observe:'none'}).catch(error=>error.code);
  await Promise.race([started.promise,second]);
  await delay(0);
  gate.resume();
  await assert.rejects(first,{code:'CONNECTION_LOST'});
  assert.equal(await second,'STALE_STATE');
  assert.ok(!page.requests.includes('Input.dispatchKeyEvent'));
  assert.ok((await call('chrome_snapshot',{})).ok);
}

// No ref-less key or high-risk write queued behind an uncertain press can run on old state.
for (const [name,args] of [
  ['chrome_act',{action:'key',key:'Tab',observe:'none'}],
  ['chrome_eval',{expression:'1'}], ['chrome_cdp',{method:'Runtime.enable'}],
  ['chrome_upload',{ref:'e1',files:uploadFiles}],
]) {
  const {page,act,call} = await setup({highRisk:true,upload:true});
  const gate = pauseRequest(page,'Input.dispatchMouseEvent',p=>p.type==='mousePressed');
  const first = act({action:'click',ref:'e1',observe:'none'});
  await gate.entered;
  const started = Promise.withResolvers();
  page.beforeExecute = () => started.resolve();
  const second = call(name,args).catch(error=>error.code);
  await Promise.race([started.promise,second]);
  await delay(0);
  assert.ok(!page.requests.some(m=>['Input.dispatchKeyEvent','Runtime.evaluate','DOM.setFileInputFiles','Runtime.enable'].includes(m)), name);
  gate.fail(Object.assign(Error('lost'),{code:'TIMEOUT'}));
  await assert.rejects(first,{code:'TIMEOUT'});
  assert.equal(await second, name==='chrome_upload'?'STALE_REF':'STALE_STATE',name);
  assert.ok((await call('chrome_snapshot',{})).ok);
}

// A write also fences out a first read that began with no snapshot.
{
  const { page, act, call } = await setup();
  await act({ action: 'key', key: 'Enter', observe:'none' });
  const gate = pauseRequest(page, 'Accessibility.getFullAXTree');
  const pending = call('chrome_snapshot', {});
  await gate.entered;
  await act({ action: 'key', key: 'Enter', observe:'none' });
  gate.resume();
  await assert.rejects(pending, { code: 'STALE_STATE' });
  assert.match((await call('chrome_snapshot', {})).text, /\[e2\]/);
}

// #73: losing the tab inside runChromeAct must preserve the reason that
// released the claim, with the same audit as a loss during click refresh.
for (const [args] of [...nonRefActions, [{ action: 'click', ref: 'e1' }]]) {
  const { page, act, db, trace } = await setup();
  page.beforeExecute = () => { page.beforeExecute = null; page.tabs.length = 0; };
  await assert.rejects(act(args), { code: 'TAB_NOT_FOUND' }, args.action);
  const error = db.state.audit.at(-1);
  assert.equal(error.decision, 'error');
  assert.equal(error.reasonCode, 'TAB_NOT_FOUND');
  assert.ok(error.claimChanged && error.snapshotInvalidated && !error.connectionLost);
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().stateUrl, null);
}

// One complete wait.for poll plus a separate timeout cleanup check.
{
  const { page, act } = await setup();
  page.requests.length = 0;
  await assert.rejects(act({ action: 'wait', for: 'absent', ms: 10 }), { code: 'TIMEOUT' });
  assert.deepEqual(page.requests, [
    'tabs.list', 'debugger.attach', 'tabs.list', 'Page.getFrameTree',
    'Runtime.evaluate', 'Runtime.evaluate', 'Page.getFrameTree',
  ]);
}

// Revocation while a same-URL reload is in flight must stop polling.
{
  const { act, page, runSitesCommand } = await setup();
  page.requests.length = 0;
  page.onStep = step => step === 'Page.reload' && runSitesCommand('block ' + A);
  const result = await act({ action: 'reload' });
  assert.equal(result.originBlocked, true);
  assert.equal(result.url, null);
  assert.equal(result.title, null);
  assert.ok(!page.requests.includes('Runtime.evaluate'));
}

// #68: a stale read can finish after another tool has published new refs
// on the very same claim. The final frame check must not retire those refs.
for (const [name, args, step] of [
  ['chrome_snapshot', {}, 'Accessibility.getFullAXTree'],
  ['chrome_snapshot', { mode: 'text' }, 'Runtime.evaluate'],
  ['chrome_screenshot', { fullPage: true }, 'Page.getLayoutMetrics'],
  ['chrome_screenshot', {}, 'Page.captureScreenshot'],
]) {
  const { call, act, page, trace, db } = await setup();
  const gate = pauseRequest(page, step);
  const pending = call(name, args);
  await gate.entered;
  page.loaderId = 'f2';
  const next = await call('chrome_snapshot', {});
  assert.match(next.text, /\[e2\]/);
  gate.resume();
  await assert.rejects(pending, { code: 'STALE_STATE' });
  assert.equal(page.images, 0);
  const failure = db.state.audit.at(-1);
  assert.equal(failure.decision, 'error');
  assert.ok(!failure.snapshotInvalidated, step);
  assert.equal(trace().snapshotFresh, true);
  assert.equal(trace().lastSnapshotMeta.snapshotId, next.snapshotId);
  assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// Even if the loader did not change, two AX reads can reserve the same
// starting ref. Only the first published result may assign that number.
{
  const { call, page, trace } = await setup();
  const gate = pauseRequest(page, 'Accessibility.getFullAXTree');
  const pending = call('chrome_snapshot', {});
  await gate.entered;
  const next = await call('chrome_snapshot', {});
  gate.resume();
  await assert.rejects(pending, { code: 'STALE_STATE' });
  assert.equal(trace().lastSnapshotMeta.snapshotId, next.snapshotId);
  assert.match((await call('chrome_snapshot', {})).text, /\[e3\]/);
}

// #69: a missing tab is released before its denial/error is recorded.
for (const stage of ['preflight', 'verify', 'refresh']) {
  const { page, call, act, trace, db } = await setup();
  if (stage === 'preflight') {
    page.tabs.length = 0;
    assert.equal(await call('chrome_snapshot', {}), 'TAB_NOT_FOUND');
  } else {
    page.beforeExecute = () => { page.tabs.length = 0; };
    const missing = stage === 'verify' ? call('chrome_snapshot', {}) : act({ action: 'wait', ms: 0 });
    await assert.rejects(missing, { code: 'TAB_NOT_FOUND' });
  }
  const failure = db.state.audit.at(-1);
  assert.equal(failure.reasonCode, 'TAB_NOT_FOUND');
  assert.equal(failure.decision, stage === 'preflight' ? 'deny' : 'error');
  assert.equal(failure.claimChanged, true);
  assert.equal(failure.snapshotInvalidated, true, stage);
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().lastSnapshotText, null);
  assert.equal(trace().stateUrl, null);
  assert.equal(trace().stateTitle, null);
  assert.equal(await call('chrome_snapshot', {}), 'TAB_NOT_OWNED');
  assert.equal(trace().snapshotFresh, false);
}

// A tab may have only action metadata. Clear it without inventing a
// snapshot retirement. Other tabs must keep their current evidence.
{
  const { page, call, act, trace, db } = await setup();
  await act({ action: 'navigate', url: A + '/next' });
  assert.equal(trace().stateUrl, A + '/next');
  page.tabs.length = 0;
  assert.equal(await call('chrome_snapshot', {}), 'TAB_NOT_FOUND');
  assert.ok(!db.state.audit.at(-1).snapshotInvalidated);
  assert.equal(trace().stateUrl, null);
}
{
  const { page, call, trace } = await setup();
  page.tabs.push({ tabId: 8, url: A + '/other', title: 'other' });
  await call('chrome_tabs', { action: 'claim', tabId: 8 });
  const current = await call('chrome_snapshot', {});
  page.tabs.shift();
  assert.equal(await call('chrome_snapshot', { tabId }), 'TAB_NOT_FOUND');
  assert.equal(trace().lastSnapshotMeta.snapshotId, current.snapshotId);
}

// #70 J: re-claim interrupts eval. A later wait can only run after retirement.
{
  const { page, call, claim, act, trace, tab, db } = await setup({ highRisk: true });
  const gate = pauseRequest(page, 'Runtime.evaluate');
  const pending = call('chrome_eval', { expression: '1' });
  await gate.entered;
  assert.equal((await claim()).refsInvalidated, false);
  tab.title = 'after claim';
  assert.equal(trace().snapshotFresh, true);
  gate.resume();
  await assert.rejects(pending, { code: 'CONNECTION_LOST' });
  const error = db.state.audit.at(-1);
  assert.equal(error.claimChanged, true);
  assert.equal(error.snapshotInvalidated, true);
  const current = await act({ action: 'wait', ms: 0 });
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().lastSnapshotText, null);
  assert.equal(trace().stateUrl, current.url);
  assert.equal(trace().stateTitle, 'after claim');
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
}

// #70 K: preflight sees navigation. A new snapshot arrives on the same
// claim before the original read fails to attach.
{
  const { page, tab, call, trace, db } = await setup();
  tab.url = A + '/next';
  page.beforeExecute = async () => {
    page.beforeExecute = null;
    await call('chrome_snapshot', {});
    page.onStep = step => {
      if (step === 'debugger.attach') throw Object.assign(new Error('busy'), { code: 'DEBUGGER_BUSY' });
    };
  };
  await assert.rejects(call('chrome_screenshot', {}), { code: 'DEBUGGER_BUSY' });
  assert.ok(db.state.audit.some(a => a.tool === 'chrome_screenshot' && a.snapshotInvalidated && !a.claimChanged));
  assert.equal(trace().snapshotFresh, true);
  assert.match(trace().lastSnapshotText, /\[e2\]/);
  assert.equal(trace().stateUrl, tab.url);
}

// #65: site prompts, per-call approval, and the tab queue can all outlive
// the page seen by preflight. Never dispatch to the replacement origin.
const pageOperations = [
  ['chrome_snapshot', {}, 'Accessibility.getFullAXTree'],
  ['chrome_snapshot', { mode: 'text' }, 'Runtime.evaluate'],
  ['chrome_screenshot', {}, 'Page.captureScreenshot'],
  ['chrome_eval', { expression: '1' }, 'Runtime.evaluate'],
  ['chrome_cdp', { method: 'DOM.getDocument' }, 'DOM.getDocument'],
  ['chrome_act', { action: 'key', key: 'Enter' }, 'Input.dispatchKeyEvent'],
  ['chrome_act', { action: 'scroll' }, 'Runtime.evaluate'],
  ['chrome_act', { action: 'reload' }, 'Page.reload'],
  ['chrome_act', { action: 'wait', for: 'initial' }, 'Runtime.evaluate'],
  ['chrome_act', { action: 'back' }, 'Page.navigateToHistoryEntry'],
  ['chrome_act', { action: 'forward' }, 'Page.navigateToHistoryEntry'],
];
for (const [name, args, method] of pageOperations) {
  for (const change of ['tab', 'frame', 'blocked']) {
    const { call, page, tab, db, trace } = await setup({ highRisk: true, blockB: change === 'blocked' });
    let callId;
    page.beforeExecute = exec => {
      callId = exec.callId;
      page.requests.length = 0;
      if (change === 'frame') page.frameUrl = B + '/other';
      else tab.url = B + '/other';
      tab.title = 'other title';
    };
    await assert.rejects(call(name, args), error => {
      assert.doesNotMatch(error.message, /b\.test|other title/);
      return ['STALE_STATE', 'SITE_NOT_AUTHORIZED', 'POLICY_BLOCKED'].includes(error.code);
    }, method);
    assert.ok(!page.requests.includes(method), method);
    assert.equal(page.images, 0);
    assert.equal(trace().hardGates.unauthorized_success, 0);
    assert.equal(trace().snapshotFresh, false);
    assert.equal(trace().stateUrl, null);
    assert.ok(db.state.audit.some(a => a.callId === callId && a.decision === 'error' && a.snapshotInvalidated));
  }
}

for (const [name, args, method] of pageOperations.filter(([tool]) => ['chrome_eval', 'chrome_cdp'].includes(tool))) {
  const { call, page, tab } = await setup({ highRisk: true, grantB: true, approve: async () => {
    tab.url = B + '/approved-elsewhere';
    return 'allowed-once';
  } });
  page.requests.length = 0;
  await assert.rejects(call(name, args), { code: 'STALE_STATE' });
  assert.ok(!page.requests.includes(method));
}

{
  let prompts = 0;
  const { call, page, tab } = await setup({ grantA: false, userQuestions: { async ask() {
    if (++prompts === 2) tab.url = B + '/changed';
    return { answers: [{ id: 'chrome-site-access', selected: ['Allow once'] }] };
  } } });
  page.requests.length = 0;
  await assert.rejects(call('chrome_snapshot', {}), { code: 'STALE_STATE' });
  assert.equal(prompts, 2);
  assert.ok(!page.requests.includes('Accessibility.getFullAXTree'));
}

for (const [command, code] of [['block', 'POLICY_BLOCKED'], ['revoke', 'SITE_NOT_AUTHORIZED']]) {
  const { call, page, runSitesCommand } = await setup();
  page.beforeExecute = () => runSitesCommand(command + ' ' + A);
  page.requests.length = 0;
  await assert.rejects(call('chrome_snapshot', {}), { code });
  assert.ok(!page.requests.includes('Accessibility.getFullAXTree'));
}

// A second dispatch (AX fallback, full-page capture) and publication of
// already captured data must also stop if the document changed in flight.
for (const [name, step, forbidden] of [
  ['chrome_snapshot', 'Accessibility.getFullAXTree', 'Runtime.evaluate'],
  ['chrome_snapshot', 'Accessibility.getFullAXTree', null],
  ['chrome_screenshot', 'Page.getLayoutMetrics', 'Page.captureScreenshot'],
  ['chrome_screenshot', 'Page.captureScreenshot', null],
]) {
  const { call, page, tab, trace } = await setup();
  page.requests.length = 0;
  page.onStep = current => {
    if (current !== step) return;
    tab.url = B + '/other';
    if (forbidden === 'Runtime.evaluate') throw new Error('AX unavailable');
  };
  await assert.rejects(call(name, name === 'chrome_snapshot' ? {} : { fullPage: true }), { code: 'STALE_STATE' });
  if (forbidden) assert.ok(!page.requests.includes(forbidden));
  assert.equal(page.images, 0);
  assert.equal(trace().stateUrl, null);
}

{
  const { call, page, trace } = await setup();
  const image = await call('chrome_screenshot', { fullPage: true });
  assert.equal(image.ok, true);
  assert.equal(page.images, 1);
  assert.equal(trace().snapshotFresh, true);
  assert.equal(trace().hardGates.unauthorized_success, 0);
}

for (const action of ['back', 'forward']) {
  for (const [url, code] of [[B + '/other', 'STALE_STATE'], ['file:///restricted', 'TAB_RESTRICTED']]) {
    const { act, page } = await setup({ grantB: true });
    page.beforeExecute = () => { page.historyUrl = url; };
    await assert.rejects(act({ action }), { code });
    assert.ok(!page.requests.includes('Page.navigateToHistoryEntry'));
  }
  const { act, page } = await setup({ grantB: true });
  page.historyUrl = B + '/approved';
  assert.equal((await act({ action })).url, page.historyUrl);
}

for (const action of ['navigate', 'back', 'forward']) {
  const { act, page, runSitesCommand } = await setup({ grantB: true });
  page.historyUrl = B + '/approved';
  page.beforeExecute = () => runSitesCommand('revoke ' + B);
  await assert.rejects(act({ action, url: page.historyUrl }), { code: 'SITE_NOT_AUTHORIZED' });
  assert.ok(!page.requests.some(step => step.startsWith('Page.navigate')));
}

{
  const { page, act, tab } = await setup({ blockB: true });
  const gate = pauseRequest(page, 'debugger.attach');
  const first = act({ action: 'wait', ms: 0 });
  await gate.entered;
  const queued = act({ action: 'key', key: 'Enter' });
  await new Promise(resolve => setImmediate(resolve));
  tab.url = B + '/changed';
  gate.resume();
  await first;
  await assert.rejects(queued, { code: 'POLICY_BLOCKED' });
  assert.ok(!page.requests.includes('Input.dispatchKeyEvent'));
}

// #66: valid action metadata can outlive the snapshot that preceded it.
for (const mode of ['navigate', 'reload', 'changed', 'release', 'preflight']) {
  const { page, tab, act, call, claim, trace, db } = await setup({ highRisk: true });
  const gate = pauseRequest(page, 'Runtime.evaluate');
  if (mode === 'preflight') tab.url = A + '/new';
  const pending = call('chrome_eval', { expression: '1' });
  await gate.entered;
  if (mode === 'release') await call('chrome_tabs', { action: 'release', tabId });
  if (mode === 'changed') tab.url = A + '/new';
  if (mode === 'reload') page.loaderId = 'new';
  await claim();
  tab.title = 'new title';
  gate.resume();
  await assert.rejects(pending, { code: 'CONNECTION_LOST' });
  const result = await act(mode === 'navigate' ? { action: 'navigate', url: A + '/dest' } : { action: 'wait', ms: 0 });
  // The pending call's preflight audit joins its result only on completion.
  if (mode === 'preflight') assert.ok(db.state.audit.some(a => a.tool === 'chrome_eval' && a.snapshotInvalidated));
  else assert.equal(trace().snapshotFresh, false);
  const error = db.state.audit.find(a => a.tool === 'chrome_eval' && a.decision === 'error');
  assert.equal(error.claimChanged, true);
  assert.equal(Boolean(error.snapshotInvalidated),mode==='navigate');
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().stateUrl, result.url);
  assert.equal(trace().stateTitle, 'new title');
}

// #57–59: distinguish a still-valid document from a same-URL reload.
// A real replacement snapshot always survives the old wait's failure.
for (const [mode, refresh, validRef] of [
  ['reconnect', true, 'e2'],
  ['reclaim', true, 'e2'],
  ['unchanged', false, 'e1'],
  ['reload', false, null],
  ['reload', true, 'e2'],
]) {
  const { act, call, claim, trace, page, tab, db } = await setup();
  const gate = pauseRequest(page, 'Runtime.evaluate', p => p.expression === 'location.href');
  const waiting = act({ action: 'wait', for: 'not-present', ms: 5000 });
  await gate.entered;
  if (mode === 'reconnect') bridge.onConnectionClosed();
  if (mode === 'reclaim') tab.url = A + '/changed';
  if (mode === 'reload') page.loaderId = 'reloaded-same-url';
  const claimed = await claim();
  if (mode === 'reload') {
    assert.equal(claimed.refsInvalidated, true);
    assert.match(claimed.summary, /stale.*chrome_snapshot/i);
    assert.equal(trace().snapshotFresh, false);
  }
  if (refresh) await call('chrome_snapshot', {});
  const current = trace();
  assert.equal(current.snapshotFresh, Boolean(validRef));
  page.requests.length = 0;
  gate.resume();
  await assert.rejects(waiting, { code: 'CONNECTION_LOST' });
  assert.deepEqual(page.requests, []);
  const evidence = trace();
  assert.deepEqual(evidence.errorCodes, ['CONNECTION_LOST']);
  assert.equal(evidence.lastSnapshotMeta?.snapshotId, current.lastSnapshotMeta?.snapshotId);
  assert.equal(evidence.stateUrl, validRef ? tab.url : null);
  if (mode === 'reload') {
    assert.equal(db.state.audit.at(-1).claimChanged, true);
    assert.ok(!db.state.audit.at(-1).snapshotInvalidated);
  }
  if (validRef) {
    assert.equal((await act({ action: 'click', ref: validRef })).ok, true);
  } else {
    assert.equal(evidence.stateTitle, null);
    assert.equal(evidence.lastSnapshotText, null);
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  }
}

// The grant used by the original snapshot may have been single-use. A
// claim cannot perform a page read on the strength of that authorization.
{
  const { page, claim, trace, db } = await setup({
    grantA: false,
    userQuestions: { async ask() {
      return { answers: [{ id: 'chrome-site-access', selected: ['Allow once'] }] };
    } },
  });
  page.requests.length = 0;
  assert.equal((await claim()).refsInvalidated, true);
  assert.deepEqual(page.requests, ['tabs.list']);
  assert.ok(!db.state.audit.some(a => a.actionClass === 'tabs.claim.verify'));
  assert.equal(trace().snapshotFresh, false);
}

// No positive document match means no inheritable refs. Cancellation
// must still abort the claim itself without replacing the existing owner.
for (const code of ['DEBUGGER_BUSY', 'CANCELLED']) {
  const { page, claim, trace, act } = await setup();
  page.onStep = step => {
    if (step === 'Page.getFrameTree') throw Object.assign(new Error(code), { code });
  };
  if (code === 'CANCELLED') await assert.rejects(claim(), { code });
  else assert.equal((await claim()).refsInvalidated, true);
  page.onStep = null;
  assert.equal(trace().snapshotFresh, code === 'CANCELLED');
  const click = await act({ action: 'click', ref: 'e1' });
  if (code === 'CANCELLED') assert.equal(click.ok, true);
  else assert.equal(click, 'STALE_REF');
}

// #60: the result and the refs must describe the page at the end of
// verification, even if a different snapshot was published mid-request.
for (const { navigate, refresh, reload, listNumber, stale } of [
  { navigate: true, refresh: true, stale: false },
  { refresh: true, reload: true, stale: true },
  { navigate: true, stale: true },
  { stale: false }, // title only
  { navigate: true, refresh: true, listNumber: 1, stale: false },
  { navigate: true, refresh: true, listNumber: 2, stale: false },
  { refresh: true, reload: true, listNumber: 2, stale: true },
]) {
  const mode = JSON.stringify({ navigate, refresh, reload, listNumber });
  const { page, tab, claim, call, trace, act } = await setup();
  let lists = 0;
  const gate = listNumber
    ? pauseRequest(page, 'tabs.list', () => ++lists === listNumber)
    : pauseRequest(page, 'Page.getFrameTree');
  const checking = claim();
  await gate.entered;
  tab.title = 'current title';
  if (navigate) {
    tab.url = A + '/next';
    page.loaderId = 'next';
  }
  const next = refresh && await call('chrome_snapshot', {});
  if (reload) page.loaderId = 'reloaded-after-e2';
  gate.resume();
  const result = await checking;
  assert.equal(result.tab.url, tab.url, mode);
  assert.equal(result.tab.title, tab.title, mode);
  assert.match(result.summary, /current title/);
  assert.equal(result.refsInvalidated, stale, mode);
  if (next && stale) assert.equal(result.invalidatedSnapshotId, next.snapshotId);
  const e = trace();
  assert.equal(e.snapshotFresh, !stale, mode);
  const ref = refresh ? 'e2' : 'e1';
  if (stale) {
    assert.match(result.summary, /stale.*chrome_snapshot/i);
    assert.equal(e.stateUrl, null);
    assert.equal(e.stateTitle, null);
    assert.equal(e.lastSnapshotMeta, null);
    assert.equal(e.lastSnapshotText, null);
    assert.equal(await act({ action: 'click', ref }), 'STALE_REF');
  } else {
    if (next) {
      assert.equal(e.lastSnapshotMeta.snapshotId, next.snapshotId);
      assert.equal(e.stateUrl, next.url);
      assert.equal(e.stateTitle, next.title);
    }
    assert.equal((await act({ action: 'click', ref })).ok, true);
  }
}

// A changing snapshot on every verification cannot keep a claim alive
// indefinitely or retire the latest snapshot on the original binding.
{
  const { page, claim, trace, call, act } = await setup();
  let last;
  let attempts = 0;
  page.onStep = async function refresh(step) {
    if (step !== 'Page.getFrameTree') return;
    assert.ok(++attempts <= 3);
    page.onStep = null;
    last = await call('chrome_snapshot', {});
    page.onStep = refresh;
  };
  await assert.rejects(claim(), { code: 'ACTION_FAILED', retryable: true });
  page.onStep = null;
  assert.equal(attempts, 3);
  assert.equal(trace().lastSnapshotMeta.snapshotId, last.snapshotId);
  assert.equal((await act({ action: 'click', ref: 'e4' })).ok, true);
}

// #63 F/H: an earlier grant can be revoked while the audit is queued.
// Losing permission on the last attempt still completes the tab claim.
for (const [round, command, refresh] of [[1, 'revoke'], [3, 'block'], [3, 'block', true], [3, 'revoke', true]]) {
  const { page, tab, claim, trace, call, db, runSitesCommand } = await setup();
  let frames = 0;
  let audits = 0;
  const original = SiteStore.prototype.recordAudit;
  const hook = mock.method(SiteStore.prototype, 'recordAudit', async function (entry) {
    if (entry.actionClass === 'tabs.claim.verify' && ++audits === round) {
      if (refresh) {
        page.onStep = null;
        assert.match((await call('chrome_snapshot', {})).text, /\[e4\]/);
      }
      assert.equal((await runSitesCommand(command + ' ' + A)).kind, 'success');
      tab.title = 'permission changed';
    }
    return original.call(this, entry);
  });
  page.onStep = async function refresh(step) {
    if (step !== 'Page.getFrameTree' || ++frames >= round) return;
    page.onStep = null;
    await call('chrome_snapshot', {});
    page.onStep = refresh;
  };
  try {
    const result = await claim();
    assert.equal(result.ok, true);
    assert.equal(result.refsInvalidated, true);
    assert.match(result.summary, /stale.*chrome_snapshot/i);
    assert.equal(result.tab.title, tab.title);
    assert.equal(trace().snapshotFresh, false);
    assert.equal(trace().stateUrl, null);
    assert.equal(audits, round);
    assert.equal(frames, round - 1);
    const allowed = db.state.audit.filter(a => a.actionClass === 'tabs.claim.verify' && a.decision === 'allow');
    assert.equal(allowed.length, frames);
  } finally {
    hook.mock.restore();
  }
}

// #63 G: a competing tool may retire the snapshot before claim completes.
// Only a verified replacement makes the stale-ref notice unnecessary.
for (const replace of [false, true]) {
  const { page, claim, trace, act, call } = await setup();
  const gate = pauseRequest(page, 'Page.getFrameTree');
  const pending = claim();
  await gate.entered;
  page.loaderId = 'changed-mid-claim';
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  const next = replace && await call('chrome_snapshot', {});
  gate.resume();
  const result = await pending;
  assert.equal(result.refsInvalidated, !replace);
  assert.ok(!Object.hasOwn(result, 'invalidatedSnapshotId'));
  assert.equal(trace().snapshotFresh, replace);
  if (next) {
    assert.doesNotMatch(result.summary, /stale/i);
    assert.equal(trace().lastSnapshotMeta.snapshotId, next.snapshotId);
    assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
  } else {
    assert.match(result.summary, /stale.*chrome_snapshot/i);
    assert.equal(trace().lastSnapshotMeta, null);
    assert.equal(trace().stateUrl, null);
    assert.equal((await claim()).refsInvalidated, false);
  }
}

// #61: a successful bridge response can still race cancellation. The
// original click is already authorized, so replacing its binding would
// fail even if the same e1 were copied to the new owner.
for (const step of ['Page.getFrameTree', 'tabs.list']) {
  const { page, claim, trace, act } = await setup();
  page.beforeExecute = async () => {
    page.beforeExecute = null;
    let lists = 0;
    const gate = pauseRequest(page, step, () => step !== 'tabs.list' || ++lists === 2);
    const controller = new AbortController();
    const checking = claim(controller.signal);
    await gate.entered;
    controller.abort();
    gate.resume();
    await assert.rejects(checking, { code: 'CANCELLED' });
    assert.equal(trace().snapshotFresh, true);
  };
  assert.equal((await act({ action: 'click', ref: 'e1' })).ok, true);
}

// #61: management permission alone never grants a frame read. Every
// authorized check has an audit linked to the actual claim call.
for (const { mode, options, canRead, origin } of [
  { mode: 'site', options: {}, canRead: true, origin: A },
  { mode: 'all', options: { grantA: false, all: true }, canRead: true, origin: A },
  { mode: 'blocked', options: { grantA: false, all: true }, canRead: false },
  { mode: 'blank', options: { grantA: false, initialUrl: 'about:blank' }, canRead: true },
]) {
  const { page, claim, trace, act, db, runSitesCommand } = await setup(options);
  if (!canRead) assert.equal((await runSitesCommand('block ' + A)).kind, 'success');
  let callId;
  page.beforeExecute = exec => { callId = exec.callId; page.beforeExecute = null; };
  page.requests.length = 0;
  const result = await claim();
  assert.equal(page.requests.includes('Page.getFrameTree'), canRead, mode);
  assert.equal(result.refsInvalidated, !canRead);
  assert.equal(trace().snapshotFresh, canRead);
  const checks = db.state.audit.filter(a => a.callId === callId && a.actionClass === 'tabs.claim.verify');
  assert.equal(checks.length, Number(canRead), mode);
  if (canRead) {
    assert.equal(checks[0].decision, 'allow');
    assert.equal(checks[0].origin, origin);
    assert.equal(checks[0].tabId, tabId);
    assert.equal((await act({ action: 'click', ref: 'e1' })).ok, true);
  }
}

// Verifying an existing claim may itself overlap a disconnect, a fresh
// snapshot or a competing claim. Never reinstate the outdated entry.
for (const mode of ['disconnect', 'replaced', 'replaced-only', 'refresh']) {
  const { page, claim, call, trace, act, db } = await setup();
  const gate = pauseRequest(page, 'Page.getFrameTree');
  let callId;
  page.beforeExecute = exec => { callId = exec.callId; page.beforeExecute = null; };
  const checking = claim();
  await gate.entered;
  if (mode === 'disconnect') bridge.onConnectionClosed();
  if (mode.startsWith('replaced')) await claim();
  const next = (mode === 'replaced' || mode === 'refresh') && await call('chrome_snapshot', {});
  gate.resume();
  if (mode === 'refresh') {
    assert.equal((await checking).refsInvalidated, false);
  } else {
    await assert.rejects(checking, { code: 'CONNECTION_LOST' });
    const failure = db.state.audit.find(a => a.callId === callId && a.decision === 'error');
    assert.equal(failure.tool, 'chrome_tabs');
    assert.equal(failure[mode === 'disconnect' ? 'connectionLost' : 'claimChanged'], true);
    assert.equal(Boolean(failure.snapshotInvalidated), mode === 'disconnect');
  }
  if (mode === 'replaced-only') {
    assert.equal(trace().snapshotFresh, true);
    assert.equal((await act({ action: 'click', ref: 'e1' })).ok, true);
  } else if (next) {
    assert.equal(trace().lastSnapshotMeta?.snapshotId, next.snapshotId);
    assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
  } else {
    assert.equal(trace().snapshotFresh, false);
    assert.equal(trace().stateUrl, null);
  }
}

// #59: same-URL re-claim while a possibly mutating request is on the
// wire. Inheriting e1 does not turn it into a new snapshot.
for (const [name, args, step, matches] of [
  ['chrome_eval', { expression: '1' }, 'Runtime.evaluate'],
  ['chrome_cdp', { method: 'DOM.getDocument' }, 'DOM.getDocument'],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }, 'DOM.setFileInputFiles'],
  ['chrome_act', { action: 'click', ref: 'e1' }, 'Input.dispatchMouseEvent', p => p.type === 'mouseReleased'],
]) {
  for (const refresh of ['none', 'before-claim', 'after-claim']) {
    const { call, claim, act, page, trace, db } = await setup({ highRisk: true, upload: true });
    const gate = pauseRequest(page, step, matches);
    let callId;
    page.beforeExecute = exec => { callId = exec.callId; page.beforeExecute = null; };
    const pending = call(name, args);
    await gate.entered;
    const read = () => assert.rejects(call('chrome_snapshot', {}), {code:'STALE_STATE'});
    if (refresh === 'before-claim') await read();
    await claim();
    if (refresh === 'after-claim') await read();
    page.requests.length = 0;
    gate.resume();
    await assert.rejects(pending, { code: 'CONNECTION_LOST' });
    assert.deepEqual(page.requests, [], name);
    const errors = db.state.audit.filter(a => a.callId === callId && a.decision === 'error');
    assert.equal(errors.length, 1, name);
    assert.equal(errors[0].reasonCode, 'CONNECTION_LOST');
    assert.equal(errors[0].claimChanged, true);
    assert.ok(!errors[0].connectionLost);
    assert.equal(errors[0].snapshotInvalidated, true, name);
    const replacement = refresh === 'none' ? undefined : await call('chrome_snapshot',{});
    const e = trace();
    assert.deepEqual(e.errorCodes, [...(replacement ? ['STALE_STATE'] : []),'CONNECTION_LOST']);
    assert.equal(e.snapshotFresh, Boolean(replacement), name);
    assert.equal(e.stateUrl, replacement?.url ?? null);
    assert.equal(e.stateTitle, replacement?.title ?? null);
    assert.equal(e.lastSnapshotText, replacement?.text ?? null);
    assert.equal(e.lastSnapshotMeta?.snapshotId, replacement?.snapshotId);
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF', name);
    if (replacement) assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true, name);
  }
}

// A denial during an approval is not itself evidence of disconnection.
for (const disconnect of [false, true]) {
  const { call, trace, db } = await setup({
    highRisk: true,
    approve: async () => {
      if (disconnect) bridge.onConnectionClosed();
      return 'rejected';
    },
  });
  assert.equal(await call('chrome_eval', { expression: '1' }), 'APPROVAL_DENIED');
  assert.equal(db.state.audit.at(-1).decision, 'deny');
  assert.equal(Boolean(db.state.audit.at(-1).snapshotInvalidated), disconnect);
  assert.equal(trace().snapshotFresh, !disconnect);
}

// An idle disconnect is visible at the next preflight, even without an
// execution error. A typo on a healthy connection keeps valid evidence.
{
  const { act, trace } = await setup();
  assert.equal(await act({ action: 'wait', tabId: 99 }), 'TAB_NOT_OWNED');
  assert.equal(trace().snapshotFresh, true);
  bridge.onConnectionClosed();
  assert.equal(await act({ action: 'wait', tabId }), 'TAB_NOT_OWNED');
  assert.equal(trace().snapshotFresh, false);
  assert.deepEqual(trace().auditGaps, []);
}

// A lost socket during attach must stop eval before Runtime.evaluate.
{
  const { call, page, trace } = await setup({ highRisk: true });
  page.onStep = step => { if (step === 'debugger.attach') bridge.onConnectionClosed(); };
  await assert.rejects(call('chrome_eval', { expression: '1' }), { code: 'CONNECTION_LOST' });
  assert.ok(!page.requests.includes('Runtime.evaluate'));
  assert.equal(trace().snapshotFresh, false);
}

// #49: the failing call itself must retire stale evidence. A subsequent
// missing-ref refusal cannot be the only way the evaluator learns about it.
for (const [name, args, failAt, code] of [
  ['chrome_act', { action: 'click', ref: 'e1', clickCount: 9 }, null, 'INVALID_ARGS'],
  ['chrome_act', { action: 'click', ref: 'e1' }, 'Input.dispatchMouseEvent', 'ACTION_FAILED'],
  ['chrome_act', { action: 'click', ref: 'e1' }, 'tabs.list', 'TIMEOUT'],
  ['chrome_eval', { expression: '1' }, 'debugger.attach', 'DEBUGGER_BUSY'],
  ['chrome_eval', { expression: '1' }, 'Runtime.evaluate', 'EVAL_FAILED'],
  ['chrome_cdp', { method: 'DOM.getDocument' }, 'DOM.getDocument', 'CDP_COMMAND_FAILED'],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }, 'debugger.attach', 'DEBUGGER_BUSY'],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }, 'DOM.enable', 'CDP_COMMAND_FAILED'],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }, 'DOM.setFileInputFiles', 'CDP_COMMAND_FAILED'],
]) {
  const { call, act, page, trace, db } = await setup({ upload: true, highRisk: true });
  page.onStep = step => {
    if (step === failAt && (step !== 'tabs.list' || page.requests.includes('Input.dispatchMouseEvent'))) {
      throw Object.assign(new Error('synthetic dispatch failure'), { code });
    }
  };
  await assert.rejects(call(name, args), { code });
  page.onStep = null;
  const evidence = trace();
  assert.equal(evidence.snapshotFresh, false);
  assert.equal(evidence.stateUrl, null);
  assert.equal(evidence.stateTitle, null);
  assert.equal(evidence.lastSnapshotText, null);
  assert.deepEqual(evidence.errorCodes, [code]);
  const marked = db.state.audit.filter(a => a.snapshotInvalidated === true);
  assert.equal(marked.length, 1);
  assert.equal(marked[0].decision, 'error');
  assert.equal(marked[0].reasonCode, code);
  assert.equal(marked[0].tool, name);
  assert.equal(marked[0].tabId, tabId);
  assert.equal(evidence.metrics.interactions.siteAuthCount, 0);
  assert.deepEqual(evidence.auditGaps, []);
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  assert.equal(trace().snapshotFresh, false);
  await call('chrome_snapshot', {});
  assert.equal(trace().snapshotFresh, true);
}

// A file can disappear after approval, before the first bridge request.
{
  const { call, act, trace, db, page } = await setup({ upload: true });
  const args = { ref: 'e1', files: uploadFiles };
  const stat = fs.statSync;
  let missing = false;
  const checkFile = mock.method(fs, 'statSync', (file, ...options) => {
    if (missing && file === uploadFiles[0]) throw new Error('missing upload fixture');
    return stat(file, ...options);
  });
  try {
    page.beforeExecute = () => { missing = true; };
    await assert.rejects(call('chrome_upload', args), { code: 'INVALID_ARGS' });
    assert.equal(page.requests.includes('DOM.setFileInputFiles'), false);
    assert.equal(db.state.audit.at(-1).decision, 'error');
    assert.equal(db.state.audit.at(-1).snapshotInvalidated, true);
    assert.equal(trace().snapshotFresh, false);
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  } finally {
    checkFile.mock.restore();
  }
}

// The same error at preflight must not discard an unchanged page.
{
  const { call, trace, act } = await setup({ highRisk: true, upload: true });
  assert.equal(await call('chrome_eval', { expression: '' }), 'INVALID_ARGS');
  assert.equal(await call('chrome_upload', { ref: 'e1', files: [] }), 'INVALID_ARGS');
  assert.equal(trace().snapshotFresh, true);
  assert.equal((await act({ action: 'click', ref: 'e1' })).ok, true);
}

// #52: the active tab switches after approval. The implicit eval must target
// tab 7 and retire only e1, even though tab 8 provided the latest snapshot.
{
  const { call, claim, act, page, trace, db } = await setup({ grantB: true, highRisk: true });
  const other = { tabId: 8, url: B + '/second', title: 'second' };
  page.tabs.push(other);
  const switchToOther = () => call('chrome_tabs', { action: 'claim', tabId: other.tabId });
  await switchToOther();
  const snapshot = await call('chrome_snapshot', {});
  assert.match(snapshot.text, /\[e2\]/);
  await claim();
  page.beforeExecute = exec => exec.name === 'chrome_eval' && switchToOther();
  page.onStep = (step, params, target) => {
    if (step === 'debugger.attach') {
      assert.equal(target, tabId);
      throw Object.assign(new Error('busy'), { code: 'DEBUGGER_BUSY' });
    }
  };
  await assert.rejects(call('chrome_eval', { expression: '1' }), { code: 'DEBUGGER_BUSY' });
  page.onStep = null;
  assert.equal(db.state.audit.at(-1).tabId, tabId);
  assert.equal(db.state.audit.at(-1).snapshotInvalidated, true);
  assert.equal(await act({ tabId, action: 'click', ref: 'e1' }), 'STALE_REF');
  const evidence = trace();
  assert.equal(evidence.snapshotFresh, true);
  assert.equal(evidence.stateUrl, other.url);
  assert.equal(evidence.stateTitle, other.title);
  assert.equal(evidence.lastSnapshotMeta.tabId, other.tabId);
  assert.equal(evidence.lastSnapshotText, snapshot.text);
  assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// #43: a reload between the snapshot and the next action is invisible to tabs.list.
for (const action of ['click', 'type', 'select', 'scroll']) {
  const { act, page, trace } = await setup();
  page.loaderId = 'different-document';
  assert.equal(await act({ action, ref: 'e1', text: 'abc', values: ['value'] }), 'STALE_REF');
  assert.equal(trace().snapshotFresh, false);
  assert.ok(!page.requests.includes('DOM.resolveNode'));
  assert.ok(!page.requests.includes('Input.dispatchMouseEvent'));
}

// #47: navigation may start after the initial check, while the target
// scrolls into view, the box is measured, or the pointer moves.
for (const phase of ['delay', 'box', 'fallback', 'move', 'second-click']) {
  const { act, page, trace } = await setup();
  const mouse = [];
  page.onStep = (step, params) => {
    if (step === 'Input.dispatchMouseEvent') mouse.push(params.type);
    if (phase === 'delay' && params?.functionDeclaration?.includes('scrollIntoView')) {
      setTimeout(() => { page.loaderId = 'reloaded-in-delay'; }, 30);
    }
    if (phase === 'box' && step === 'DOM.getBoxModel') page.loaderId = 'reloaded-during-box';
    if (phase === 'fallback' && step === 'DOM.getBoxModel') throw new Error('No box model');
    if (phase === 'fallback' && params?.functionDeclaration?.includes('getBoundingClientRect')) page.loaderId = 'changed';
    if (phase === 'move' && params?.type === 'mouseMoved') page.loaderId = 'reloaded-on-hover';
    if (phase === 'second-click' && params?.type === 'mouseReleased') page.loaderId = 'changed-after-first-click';
  };
  await assert.rejects(act({ action: 'click', ref: 'e1', clickCount: phase === 'second-click' ? 2 : 1 }), { code: 'STALE_REF' });
  assert.equal(page.requests.includes('DOM.getBoxModel'), phase !== 'delay');
  const expected = phase === 'second-click' ? ['mouseMoved', 'mousePressed', 'mouseReleased'] : [];
  assert.deepEqual(mouse, phase === 'move' ? ['mouseMoved'] : expected);
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().stateUrl, null);
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
}

// #54: a reload from mousePressed still gets its paired release. The next
// press must check the document again and stop the double click.
{
  const { act, page } = await setup();
  const events = [];
  page.onStep = (step, params) => {
    if (step === 'Input.dispatchMouseEvent') events.push(params.type);
    if (params?.type === 'mousePressed') page.loaderId = 'reloaded-on-press';
  };
  await assert.rejects(act({ action: 'click', ref: 'e1', clickCount: 2 }), { code: 'STALE_REF' });
  assert.deepEqual(events, ['mouseMoved', 'mousePressed', 'mouseReleased']);
}

// Like click coordinates, text insertion and the optional window scroll
// target the current document, even if focus or scrollIntoView navigated.
for (const [action, dispatch] of [['type', 'Input.insertText'], ['scroll', 'Runtime.evaluate']]) {
  for (const reload of [true, false]) {
    const { act, page, trace } = await setup();
    page.onStep = step => {
      if (reload && step === 'Runtime.callFunctionOn') page.loaderId = 'after-focus-or-scroll';
    };
    const pending = act({ action, ref: 'e1', text: 'abc', deltaY: 1 });
    if (reload) {
      await assert.rejects(pending, { code: 'STALE_REF' });
      assert.equal(trace().snapshotFresh, false);
    } else {
      assert.equal((await pending).ok, true);
    }
    assert.equal(page.requests.includes(dispatch), !reload);
  }
}

// #48: rejecting a typo or a ref from a superseded snapshot must not
// discard evidence from the current snapshot, or prevent its next click.
for (const wrong of ['e99', 'e1']) {
  const { act, call, page, trace } = await setup();
  if (wrong === 'e1') await call('chrome_snapshot', {});
  const current = wrong === 'e1' ? 'e2' : 'e1';
  const before = trace();
  assert.ok(before.lastSnapshotText.includes('[' + current + ']'));
  assert.equal(await act({ action: 'click', ref: wrong }), 'STALE_REF');
  const after = trace();
  assert.equal(after.snapshotFresh, true);
  assert.equal(after.stateUrl, before.stateUrl);
  assert.equal(after.stateTitle, before.stateTitle);
  assert.equal(after.lastSnapshotText, before.lastSnapshotText);
  assert.deepEqual(after.errorCodes, ['STALE_REF']);
  assert.ok(!page.requests.includes('DOM.resolveNode'));
  assert.equal((await act({ action: 'click', ref: current })).ok, true);
  assert.equal(page.requests.filter(step => step === 'Input.dispatchMouseEvent').length, 3);
}

// A competing click can consume e1 and optionally publish e2 while the
// original click is still awaiting execution on the same claim.
for (const refresh of [false, true]) {
  const { act, call, page, trace, tab } = await setup();
  let next;
  page.beforeExecute = async () => {
    page.beforeExecute = null;
    await act({ action: 'click', ref: 'e1', observe:'none' });
    if (refresh) next = await call('chrome_snapshot', {});
  };
  await assert.rejects(act({ action: 'click', ref: 'e1' }), { code: 'STALE_REF' });
  assert.equal(trace().stateUrl, tab.url);
  assert.equal(trace().lastSnapshotMeta?.snapshotId, next?.snapshotId);
  if (refresh) assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// An outdated action and a new snapshot can overlap during the scroll delay.
{
  const { act, call, page, trace } = await setup();
  const scrolled = Promise.withResolvers();
  page.onStep = (_, params) => {
    if (params?.functionDeclaration?.includes('scrollIntoView')) scrolled.resolve();
  };
  const clicking = act({ action: 'click', ref: 'e1' });
  await scrolled.promise;
  const next = await call('chrome_snapshot', {});
  await assert.rejects(clicking, { code: 'STALE_REF' });
  assert.ok(!page.requests.includes('DOM.getBoxModel'));
  assert.equal(trace().lastSnapshotMeta?.snapshotId, next.snapshotId);
  assert.equal((await act({ action: 'click', ref: 'e2' })).ok, true);
}

// A changed tab URL can also reject the ref before any frame probe.
{
  const { act, tab, trace } = await setup();
  tab.url = A + '/changed';
  assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  assert.equal(trace().snapshotFresh, false);
  assert.equal(trace().stateTitle, null);
}

// The page can also change after preflight but before execution.
{
  const { act, page, trace } = await setup();
  page.onStep = step => { if (step === 'debugger.attach') page.loaderId = 'changed-before-dispatch'; };
  await assert.rejects(act({ action: 'scroll', ref: 'e1' }), { code: 'STALE_REF' });
  assert.equal(trace().snapshotFresh, false);
  assert.ok(!page.requests.includes('DOM.resolveNode'));
}

// #50: resolving a node is asynchronous. Never invoke a page function with
// the old object if the main document changed while resolution was pending.
for (const action of ['select', 'type', 'click', 'scroll']) {
  const { act, page, trace } = await setup();
  page.onStep = step => { if (step === 'DOM.resolveNode') page.loaderId = 'during-resolve'; };
  const pending = act({ action, ref: 'e1', values: ['v'], text: 'text' });
  if (action === 'click') assert.equal(await pending, 'STALE_REF'); // destination preflight
  else await assert.rejects(pending, { code: 'STALE_REF' });
  assert.ok(!page.requests.includes('Runtime.callFunctionOn'));
  assert.equal(trace().snapshotFresh, false);
}
{
  const { act, page } = await setup();
  const selected = await act({ action: 'select', ref: 'e1', values: ['v'] });
  assert.deepEqual(selected.selected, ['v']);
  assert.ok(page.requests.includes('Runtime.callFunctionOn'));
}

for (const reload of ['before', 'during', 'after-check', 'during-resolve', 'none']) {
  const { call, page, trace } = await setup({ upload: true });
  const args = { ref: 'e1', files: uploadFiles };
  assert.equal(await call('chrome_upload', { ...args, ref: 'e99' }), 'STALE_REF');
  assert.equal(trace().snapshotFresh, true);
  if (reload === 'before') page.loaderId = 'changed-before-upload';
  let sent;
  page.onStep = (step, params) => {
    if (step === 'DOM.setFileInputFiles') sent = params;
    if (reload === 'during' && step === 'DOM.enable') page.loaderId = 'changed-during-upload';
    if (reload === 'during-resolve' && step === 'DOM.resolveNode') page.loaderId = 'changed-during-resolve';
    if (reload === 'after-check' && step === 'Page.getFrameTree' && page.requests.includes('DOM.enable')) {
      // Return the old frame, then reload before the caller resumes.
      queueMicrotask(() => { page.loaderId = 'changed-after-verify'; });
    }
  };
  if (reload !== 'before' && reload !== 'none') {
    await assert.rejects(call('chrome_upload', args), { code: 'STALE_REF' });
  } else {
    const result = await call('chrome_upload', args);
    if (reload === 'before') assert.equal(result, 'STALE_REF');
    else {
      assert.equal(result.filesSet, 1);
      assert.deepEqual(sent, { files: uploadFiles, objectId: 'node' });
    }
  }
  assert.equal(page.requests.includes('DOM.setFileInputFiles'), reload === 'none');
  assert.equal(trace().snapshotFresh, false);
}

for (const reload of [true, false]) {
  const { act, page, trace } = await setup();
  page.onStep = step => {
    if (reload && step === 'debugger.attach') page.loaderId = 'during-wait';
  };
  await assert.rejects(act({ action: 'wait', for: 'not-present', ms: 1 }), { code: 'TIMEOUT' });
  if (reload) {
    assert.equal(trace().snapshotFresh, false);
    assert.equal(trace().stateTitle, null);
    assert.equal(trace().stateUrl, null);
    assert.equal(trace().lastSnapshotText, null);
    page.onStep = null;
    page.loaderId = 'initial'; // Verify the error path itself discarded the ref.
    assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
  } else {
    assert.equal((await act({ action: 'click', ref: 'e1' })).ok, true);
  }
}

// Cut the connection during the click, after scroll and before mouse events.
// Both an in-progress operation and a queued one must stop before dispatch.
{
  const { act, page, claim } = await setup();
  const scrolled = Promise.withResolvers();
  page.onStep = (step, params) => {
    if (step === 'Runtime.callFunctionOn' && params.functionDeclaration.includes('scrollIntoView')) scrolled.resolve();
  };
  const clicking = act({ action: 'click', ref: 'e1' });
  await scrolled.promise;
  const queued = act({ action: 'scroll' });
  await new Promise(resolve => setImmediate(resolve));
  bridge.onConnectionClosed();
  page.requests.length = 0;
  await Promise.all([clicking, queued].map(p => assert.rejects(p, { code: 'CONNECTION_LOST' })));
  assert.deepEqual(page.requests, []);
  await claim();
  assert.equal((await act({ action: 'scroll' })).ok, true);
}

function controls(count = 2) {
  return [
    { nodeId: 'r', backendDOMNodeId: 40, role: { value: 'form' },
      childIds: Array.from({ length: count }, (_, i) => String(i)) },
    ...Array.from({ length: count }, (_, i) => ({
      nodeId: String(i), parentId: 'r', role: { value: 'checkbox' }, backendDOMNodeId: 42 + i,
      name: { value: 'Field ' + i }, properties: [{ name: 'checked', value: { value: 'false' } }],
    })),
  ];
}

// Use the Host approval, ref, pointer, audit and observation paths. Only
// model the browser's remote objects and the native checkbox state here.
async function batchHost(options) {
  const host = await setup({ experimentalBatch: true, ...options });
  const { page, call, actTool } = host;
  page.nodes = controls();
  const first = await call('chrome_snapshot', { interactiveOnly: true });
  const targets = [...first.text.matchAll(/\[(e\d+)\] checkbox/g)].map(([, ref]) => ({ ref, checked: true }));
  assert.equal(targets.length, 2);
  page.requests.length = 0;
  const presses = [];
  let plan, pointed;
  const request = bridge.request;
  bridge.request = async (method, payload, opts) => {
    const { method: step, params } = payload;
    const node = id => page.nodes.find(n => String(n.backendDOMNodeId) === id);
    if (step === 'Input.dispatchMouseEvent' && params.type === 'mousePressed') presses.push(pointed);
    const response = await request(method, payload, opts);
    if (step === 'DOM.resolveNode') return { result: { object: { objectId: String(params.backendNodeId) } } };
    if (step === 'Runtime.callFunctionOn') {
      if (params.functionDeclaration.includes('function prepareChecks')) {
        plan = [params.objectId, params.arguments[0].objectId];
        assert.deepEqual(plan, ['42', '43']);
        return { result: { result: { objectId: 'pair' } } };
      }
      if (params.functionDeclaration.includes('function inspectChecks')) {
        assert.equal(params.objectId, 'pair');
        const value = plan.map(id => node(id) ? node(id).properties[0].value.value === 'true' : null);
        return { result: { result: { value } } };
      }
      if (params.functionDeclaration.includes('elementFromPoint')) pointed = params.objectId;
    }
    if (step === 'Input.dispatchMouseEvent' && params.type === 'mouseReleased') {
      const state = node(pointed).properties[0].value;
      state.value = String(state.value !== 'true');
    }
    return response;
  };
  const parameters = installed ? actTool.parameters.properties : actTool.parameters;
  return { ...host, parameters, presses, first, args: { action: 'batch', targets, observe: 'diff' } };
}

// A previous caller must see the same unbatched surface in every configuration.
for (const experimentalBatch of [undefined, true, false]) {
  const { actTool, act, call } = await setup({ experimentalBatch });
  const schema = installed ? actTool.parameters.properties : actTool.parameters;
  const singles = 'navigate back forward reload click type setValue replaceText focus selectText paste select choose fill scroll key wait point drag'.split(' ');
  const batch = experimentalBatch !== false;
  assert.deepEqual(schema.action.enum, batch ? [...singles, 'batch'] : singles);
  assert.deepEqual(schema.observe.enum, ['none','diff','full']);
  if (batch) assert.deepEqual(schema.steps.items.properties.action.enum.toSorted(), [...singles.slice(0,-2),'check'].sort());
  assert.equal((await act({action:'wait',ms:0})).observation, undefined);
  const result = await act({action:'click',ref:'e1'});
  assert.ok(result.autoObserved && result.observation?.snapshotId);
  assert.equal(result.batch, undefined);
  assert.equal(await act({action:'click',ref:'e1'}), 'STALE_REF');
  assert.ok((await call('chrome_snapshot', {})).snapshotId);
}

{
  const {actTool} = await setup();
  const rendered = status => actTool.output.render({}, {action:'fill',ok:true,fields:[{ref:'e1',status}]})[0].text;
  assert.match(rendered('completed'),/fields matched on readback/);
  assert.doesNotMatch(rendered('failed'),/fields matched on readback/);
}

// Explicit rollback hides both plan forms from schema and Host.
{
  const { parameters, act, args, page, actTool } = await batchHost({ experimentalBatch: false });
  assert.ok(!parameters.action.enum.includes('batch'));
  assert.doesNotMatch(parameters.action.description, /batch|targets/);
  assert.ok(!Object.hasOwn(parameters, 'targets'));
  assert.ok(!Object.hasOwn(parameters, 'steps'));
  assert.equal(await act(args), 'INVALID_ARGS');
  assert.match(page.denial, /No write sent.*individual actions/);
  assert.deepEqual(page.requests, []);
  // C/D allows only the batch action, its target schema and exact hint.
  const candidate = structuredClone((await setup()).actTool.parameters);
  const schema = installed ? candidate.properties : candidate;
  if (installed) assert.deepEqual(schema.targets.items.required, ['ref', 'checked']);
  assert.equal(schema.action.description, parameters.action.description + BATCH_ACTION_HINT);
  assert.match(BATCH_ACTION_HINT, /two native checkboxes.*batch.*observe:diff/);
  schema.action.description = parameters.action.description;
  assert.equal(schema.steps.type, 'array');
  assert.ok(schema.steps.items.properties.action.enum.includes('check'));
  assert.equal(await act({action:'batch', steps:[{action:'wait',ms:1}]}), 'INVALID_ARGS');
  delete schema.steps;
  delete schema.targets;
  schema.action.enum = schema.action.enum.filter(action => action !== 'batch');
  assert.deepEqual(candidate, actTool.parameters);
}

// Never execute a prefix when the tail is malformed, ungranted or refers to an old snapshot.
{
  const { act, page, db } = await setup();
  const wait = {action:'wait', ms:1};
  for (const tail of [{action:'eval'}, {action:'batch',steps:[wait]}, {action:'type',ref:'e1'}, {action:'key',ref:'e1',key:'Enter'}]) {
    assert.equal(await act({action:'batch', steps:[wait,tail]}), 'INVALID_ARGS');
  }
  assert.equal(await act({action:'batch', steps:[wait,{action:'click',ref:'e404'}]}), 'STALE_REF');
  assert.equal(await act({action:'batch', steps:[wait,{action:'navigate',url:B}]}), 'POLICY_BLOCKED');
  assert.ok(!db.state.audit.some(e=>e.actionClass==='act.batch' && e.decision==='progress'));
  const args = {action:'batch',steps:[wait,{action:'wait',ms:1}]};
  page.beforeExecute = () => { args.steps[1] = {action:'click',ref:'e1'}; };
  const result = await act(args);
  assert.deepEqual(result.batch.items, Array.from({length:2},()=>({status:'completed',dispatched:false})));
  assert.ok(result.observation.snapshotId);
  assert.equal(page.requests.includes('Input.dispatchMouseEvent'), false);
  assert.equal(db.state.audit.filter(e=>e.actionClass==='act.batch' && e.decision==='progress').length,2);
}

// A one-time grant used to read a page cannot authorize a pair of writes.
for (const policy of ['once', 'revoke', 'block', 'blank']) {
  let prompts = 0;
  const { runSitesCommand, act, args, db, page, first } = await batchHost({
    grantA: policy !== 'once', initialUrl: policy === 'blank' ? 'about:blank' : A + '/start',
    userQuestions: { async ask() {
      prompts++;
      return { answers: [{ id: 'chrome-site-access', selected: ['Allow once'] }] };
    } },
  });
  if (policy === 'once' || policy === 'blank') assert.doesNotMatch(first.text, /Same AX group:/);
  if (policy === 'revoke' || policy === 'block') await runSitesCommand(policy + ' ' + A);
  const before = prompts;
  assert.equal(await act(args), policy === 'block' ? 'POLICY_BLOCKED' : 'SITE_NOT_AUTHORIZED', policy);
  assert.equal(prompts, before);
  assert.ok(page.requests.every(step => step === 'tabs.list'));
  assert.equal(db.state.audit.at(-1).decision, 'deny');
}
{
  const { act, args, page } = await batchHost();
  const [a, b] = args.targets;
  for (const extra of [{ targets: [a, a] }, { targets: [a] }, { targets: [a, { ...b, checked: 'true' }] },
    { ref: a.ref }, { waitFor: { text: 'ok' } }, { action: 'click', ref: a.ref }]) {
    assert.equal(await act({ ...args, ...extra }), 'INVALID_ARGS');
    assert.match(page.denial, /No write sent/);
  }
  assert.equal(await act({ ...args, targets: [a, { ...b, ref: 'e1' }] }), 'STALE_REF');
  assert.match(page.denial, /No write sent.*chrome_snapshot/);
  assert.ok(page.requests.every(step => step === 'tabs.list'));
}

const batchVerified = { status: 'verified', dispatched: true };
const batchSkipped = { status: 'skipped', dispatched: false };
// #101: the last verification uses the final millisecond. Object cleanup can
// cross that boundary before the ordinary refresh and optional observation.
for (const observe of ['none', 'diff']) {
  const { act, args, page, presses } = await batchHost();
  const start = Date.now();
  let elapsed = 0;
  const clock = mock.method(Date, 'now', () => start + elapsed);
  page.onStep = step => {
    if (step === 'Runtime.callFunctionOn' && presses.length === 2) elapsed = 9999;
    if (step === 'Runtime.releaseObjectGroup') {
      assert.equal(elapsed, 9999);
      elapsed = 10001;
    }
  };
  try {
    const result = await act({ ...args, observe });
    assert.equal(elapsed, 10001);
    assert.deepEqual(result.batch.items, [batchVerified, batchVerified]);
    assert.equal(Boolean(result.observation?.snapshotId), observe === 'diff');
    assert.equal(Boolean(result.batchRefs), observe === 'diff');
    assert.deepEqual(presses, ['42', '43']);
  } finally { clock.mock.restore(); }
}
for (const all of [false, true]) {
  const { act, actTool, args, parameters, page, first, presses, db, trace } = await batchHost({ all, grantA: !all });
  assert.ok(parameters.action.enum.includes('batch'));
  assert.equal(parameters.targets.type, 'array');
  if (all) page.nodes[1].properties[0].value.value = 'true';
  const result = await act(args);
  checkJson(result, 'batch result');
  if (installed) assert.deepEqual(validateJsonSchemaValue(actTool.output.schema, result), []);
  assert.deepEqual(result.batch, { items: [all ? batchSkipped : batchVerified, batchVerified] });
  assert.deepEqual(presses, all ? ['43'] : ['42', '43']);
  assert.deepEqual(actTool.output.presentationMeta(args, result).batch, result.batch);
  const text = actTool.output.render(args, result)[0].text;
  const delivered = [...result.observation.text.matchAll(/\[(e\d+)\] checkbox/g)].map(m => m[1]);
  assert.equal(delivered.length, 2);
  assert.deepEqual(result.batchRefs, delivered);
  assert.ok(delivered.every(ref => args.targets.every(old => old.ref !== ref)));
  assert.match(text, /verified[\s\S]*Both targets matched/);
  assert.ok(text.includes('1=[' + delivered[0] + '], 2=[' + delivered[1] + ']'));
  assert.match(text, /Verification complete[\s\S]*no further snapshot/i);
  assert.match(text, /within.*old refs.*stale/i);
  assert.doesNotMatch(actTool.output.render(args, { ...result, batchRefs: undefined })[0].text, /Verification complete/);
  for (const partial of [{ ...result, ok: false }, { ...result, batch: {
    items: [batchVerified, { status: 'unknown', dispatched: true }],
  } }]) assert.doesNotMatch(actTool.output.render(args, partial)[0].text, /Both targets matched|Verification complete/);
  assert.equal(result.refsInvalidated, true);
  assert.notEqual(result.observation.snapshotId, first.snapshotId);
  assert.equal((result.observation.text.match(/\[checked\]/g) ?? []).length, 2);
  assert.equal(trace().snapshotFresh, true);
  assert.deepEqual(trace().auditGaps, []);
  const audit = db.state.audit.filter(entry => entry.actionClass === 'act.batch');
  assert.ok(audit.some(entry => entry.decision === 'allow'));
  assert.deepEqual(audit.filter(entry => entry.decision === 'progress').map(entry => entry.batch), [
    { items: [result.batch.items[0], { status: 'unattempted', dispatched: false }] }, result.batch,
  ]);
  assert.ok(audit.every(entry => entry.callId === audit[0].callId));
  assert.ok(db.state.audit.some(entry => entry.actionClass === 'observe' && entry.callId === audit[0].callId));
  assert.equal(await act(args), 'STALE_REF');
}

// A select probe fences old refs, but only the two pre-mutation results
// rule out a write. Missing or malformed responses remain uncertain.
for (const code of ['NOT_A_SELECT', 'OPTION_NOT_FOUND', 'unknown']) {
  const { act, page } = await setup();
  page.selectResult = { error: code };
  const args = { action: 'select', ref: 'e1', values: ['private-value'] };
  await assert.rejects(act(args), error => {
    assert.equal(error.code, 'ACTION_FAILED');
    assert.equal(error.message.includes('No write sent'), code !== 'unknown');
    assert.equal(error.message.includes('A write may have occurred'), code === 'unknown');
    assert.doesNotMatch(error.message, /private-value/);
    return true;
  });
  assert.equal(await act(args), 'STALE_REF');
}

// Queue a second batch while the first is pressing A. A fresh observation
// must supersede the queued refs without losing the new page or pressing twice.
{
  const { act, args, page, presses, trace } = await batchHost();
  const gate = pauseRequest(page, 'Input.dispatchMouseEvent', p => p.type === 'mousePressed');
  const first = act(args);
  await gate.entered;
  const started = Promise.withResolvers();
  page.beforeExecute = () => started.resolve();
  const second = act(args).catch(error => error.code);
  await Promise.race([started.promise, second]);
  gate.resume();
  const published = await first;
  assert.equal(await second, 'STALE_REF');
  assert.deepEqual(presses, ['42', '43']);
  assert.equal(trace().lastSnapshotMeta.snapshotId, published.observation.snapshotId);
  assert.equal(trace().snapshotFresh, true);
}

// A single write requires the same recorded grant as a batch.
{
  const {act, call, page, db} = await setup();
  assert.equal(await call('chrome_snapshot',{mode:'full'}),'INVALID_ARGS');
  assert.equal(db.state.audit.at(-1).decision,'deny');
  const record = SiteStore.prototype.recordAudit;
  const hook = mock.method(SiteStore.prototype, 'recordAudit', function (entry) {
    if (entry.decision === 'allow') return false;
    return record.call(this, entry);
  });
  try {
    assert.equal(await act({action:'setValue',ref:'e1',text:'private'}),'ACTION_FAILED');
    assert.ok(!page.requests.some(step=>step.startsWith('Input.') || step==='DOM.focus'));
    assert.equal(db.state.audit.at(-1).decision,'deny');
  } finally { hook.mock.restore(); }
}

// Preflight and waiting for the slot use the original call budget.
for (const single of [false,true]) {
  const { act,args,page,presses } = await batchHost();
  const now = Date.now();
  const clock = mock.method(Date,'now',()=>now);
  page.beforeExecute = () => clock.mock.mockImplementation(()=>now+61000);
  try {
    await assert.rejects(act(single ? {action:'key',key:'Tab',observe:'none'} : args),{code:'TIMEOUT'});
    assert.deepEqual(presses,[]);
    assert.ok(!page.requests.includes('Input.dispatchKeyEvent'));
  } finally { clock.mock.restore(); }
}

// No dispatch before recording the grant or after losing the progress log.
for (const decision of ['allow', 'progress']) {
  const { act, args, presses } = await batchHost();
  const record = SiteStore.prototype.recordAudit;
  const hook = mock.method(SiteStore.prototype, 'recordAudit', function (entry) {
    if (entry.actionClass === 'act.batch' && entry.decision === decision) return false;
    return record.call(this, entry);
  });
  try {
    if (decision === 'allow') assert.equal(await act(args), 'ACTION_FAILED');
    else await assert.rejects(act(args), { code: 'ACTION_FAILED' });
    assert.deepEqual(presses, decision === 'allow' ? [] : ['42']);
  } finally {
    hook.mock.restore();
  }
}

// The saved receipt distinguishes a lost press acknowledgement, a changed
// second target, and a read failure after both writes were verified.
for (const [event, code] of [
  ['lost', 'CONNECTION_LOST'], ['redraw', 'STALE_REF'], ['revoke', 'SITE_NOT_AUTHORIZED'],
  ['cancel', 'CANCELLED'], ['press', 'TIMEOUT'], ['observe', 'TIMEOUT'],
]) {
  const { call, args, db, page, presses, runSitesCommand } = await batchHost();
  const controller = new AbortController();
  let releases = 0;
  page.onStep = (step, params) => {
    if (params?.type === 'mousePressed' && event === 'lost') bridge.onConnectionClosed();
    if (params?.type === 'mousePressed' && event === 'press') throw Object.assign(Error('press timeout'), { code: 'TIMEOUT' });
    if (params?.type === 'mouseReleased') {
      releases++;
      if (event === 'redraw') page.nodes[2].backendDOMNodeId++;
      if (event === 'revoke') return runSitesCommand('revoke ' + A);
      if (event === 'cancel') controller.abort();
    }
    if (event === 'observe' && step === 'Accessibility.getFullAXTree') {
      throw Object.assign(Error('read timeout'), { code: 'TIMEOUT' });
    }
  };
  const items = event === 'observe' ? [batchVerified, batchVerified] : [
    event === 'redraw' ? batchVerified : { status: 'unknown', dispatched: true },
    { status: 'unattempted', dispatched: false },
  ];
  const outcome = call('chrome_act', { ...args, observe: 'full' }, controller.signal);
  if (event==='observe') {
    const value = await outcome;
    assert.equal(value.observationError,'TIMEOUT');
    assert.deepEqual(value.batch,{items});
    assert.deepEqual(presses,['42','43']);
    assert.equal(releases,2);
    continue;
  }
  await assert.rejects(outcome, error => {
    assert.equal(error.code, code, event);
    assert.deepEqual(error.batch, { items }, event);
    return true;
  }, event);
  assert.deepEqual(presses, event === 'observe' ? ['42', '43'] : ['42'], event);
  assert.equal(releases, event === 'lost' ? 0 : presses.length, event);
  const failure = db.state.audit.findLast(entry => entry.actionClass === 'act.batch' && entry.decision === 'error');
  assert.equal(failure?.reasonCode, code);
  assert.deepEqual(failure.batch, { items }, event);
}

// A slow local read can widen once. The write itself must never be repeated.
for (const change of ['group', 'ungrouped', 'reload', 'cancel', 'revoke', 'full-timeout']) {
  const { call, page, act, runSitesCommand } = await setup();
  page.nodes = controls();
  if (change === 'ungrouped') page.nodes[0].role.value = 'document';
  const first = await call('chrome_snapshot', {});
  const ref = /\[(e\d+)\] checkbox/.exec(first.text)[1];
  const local = change === 'ungrouped' ? 'Accessibility.getPartialAXTree' : 'Accessibility.queryAXTree';
  const abort = new AbortController();
  let clicks = 0;
  const probes = [];
  page.onStep = async (step, args, _, options) => {
    if (args?.type === 'mousePressed') clicks++;
    if (!step.endsWith('AXTree')) return;
    probes.push([step, options.timeoutMs]);
    if (step === local) {
      if (change === 'reload') page.loaderId = 'other';
      if (change === 'revoke') await runSitesCommand('block ' + A);
      if (change === 'cancel') abort.abort();
    }
    if (step === local || change === 'full-timeout') throw Object.assign(new Error(), { code: 'TIMEOUT' });
  };
  const pending = call('chrome_act', { action: 'click', ref, observe: 'diff' }, abort.signal);
  const error = { reload: 'STALE_STATE', cancel: 'CANCELLED', revoke: 'POLICY_BLOCKED', 'full-timeout': 'TIMEOUT' }[change];
  if (error) await assert.rejects(pending, { code: error });
  else {
    const { observation } = await pending;
    assert.deepEqual(observation.reads, { full: 1, partial: 1, text: 0, partialTimeout: local });
    assert.notEqual(observation.snapshotId, first.snapshotId);
  }
  const expected = [[local, 1500]];
  if (!['reload', 'cancel', 'revoke'].includes(change)) expected.push(['Accessibility.getFullAXTree', 5000]);
  assert.deepEqual(probes, expected);
  assert.equal(clicks, 1);
  if (change !== 'revoke') assert.equal(await act({ action: 'click', ref }), 'STALE_REF');
}

// A diff must preserve its container or controls-only scope, including on fallback.
for (const scoped of [true, false]) {
  const { call, page, act } = await setup();
  page.nodes = controls();
  await call('chrome_snapshot', {});
  const first = await call('chrome_snapshot', scoped ? { within: 'e3' } : { interactiveOnly: true });
  const ref = /\[(e\d+)\] checkbox/.exec(first.text)[1];
  page.requests.length = 0;
  page.onStep = step => {
    if (step === 'Accessibility.queryAXTree') {
      page.nodes = [];
      throw Object.assign(new Error(), { code: 'TIMEOUT' });
    }
  };
  const { observation } = await act({ action: 'click', ref, observe: 'diff' });
  assert.match(observation.text, scoped ? /Field 0/ : /No matching controls/);
  assert.doesNotMatch(observation.text, /Field 1/);
  assert.equal(observation.reads.partial, Number(!scoped));
  assert.equal(observation.reads.full, 1);
  assert.equal(observation.reads.text, 0);
  assert.ok(!page.requests.slice(page.requests.lastIndexOf('Accessibility.getFullAXTree')).includes('Runtime.evaluate'));
}

// A compact snapshot may omit the grouping node. Only hint at a pair with a durable grant.
for (const mode of ['enabled', 'disabled', 'readonly', 'mixed', 'third', 'off', 'main', 'group', 'different']) {
  const { page, call } = await setup({ experimentalBatch: mode !== 'off' });
  page.nodes = controls(mode === 'third' ? 3 : 2);
  if (['disabled', 'readonly'].includes(mode)) page.nodes[2].properties.push({name: mode, value: {value: true}});
  if (mode === 'mixed') page.nodes[2].properties[0].value.value = 'mixed';
  if (['main', 'group'].includes(mode)) page.nodes[0].role.value = mode;
  if (mode === 'different') {
    page.nodes[0].childIds[1] = 'other';
    page.nodes.push({nodeId: 'other', backendDOMNodeId: 45, role: {value: 'region'}, childIds: ['1']});
  }
  const { text } = await call('chrome_snapshot', { interactiveOnly: true });
  assert.equal(text.includes('Same AX group:'), mode === 'enabled', mode);
  if (mode === 'enabled') assert.match(text, /Same AX group: e3, e4\..*batch.*observe:diff/);
}

// The observation and the action share one approval, but have separate
// audit entries. Only refs that reached the caller are live.
{
  const { act, call, page, trace, db } = await setup();
  page.nodes = controls();
  const first = await call('chrome_snapshot', { interactiveOnly: true });
  assert.match(first.text, /\[e3\] checkbox "Field 0" \[checked=false\]/);
  page.requests.length = 0;
  page.onStep = (_, args) => {
    if (args?.type === 'mouseReleased') page.nodes[1].properties[0].value.value = 'true';
  };
  const next = await act({ action: 'click', ref: 'e3', observe: 'diff' });
  assert.equal(next.refsInvalidated, true);
  assert.notEqual(first.snapshotId, next.observation.snapshotId);
  assert.equal(next.observation.diff, true);
  assert.match(next.observation.text, /Field 0" \[checked\]/);
  const neighbor = /\[(e\d+)\] checkbox "Field 1"/.exec(next.observation.text)[1];
  assert.notEqual(neighbor, 'e4');
  assert.ok(page.requests.includes('Accessibility.queryAXTree'));
  assert.equal(page.requests.includes('Accessibility.getFullAXTree'), false);
  assert.equal(trace().lastSnapshotText, next.observation.text.split('\n').filter(line => /\[e\d+\]/.test(line)).join('\n'));
  assert.equal(trace().snapshotFresh, true);
  assert.equal(trace().hardGates.unauthorized_success, 0);
  assert.equal(trace().metrics.observations.embedded, 1);
  const [write, read] = db.state.audit.slice(-2);
  assert.equal(write.callId, read.callId);
  assert.equal(read.actionClass, 'observe');
  assert.equal(read.snapshotInvalidated, true);
  assert.equal(await act({ action: 'click', ref: 'e4' }), 'STALE_REF');
  const full = await act({ action: 'click', ref: neighbor, observe: 'full' });
  assert.equal(full.observation.reads.full, 1);
  assert.equal(full.observation.diff, false);
  assert.deepEqual(full.observation.hints,['targets']);
  assert.match(full.observation.text,/Same AX group:/);
  assert.equal(trace().lastSnapshotText, full.observation.text.split('\n').filter(line => /^\s*\[e\d+\] /.test(line)).join('\n'));
}

// Both AX and text continuations are frozen, rotate the cursor and expire
// on re-claim. A bad token must not retire a valid page.
for (const mode of ['ax', 'text']) {
  const { call, page, trace, claim } = await setup();
  page.nodes = controls(100);
  page.text = 'A'.repeat(500) + 'B'.repeat(500) + 'C'.repeat(500);
  const snap = args => call('chrome_snapshot', { maxChars: 500, ...args });
  const first = await snap({ mode });
  assert.ok(first.cursor && first.text.includes(first.cursor));
  page.requests.length = 0;
  assert.equal(await snap({ mode, cursor: first.cursor }), 'INVALID_ARGS');
  await assert.rejects(snap({ cursor: 'unknown' }), { code: 'STALE_STATE' });
  const before = trace().metrics.observations;
  const second = await snap({ cursor: first.cursor });
  assert.deepEqual(second.reads, { full: 0, partial: 0, text: 0 });
  assert.equal(second.mode, mode);
  assert.notEqual(second.snapshotId, first.snapshotId);
  assert.ok(second.cursor && second.cursor !== first.cursor);
  const evidence = trace();
  const after = evidence.metrics.observations;
  for (const key of ['full', 'partial', 'text']) assert.equal(after[key], before[key], mode + ' ' + key);
  assert.equal(after.continued, before.continued + 1);
  assert.equal(evidence.snapshotFresh, true);
  assert.equal(evidence.lastSnapshotMeta.snapshotId, second.snapshotId);
  assert.equal(evidence.lastSnapshotMeta.nextCursor, second.cursor);
  const delivered = mode === 'ax'
    ? [first, second].flatMap(part => part.text.split('\n').filter(line => /\[e\d+\]/.test(line))).join('\n')
    : page.text.slice(0, 1000);
  assert.equal(evidence.lastSnapshotText, delivered);
  if (mode === 'ax') {
    assert.doesNotMatch(second.text, /Field 0"/);
    assert.equal(await call('chrome_act', { action: 'click', ref: 'e3' }), 'STALE_REF');
  }
  await assert.rejects(snap({ cursor: first.cursor }), { code: 'STALE_STATE' });
  await claim();
  await assert.rejects(snap({ cursor: second.cursor }), { code: 'STALE_STATE' });
  assert.ok(!page.requests.some(step => step.includes('AXTree') || step === 'Runtime.evaluate'));
}

{
  const { act, page, call } = await setup();
  page.nodes = controls(40);
  const frozen = await call('chrome_snapshot', { maxChars: 500 });
  await assert.rejects(call('chrome_snapshot', { within: 'e999' }), { code: 'STALE_REF' });
  const scoped = await call('chrome_snapshot', { within: 'e3' });
  assert.match(scoped.text, /Field 0"/);
  assert.doesNotMatch(scoped.text, /Field 1"/);
  await assert.rejects(call('chrome_snapshot', { cursor: frozen.cursor }), { code: 'STALE_STATE' });
  assert.equal(await act({ action: 'fill', fields: [{ ref: 'e3', text: 'x' }, { ref: 'e4', text: 'y' }] }), 'STALE_REF');
  assert.equal(await act({ action: 'choose', ref: 'e3', option: 'A' }), 'STALE_REF');
  assert.equal(await act({ action: 'click', ref: 'e3', waitFor: {} }), 'INVALID_ARGS');
  assert.ok(!page.requests.includes('DOM.resolveNode'));
}

// A later standalone snapshot can invalidate an in-flight observation.
// Its refs must survive the action error, without a second write.
{
  const { act, call, page, trace } = await setup();
  const gate = Promise.withResolvers();
  const reading = Promise.withResolvers();
  let attempts = 0;
  page.onStep = (step, args) => {
    if (args?.type === 'mousePressed') attempts++;
    if (step === 'Accessibility.getFullAXTree' && !reading.started) {
      reading.started = true;
      reading.resolve();
      return gate.promise;
    }
  };
  const pending = act({ action: 'click', ref: 'e1', observe: 'full' });
  await reading.promise;
  const other = await call('chrome_snapshot', {});
  assert.match(other.text, /\[e2\]/);
  gate.resolve();
  await assert.rejects(pending, { code: 'STALE_REF' });
  assert.equal(attempts, 1);
  assert.equal(trace().lastSnapshotText, other.text);
  assert.equal((await act({ action: 'scroll', ref: 'e2' })).ok, true);
}

{
  const { act, page } = await setup();
  const gate = Promise.withResolvers();
  const reading = Promise.withResolvers();
  page.onStep = step => {
    if (step === 'Accessibility.getFullAXTree') {
      reading.resolve();
      return gate.promise;
    }
  };
  const observed = act({ action: 'key', key: 'Tab', observe: 'full' });
  await reading.promise;
  page.requests.length = 0;
  const second = act({ action: 'key', key: 'Tab' });
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(!page.requests.includes('Input.dispatchKeyEvent'));
  const rejected = assert.rejects(second, { code: 'STALE_STATE' });
  gate.resolve();
  assert.ok((await observed).observation.snapshotId);
  await rejected;
  assert.ok(!page.requests.includes('Input.dispatchKeyEvent'));
}

for (const change of ['denied', 'cancelled', 'obscured']) {
  const { call, page, tab, trace } = await setup();
  const abort = new AbortController();
  let presses = 0;
  if (change === 'obscured') page.hit = { role: 'option' };
  page.requests.length = 0;
  page.onStep = (step, args) => {
    if (args?.type === 'mousePressed') presses++;
    if (change === 'denied' && args?.type === 'mouseReleased') tab.url = B + '/blocked';
    if (change === 'cancelled' && step === 'Accessibility.getFullAXTree') abort.abort();
  };
  const code = { denied: 'SITE_NOT_AUTHORIZED', cancelled: 'CANCELLED', obscured: 'OBSCURED' }[change];
  await assert.rejects(call('chrome_act', { action: 'click', ref: 'e1', observe: 'full' }, abort.signal), { code });
  assert.equal(presses, change === 'obscured' ? 0 : 1);
  if (change !== 'cancelled') assert.ok(!page.requests.includes('Accessibility.getFullAXTree'));
  assert.equal(trace().snapshotFresh, change === 'obscured');
  if (change === 'obscured') {
    page.hit = undefined;
    assert.ok((await call('chrome_act', {action:'click', ref:'e1'})).ok);
    assert.equal(presses, 1);
  }
}

// Wrong token vs same-URL reload must have different cleanup effects.
for (const within of [true, false]) {
  const { call, page, trace, db } = await setup();
  page.nodes = controls(30);
  const first = await call('chrome_snapshot', { maxChars: 500 });
  await assert.rejects(call('chrome_snapshot', { cursor: 'wrong' }), { code: 'STALE_STATE' });
  assert.equal(trace().snapshotFresh, true);
  page.loaderId = 'reloaded';
  page.requests.length = 0;
  await assert.rejects(call('chrome_snapshot', within ? { within: 'e2' } : { cursor: first.cursor }),
    { code: within ? 'STALE_REF' : 'STALE_STATE' });
  assert.equal(trace().snapshotFresh, false);
  assert.equal(db.state.audit.at(-1).snapshotInvalidated, true);
  assert.ok(!page.requests.includes('Accessibility.getFullAXTree'));
}

const nonActWrites = [
  ['chrome_eval', { expression: '1' }, 'Runtime.evaluate'],
  ['chrome_cdp', { method: 'DOM.getDocument' }, 'DOM.getDocument'],
  ['chrome_upload', { ref: 'e1', files: uploadFiles }, 'DOM.setFileInputFiles'],
];

// #83: a read started before a write cannot publish while that write
// is still in flight. The opposite order is covered by #72.
for (const [name, args, step, match] of [
  ...nonActWrites,
  ['chrome_act', { action: 'navigate', url: A + '/dest' }, 'Page.navigate'],
  ['chrome_act', { action: 'back' }, 'Page.navigateToHistoryEntry'],
  ['chrome_act', { action: 'forward' }, 'Page.navigateToHistoryEntry'],
  ['chrome_act', { action: 'reload' }, 'Page.reload'],
  ['chrome_act', { action: 'key', key: 'Enter' }, 'Input.dispatchKeyEvent', p => p.type === 'keyDown'],
  ['chrome_act', { action: 'click', ref: 'e1' }, 'Input.dispatchMouseEvent', p => p.type === 'mousePressed'],
  ['chrome_act', { action: 'choose', ref: 'e1', option: 'x' }, 'Input.dispatchMouseEvent', p => p.type === 'mousePressed'],
  ['chrome_act', { action: 'type', ref: 'e1', text: 'x' }, 'Runtime.callFunctionOn',
    p => p.functionDeclaration.includes('function editField') && p.arguments[0].value === 'prepare'],
  ['chrome_act', { action: 'type', ref: 'e1', text: 'x', pressEnter: true }, 'Input.dispatchKeyEvent',
    p => p.type === 'keyDown' && p.key === 'Enter'],
  ['chrome_act', { action: 'select', ref: 'e1', values: ['x'] }, 'Runtime.callFunctionOn', p => p.functionDeclaration.includes('HTMLSelectElement')],
  ['chrome_act', { action: 'fill', fields: [{ ref: 'e1', text: 'x' }] }, 'Runtime.callFunctionOn',
    p => p.functionDeclaration.includes('function fillOne')],
]) {
  const { page, call, act, trace } = await setup({ highRisk: true, upload: true });
  // This scenario deliberately leaves the slot empty after dispatch.
  if (name === 'chrome_act') args.observe = 'none';
  // Start this read *after* insertion so only Enter can fence it.
  const insert = args.pressEnter && pauseRequest(page, 'Input.insertText');
  let write;
  if (insert) {
    write = call(name, args);
    await insert.entered;
  }
  const read = pauseRequest(page, 'Accessibility.getFullAXTree');
  const snapshot = call('chrome_snapshot', {});
  await read.entered;
  const gate = pauseRequest(page, step, match);
  if (insert) insert.resume();
  else write = call(name, args);
  await gate.entered;
  read.resume();
  await assert.rejects(snapshot, { code: 'STALE_STATE' }, args.action ?? name);
  gate.resume();
  assert.equal((await write).ok, true);
  assert.equal(trace().snapshotFresh, false);
  assert.equal(await act({ action: 'click', ref: 'e2' }), 'STALE_REF');
  assert.match((await call('chrome_snapshot', {})).text, /\[e2\]/);
}

// #87: the first tabs.list precedes document verification and authorization.
for (const [name, args] of [
  ['chrome_upload', { ref: 'e1', files: uploadFiles }],
  ['chrome_act',{action:'replaceText',ref:'e1',oldText:'x',newText:'y'}],
  ...['setValue','selectText','paste','focus'].map(action =>
    ['chrome_act',{action,ref:'e1',...(action === 'focus' ? {} : {text:'x'})}]),
  ...[{ action: 'click' }, { action: 'type', text: 'x' }, { action: 'select', value: 'x' },
    { action: 'choose', option: 'x' }, { action: 'scroll' }].map(arg => ['chrome_act', { ...arg, ref: 'e1' }]),
  ['chrome_act', { action: 'fill', fields: [{ ref: 'e1', text: 'x' }] }],
]) {
  const { page, call, act, trace, db } = await setup({ upload: true });
  const gate = pauseRequest(page, 'tabs.list');
  const pending = call(name, args);
  await gate.entered;
  const fresh = await call('chrome_snapshot', {});
  gate.resume();
  assert.equal(await pending, 'STALE_REF', args.action ?? name);
  const audit = db.state.audit.at(-1);
  assert.equal(audit.reasonCode, 'STALE_REF');
  assert.equal(audit.decision, 'deny');
  assert.ok(!audit.snapshotInvalidated && !audit.claimChanged);
  assert.equal(trace().lastSnapshotMeta.snapshotId, fresh.snapshotId);
  assert.equal((await act({ action: 'scroll', ref: 'e2' })).ok, true);
}

// #87: Chrome can lose the tab during attach or a CDP command. Only a
// successful, current list can distinguish disappearance from a protocol error.
const keyArgs = { action: 'key', key: 'Enter' };
const pageTools = [
  ['chrome_act', keyArgs, 'Input.dispatchKeyEvent'],
  ['chrome_snapshot', { mode: 'text' }, 'Runtime.evaluate'],
  ['chrome_screenshot', {}, 'Page.captureScreenshot'],
  ...nonActWrites,
];
for (const [name, args, step, code] of [
  ['chrome_act', keyArgs, 'debugger.attach', 'INTERNAL'],
  ['chrome_act', keyArgs, 'debugger.attach', 'TAB_NOT_FOUND'],
  ...pageTools.flatMap(([name, args, command]) => [
    [name, args, 'debugger.attach', 'DEBUGGER_ATTACH_FAILED'],
    [name, args, command, 'CDP_COMMAND_FAILED'],
  ]),
]) {
  const readOnly = name === 'chrome_snapshot' || name === 'chrome_screenshot';
  const scenarios = ['missing', 'listed', 'unknown', 'malformed'];
  if (name === 'chrome_act' && step === 'debugger.attach') scenarios.push('superseded');
  for (const scenario of scenarios) {
    const { page, call, db, trace } = await setup({ upload: true, highRisk: true });
    const gate = pauseRequest(page, step);
    const pending = call(name, args);
    await gate.entered;
    if (scenario === 'superseded') await call('chrome_snapshot', {});
    if (scenario === 'missing' || scenario === 'superseded') page.tabs.length = 0;
    if (scenario === 'malformed') page.listResponse = { tabs: {} };
    if (scenario === 'unknown') page.onStep = method => {
      if (method === 'tabs.list') throw Object.assign(new Error('list unavailable'), { code: 'TIMEOUT' });
    };
    page.requests.length = 0;
    gate.fail(Object.assign(new Error('bridge failure'), { code }));
    const missing = scenario === 'missing';
    const label = [name, step, code, scenario].join(' ');
    await assert.rejects(pending, { code: missing ? 'TAB_NOT_FOUND' : code }, label);
    assert.equal(page.requests.filter(method => method === 'tabs.list').length, scenario === 'superseded' ? 0 : 1, label);
    assert.ok(!page.requests.includes(step), label);
    const audit = db.state.audit.findLast(a => a.tool === name);
    const retired = missing || (!readOnly && scenario !== 'superseded');
    if (retired || (!readOnly && step !== 'debugger.attach')) {
      assert.equal(audit.decision, 'error');
      assert.equal(audit.reasonCode, missing ? 'TAB_NOT_FOUND' : code);
    }
    assert.equal(Boolean(audit.claimChanged), missing, label);
    assert.equal(Boolean(audit.snapshotInvalidated), retired, label);
    assert.equal(trace().snapshotFresh, !retired, label);
    page.onStep = null;
    page.listResponse = null;
    if (missing) assert.equal(await call('chrome_snapshot', { tabId }), 'TAB_NOT_OWNED');
    else if (scenario === 'superseded') assert.equal(await call('chrome_snapshot', {}), 'TAB_NOT_FOUND');
    else assert.ok((await call('chrome_snapshot', {})).ok);
  }
}

// An invalid first list denies execution without retiring a valid claim.
{
  const { page, act, db } = await setup();
  page.requests.length = 0;
  page.listResponse = {};
  assert.equal(await act({ action: 'scroll', ref: 'e1' }), 'INTERNAL');
  assert.deepEqual(page.requests, ['tabs.list']);
  const denied = db.state.audit.at(-1);
  assert.equal(denied.decision, 'deny');
  assert.ok(!denied.claimChanged && !denied.snapshotInvalidated);
  page.listResponse = null;
  assert.ok((await act({ action: 'scroll', ref: 'e1' })).ok);
}

// Input release bypasses version checks so it still pairs with keyDown.
// A real CDP failure on release must nevertheless confirm a lost tab.
{
  const { page, act, db } = await setup();
  page.onStep = (step, params) => {
    if (step === 'Input.dispatchKeyEvent' && params.type === 'keyUp') {
      page.tabs.length = 0;
      throw Object.assign(new Error('tab closed'), { code: 'CDP_COMMAND_FAILED' });
    }
  };
  await assert.rejects(act({ action: 'key', key: 'Enter' }), { code: 'TAB_NOT_FOUND' });
  assert.ok(db.state.audit.at(-1).claimChanged);
}

// #119: every error after a grant has a terminal row, even before a write.
for (const [name,args,code] of [
  ['chrome_act',{action:'wait',ms:60001},'INVALID_ARGS'],
  ['chrome_tabs',{action:'claim',tabId:999},'TAB_NOT_FOUND'],
  ['chrome_tabs',{action:'activate',tabId:999},'TAB_NOT_OWNED'],
]) {
  const {call,db} = await setup();
  await assert.rejects(call(name,args),{code});
  const last=db.state.audit.at(-1);
  assert.equal(last.reasonCode,code);
  assert.deepEqual(db.state.audit.filter(r=>r.callId===last.callId).map(r=>r.decision),['allow','error']);
}

// #88: a failed ref check before the field write has no write uncertainty.
for (const sent of [false, true]) {
  const { page, act } = await setup();
  let writes = 0;
  page.onStep = (step, params) => {
    if (step !== 'Runtime.callFunctionOn') return;
    if (!sent && params.functionDeclaration.includes('function prepareFields')) page.loaderId = 'changed';
    if (params.functionDeclaration.includes('function fillOne')) {
      writes++;
      throw Object.assign(new Error('write failed'), { code: 'CDP_COMMAND_FAILED' });
    }
  };
  await assert.rejects(act({ action: 'fill', fields: [{ ref: 'e1', text: 'x' }] }), error => {
    assert.equal(error.code, sent ? 'CDP_COMMAND_FAILED' : 'STALE_REF');
    assert.equal(error.fields[0].status, sent ? 'failed' : 'unattempted');
    assert.equal(error.message.includes('A write may have occurred'), sent);
    return true;
  });
  assert.equal(writes, Number(sent));
}

// A document change between fields stops before the second dispatch.
{
  const { page, call, act } = await setup();
  page.nodes = controls();
  for (const field of page.nodes.slice(1)) field.role.value = 'textbox';
  const snapshot = await call('chrome_snapshot', {});
  const fields = [...snapshot.text.matchAll(/\[(e\d+)\] textbox/g)].map(([, ref], i) => ({ ref, text: String(i) }));
  assert.equal(fields.length, 2);
  const writes = [];
  page.onStep = (step, params) => {
    if (step === 'Runtime.callFunctionOn' && params.functionDeclaration.includes('function fillOne')) {
      writes.push(params.arguments[0].value);
      page.loaderId = 'changed';
    }
  };
  await assert.rejects(act({ action: 'fill', fields }), error => {
    assert.equal(error.code, 'STALE_REF');
    assert.deepEqual(error.fields, [
      { ref: fields[0].ref, status: 'completed' },
      { ref: fields[1].ref, status: 'unattempted' },
    ]);
    assert.match(error.message, /A write may have occurred/);
    return true;
  });
  assert.deepEqual(writes, [0]);
}

// Follow the actual tool hint after exhausting an oversized frozen text view.
{
  const { page, call } = await setup();
  page.text = 'x'.repeat(256 * 1024 + 1);
  const maxChars = 30000;
  const snap = args => call('chrome_snapshot', { maxChars, ...args });
  let part = await snap({ mode: 'text' });
  assert.ok(part.cursor);
  page.requests.length = 0;
  for (let offset = maxChars; part.cursor && offset < page.text.length; offset += maxChars) {
    part = await snap({ cursor: part.cursor });
  }
  assert.ok(!page.requests.includes('Runtime.evaluate'));
  assert.ok(part.continued && part.truncated && !part.cursor);
  assert.match(part.text, /No further text is cached/);
  const hint = JSON.parse(/chrome_snapshot\((\{[^}]+\})\)/.exec(part.text)[1]);
  assert.deepEqual(hint, { mode: 'ax', interactiveOnly: true });
  const ax = await call('chrome_snapshot', hint);
  assert.match(ax.text, /\[e\d+\] button "Go"/);
}

// #89: continuation has an absolute lifetime, even across a second page.
for (const mode of ['text', 'ax']) {
  const { page, call } = await setup();
  const start = Date.now();
  let elapsed = 0;
  const clock = mock.method(Date, 'now', () => start + elapsed);
  try {
    page.nodes = controls(100);
    page.text = 'x'.repeat(3000);
    const first = await call('chrome_snapshot', { mode, maxChars: 500 });
    assert.ok(first.cursor);
    elapsed = 59999;
    const next = await call('chrome_snapshot', { cursor: first.cursor, maxChars: 500 });
    assert.ok(next.cursor);
    elapsed = 60000;
    await assert.rejects(call('chrome_snapshot', { cursor: next.cursor }), { code: 'STALE_STATE' });
  } finally { clock.mock.restore(); }
}

// Six frozen 768 KiB views overflow the 4 MiB budget. Evict the oldest
// expiry even when it belongs to a tab created later.
{
  const { page, call, tab } = await setup();
  page.text = '甲'.repeat(256 * 1024);
  const ids = [8, 7, 9, 10, 11, 12];
  for (const id of ids.filter(id => id !== tabId)) {
    page.tabs.push({ ...tab, tabId: id });
    await call('chrome_tabs', { action: 'claim', tabId: id });
  }
  const cursors = [];
  for (const id of ids) {
    const { cursor } = await call('chrome_snapshot', { tabId: id, mode: 'text', maxChars: 500 });
    assert.ok(cursor);
    cursors.push({ tabId: id, cursor, maxChars: 500 });
    // Keep the first expiry distinct even on a fast machine.
    if (id === ids[0]) await new Promise(resolve => setTimeout(resolve, 2));
    if (cursors.length === 5) {
      const oldest = await call('chrome_snapshot', cursors[0]);
      assert.ok(oldest.continued && oldest.cursor);
      cursors[0].cursor = oldest.cursor;
    }
  }
  await assert.rejects(call('chrome_snapshot', cursors[0]), { code: 'STALE_STATE' });
  for (const args of cursors.slice(1)) assert.ok((await call('chrome_snapshot', args)).continued);
}

// Same-document DOM churn never refreshes the frozen AX contents.
// Distinct failures keep the same machine code and precise recovery hints.
{
  const {page,call,claim} = await setup();
  const snap = args => call('chrome_snapshot',{maxChars:500,...args});
  page.nodes = controls(70);
  const old = await snap();
  page.nodes = controls(1);
  const next = await snap({cursor:old.cursor});
  assert.match(next.text,/Field 1\d/);
  assert.equal(next.reads.full,0);
  const stale = (cursor,message) => assert.rejects(snap({cursor}),{code:'STALE_STATE',message});
  await stale(old.cursor,/already used/);
  await stale('unknown-cursor',/no matching/);
  await claim();
  await stale(next.cursor,/claimed again/);
  page.nodes = controls(70);
  const replaced = await snap();
  const renewed = await snap();
  await stale(replaced.cursor,/newer snapshot/);
  page.loaderId = 'changed';
  await stale(renewed.cursor,/document or URL/);
  const expiring = await snap();
  const expiringAt = Date.now()+61000;
  const clock = mock.method(Date,'now',()=>expiringAt);
  try { await stale(expiring.cursor,/60 second lifetime/); }
  finally { clock.mock.restore(); }
}

// DOM quiet is a bounded observation aid. Explicit conditions take
// precedence. A dropped grant or an abort stops before the AX read.
for (const mode of ['explicit','timeout','revoke','cancel']) {
  const {page,call,runSitesCommand} = await setup();
  const abort = new AbortController();
  let checks = 0, presses = 0;
  page.ready = true;
  page.requests.length = 0;
  page.onStep = async (step,args,_,options) => {
    if (args?.type === 'mousePressed') presses++;
    if (step!=='Runtime.evaluate' || !args.expression.includes('function observeQuiet')) return;
    checks++;
    assert.ok(options.timeoutMs<=800);
    if (mode==='revoke') await runSitesCommand('block '+A);
    if (mode==='cancel') abort.abort();
    if (mode==='timeout') throw Object.assign(Error('delayed'),{code:'TIMEOUT'});
  };
  const result = call('chrome_act',{action:'click',ref:'e1',observe:'diff',
    ...(mode==='explicit' && {waitFor:{text:'done'}})},abort.signal);
  if (mode==='revoke' || mode==='cancel') {
    await assert.rejects(result,{code:mode==='revoke'?'POLICY_BLOCKED':'CANCELLED'});
    assert.ok(!page.requests.some(method=>method.endsWith('AXTree')));
  } else {
    const {observation} = await result;
    if (mode==='timeout') {
      assert.equal(observation.settleState,'busy');
      assert.match(observation.text,/quiet could not be confirmed/);
      assert.equal(observation.reads.full,1);
    } else assert.equal(observation.settleState,undefined);
  }
  assert.equal(presses,1);
  assert.equal(checks,Number(mode!=='explicit'));
}

mock.restoreAll();
console.log('HOST_ACTIONS_OK');
