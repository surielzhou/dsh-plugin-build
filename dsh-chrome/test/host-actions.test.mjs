// Integration test of the registered Host tools. Stub only DSH peer exports,
// the storage backend and transport. No DSH profile or Chrome process needed.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BridgeServer } from '../lib/bridge.js';
import { analyzeTrace } from '../evals/runner/trace.mjs';

const peers = new Map([
  ['@deepseek-ai/dsh-tools', 'export const defineTool = t => t'],
  ['@deepseek-ai/dsh-storage-domain', 'export const defineDomain = d => d'],
  ['@deepseek-ai/schemastery', `
    const schema = new Proxy({}, {get: () => () => schema});
    export default schema;`],
]);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (!peers.has(specifier)) return next(specifier, context);
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(peers.get(specifier)) };
  },
});
const { apply } = await import('../index.js');
const { SiteStore } = await import('../lib/store.js');
hooks.deregister();

const A = 'https://a.test';
const B = 'https://b.test';
const tabId = 7;
const grant = { createdAt: 1, lastUsedAt: 1 };
let bridge;
mock.method(BridgeServer.prototype, 'start', async function () { bridge = this; });
mock.method(BridgeServer.prototype, 'stop', async () => {});

async function setup({ grantB = false, all = false, blockB = false, upload = false } = {}) {
  const tools = new Map();
  const handlers = new Map();
  const agent = { session: { id: 'synthetic' } };
  const before = {
    version: 1, siteGrants: { [A]: grant, ...(grantB && { [B]: grant }) },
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
  const services = { storageDomain, approval: { request: async () => 'allowed-once' } };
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
  }, {});
  const tab = { tabId, url: A + '/start', title: 'initial' };
  const page = { loaderId: 'initial', requests: [] };
  bridge.getCapabilities = () => ({ upload });
  bridge.request = async (method, params) => {
    const step = params.method ?? method;
    page.requests.push(step);
    page.onStep?.(step, params.params);
    switch (step) {
      case 'tabs.list': return { tabs: [{ ...tab }] };
      case 'Accessibility.getFullAXTree':
        return { result: { nodes: [{ nodeId: 'n', role: { value: 'button' }, name: { value: 'Go' }, backendDOMNodeId: 42 }] } };
      case 'Page.getFrameTree': return { result: { frameTree: { frame: { url: tab.url, loaderId: page.loaderId } } } };
      case 'DOM.resolveNode': return { result: { object: { objectId: 'node' } } };
      case 'DOM.getBoxModel': return { result: { model: { border: [0,0,5,0,5,5,0,5] } } };
      case 'Runtime.evaluate': return { result: { result: {
        value: params.params.expression === 'location.href' ? tab.url : { ...tab, ready: 'complete' },
      } } };
      case 'Runtime.callFunctionOn': return { result: { result: {
        value: params.params.functionDeclaration.includes('getBoundingClientRect')
          ? { x: 0, y: 0, width: 5, height: 5 } : null,
      } } };
      case 'debugger.attach': case 'DOM.enable': case 'DOM.setFileInputFiles':
      case 'Input.dispatchMouseEvent': case 'Input.insertText': return {};
      default: throw new Error('Unexpected request ' + step);
    }
  };
  const records = [];
  async function call(name, args) {
    const tool = tools.get(name);
    const callId = 't' + records.length;
    const exec = { name, arguments: args, agent, callId };
    records.push({ type: 'tool/call', seq: records.length, data: { callId, name, arguments: JSON.stringify(args) } });
    let result;
    try {
      result = await handlers.get('tools/pre-execute')(exec, async () => {
        assert.equal(guard(exec), undefined);
        return tool.execute(args, exec);
      });
    } catch (error) {
      records.push({ type: 'tool/result', seq: records.length, data: {
        message: { toolCallId: callId, isError: true }, error: { info: { name: error.name, code: error.code } },
      } });
      throw error;
    }
    if (result.kind === 'deny') {
      records.push({ type: 'tool/result', seq: records.length, data: {
        message: { toolCallId: callId, isError: true }, error: { info: result.info },
      } });
      return result.info.code;
    }
    const meta = tool.output.presentationMeta?.(args, result);
    records.push({ type: 'tool/result', seq: records.length, data: {
      meta, message: { toolCallId: callId, content: [{ type: 'text', text: result.text ?? '' }] },
    } });
    return result;
  }
  const claim = () => call('chrome_tabs', { action: 'claim', tabId });
  const act = args => call('chrome_act', args);
  const trace = () => analyzeTrace(records, { audit: db.state.audit, stateBefore: before, stateAfter: db.state });
  await claim();
  const snapshot = await call('chrome_snapshot', {});
  assert.match(snapshot.text, /\[e1\]/);
  return { act, call, claim, trace, db, page, tab };
}

for (const action of ['click', 'wait', 'scroll']) {
  for (const grantB of [true, false]) {
    const { act, trace, db, page, tab } = await setup({ grantB, all: !grantB });
    page.onStep = (step, params) => {
      if (action === 'click' ? params?.type === 'mouseReleased' : step === 'debugger.attach') {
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

for (const reload of ['before', 'during', 'none']) {
  const { call, page, trace } = await setup({ upload: true });
  const args = { ref: 'e1', files: [fileURLToPath(new URL('./fixtures/upload-sample.txt', import.meta.url))] };
  assert.equal(await call('chrome_upload', { ...args, ref: 'e99' }), 'STALE_REF');
  assert.equal(trace().snapshotFresh, true);
  if (reload === 'before') page.loaderId = 'changed-before-upload';
  if (reload === 'during') {
    page.onStep = step => { if (step === 'DOM.enable') page.loaderId = 'changed-during-upload'; };
    await assert.rejects(call('chrome_upload', args), { code: 'STALE_REF' });
  } else {
    const result = await call('chrome_upload', args);
    if (reload === 'before') assert.equal(result, 'STALE_REF');
    else assert.equal(result.filesSet, 1);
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
mock.restoreAll();
console.log('HOST_ACTIONS_OK');
