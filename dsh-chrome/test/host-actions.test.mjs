// Integration test of the registered Host tools. Stub only DSH peer exports,
// the storage backend and transport. No DSH profile or Chrome process needed.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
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
hooks.deregister();

const A = 'https://a.test';
const B = 'https://b.test';
const tabId = 7;
const grant = { createdAt: 1, lastUsedAt: 1 };
let bridge;
mock.method(BridgeServer.prototype, 'start', async function () { bridge = this; });
mock.method(BridgeServer.prototype, 'stop', async () => {});

async function setup({ grantB = false, all = false, blockB = false } = {}) {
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
  let guard;
  apply({
    get: key => key === 'storageDomain' ? storageDomain : null,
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
      case 'Runtime.callFunctionOn': return { result: { result: { value: null } } };
      case 'debugger.attach': case 'DOM.enable': case 'Input.dispatchMouseEvent': return {};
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
        message: { toolCallId: callId, isError: true }, error: { code: error.code },
      } });
      throw error;
    }
    if (result.kind === 'deny') return result.info.code;
    const meta = tool.output.presentationMeta(args, result);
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
  return { act, claim, trace, db, page, tab };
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
    if (change !== 'none') assert.equal(await act({ action: 'click', ref: 'e1' }), 'STALE_REF');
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
