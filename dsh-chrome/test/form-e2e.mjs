// Opt-in smoke. Run "node test/form-e2e.mjs" or add "--pairs=3".
// Use "--cursor" alone for the two-page text fixture.
// Only the transport and DSH service registrations are stubbed. The Host,
// AX tree, DOM, input dispatch and form event log all run for real. No existing
// profile, extension, DSH instance, browser socket or external site is needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock } from 'node:test';

const cursorOnly = process.argv.includes('--cursor');
const fixture = cursorOnly ? 'cursor.html' : 'form-e2e.html';
const html = await readFile(new URL('./fixtures/' + fixture, import.meta.url), 'utf8');
const chrome = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Chrome's private child-process pipe carries NUL-delimited JSON. A fresh temp
// profile and a new blank target keep every request away from existing tabs.
async function withPage(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-form-'));
  const child = spawn(chrome, [
    '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-sync', '--disable-extensions', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND',
    '--user-data-dir=' + dir, '--remote-debugging-pipe', '--window-size=1280,960', 'about:blank',
  ], { stdio: ['ignore', 'ignore', process.env.CHROME_VERBOSE ? 'inherit' : 'ignore', 'pipe', 'pipe'] });
  const closed = new Promise(resolve => child.once('close', resolve));
  const pending = new Map();
  let next = 0;
  let buffer = '';
  function fail(err) {
    for (const { reject } of pending.values()) reject(err);
  }
  child.on('error', fail);
  child.once('exit', (code, signal) => fail(Error('Chrome exited ' + (signal ?? code))));
  child.stdio[3].on('error', fail);
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    const packets = (buffer + chunk).split('\0');
    buffer = packets.pop();
    for (const packet of packets) {
      if (!packet) continue;
      const { id, result, error } = JSON.parse(packet);
      const request = pending.get(id);
      if (!request) continue;
      if (error) request.reject(Error(error.message));
      else request.resolve(result);
    }
  });
  function send(method, params = {}, sessionId) {
    const id = ++next;
    const request = Promise.withResolvers();
    pending.set(id, request);
    const timer = setTimeout(() => request.reject(Error('Timed out: ' + method)), 15000);
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    return request.promise.finally(() => {
      clearTimeout(timer);
      pending.delete(id);
    });
  }
  try {
    await once(child, 'spawn');
    const { product } = await send('Browser.getVersion');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cdp = (method, params) => send(method, params, sessionId);
    const { frameTree } = await cdp('Page.getFrameTree');
    await cdp('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    console.log(product);
    await fn(cdp);
  } finally {
    if (child.pid && child.exitCode === null && !child.signalCode) child.kill('SIGTERM');
    const force = setTimeout(() => child.kill('SIGKILL'), 5000);
    await closed;
    clearTimeout(force);
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function registerHost(cdp, counts) {
  const peers = new Map([
    ['@deepseek-ai/dsh-tools', 'export const defineTool = t => t'],
    ['@deepseek-ai/dsh-storage-domain', 'export const defineDomain = d => d'],
    ['@deepseek-ai/schemastery', 'const z=new Proxy({},{get:()=>()=>z});export default z'],
  ]);
  const hook = registerHooks({
    resolve(id, context, next) {
      if (!peers.has(id)) return next(id, context);
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(peers.get(id)) };
    },
  });
  const { apply } = await import('../index.js');
  const { BridgeServer } = await import('../lib/bridge.js');
  hook.deregister();
  const tools = new Map();
  const agent = { session: { id: 'form-fixture' } };
  let guard, policy, seq = 0;
  mock.method(BridgeServer.prototype, 'start', async function () {
    this.getCapabilities = () => ({});
    this.hasConnection = () => true;
    this.request = async (method, payload, options) => {
      if (method === 'tabs.list') return { tabs: [{ tabId: 1, url: 'about:blank', title: cursorOnly ? 'Harbor field notes' : 'Local order wizard' }] };
      if (method === 'debugger.attach') return {};
      assert.equal(method, 'cdp');
      assert.equal(payload.tabId, 1);
      if (payload.method === 'Accessibility.getFullAXTree') counts.full++;
      const partial = ['Accessibility.getPartialAXTree', 'Accessibility.queryAXTree'].includes(payload.method);
      if (partial) counts.partial++;
      const pending = cdp(payload.method, payload.params);
      options?.onSent?.();
      return { result: await pending };
    };
  });
  apply({
    get: () => null, effect: start => start(),
    on: (event, fn) => { if (event === 'tools/pre-execute') policy = fn; },
    tools: { register: tool => tools.set(tool.name, tool), guard: fn => { guard = fn; } },
    systemPrompt: { section() {} }, agents: { list: () => [] },
  }, {});
  async function call(name, args) {
    const tool = tools.get(name);
    const exec = { name, agent, arguments: args, callId: String(++seq), signal: AbortSignal.timeout(30000) };
    const decision = await policy(exec, async () => ({ kind: 'allow' }));
    if (decision.kind === 'deny') throw Object.assign(Error(decision.message), decision.info);
    assert.equal(guard(exec), undefined);
    const result = await tool.execute(args, exec);
    assert.equal(result.ok, true);
    const view = name === 'chrome_snapshot' ? result : result.observation;
    if (view) {
      const rendered = tool.output.render(args, result).map(b => b.text).join('\n');
      assert.ok(rendered.includes(view.text), 'snapshot must be delivered in tool output');
      if (name === 'chrome_act') {
        counts.embedded++;
        counts.embeddedChars += view.text.length;
      }
      counts.chars += view.text.length;
    }
    return result;
  }
  const claim = await call('chrome_tabs', { action: 'claim', tabId: 1 });
  if (cursorOnly) assert.deepEqual(JSON.parse(JSON.stringify(claim)), claim, 'claim must be lossless JSON');
  return {
    snapshot(args = {}) { counts.snapshot++; return call('chrome_snapshot', args); },
    act(args) { counts.act++; return call('chrome_act', args); },
  };
}

function ref(snapshot, label, role) {
  const line = snapshot.text.split('\n').find(row => row.includes('"' + label + '"') && (!role || row.includes('] ' + role + ' ')));
  assert.ok(line, 'Missing ' + label + ' in\n' + snapshot.text.slice(-1400));
  return line.match(/\[(e\d+)\]/)[1];
}

async function evaluate(cdp, expression) {
  const response = await cdp('Runtime.evaluate', { expression, returnByValue: true });
  assert.equal(response.exceptionDetails, undefined);
  return response.result.value;
}

const empty = { snapshot: 0, act: 0, embedded: 0, chars: 0, embeddedChars: 0, full: 0, partial: 0 };

async function verifyCursor(cdp, counts) {
  // Capture the actual browser response without a second read of the DOM.
  const reads = [];
  const host = await registerHost(async (method, params) => {
    const result = await cdp(method, params);
    if (method === 'Runtime.evaluate') reads.push(result.result.value);
    return result;
  }, counts);
  const first = await host.snapshot({ mode: 'text', maxChars: 500 });
  assert.deepEqual(first.reads, { full: 0, partial: 0, text: 1 });
  assert.equal(reads.length, 1);
  const body = reads[0].replace(/\s+/g, ' ').trim();
  assert.equal(first.text.split('\n')[0], body.slice(0, 500));
  assert.match(first.text, /HARBOR-27/);
  assert.doesNotMatch(first.text, /LANTERN-84/);
  assert.ok(first.truncated && first.cursor && first.text.includes(first.cursor));
  const last = await host.snapshot({ cursor: first.cursor });
  assert.ok(last.continued && !last.truncated && last.cursor === null);
  assert.ok(first.snapshotId && last.snapshotId && last.snapshotId !== first.snapshotId);
  assert.equal(last.text.split('\n').at(-1), body.slice(500));
  assert.match(last.text, /LANTERN-84/);
  assert.deepEqual(last.reads, { full: 0, partial: 0, text: 0 });
  assert.equal(reads.length, 1);
  assert.equal(counts.full + counts.partial, 0);
  console.log('CURSOR_OK', { characters: body.length, snapshots: counts.snapshot, textReads: reads.length });
}

// Exercise the same fields and check the same independent saved result with the
// old call pattern and with the new API. This is an exploratory comparison on a
// single build, not a model-run benchmark or a historical baseline.
async function wizard(host, cdp, counts, optimized) {
  await evaluate(cdp, 'document.getElementById("reset").click()');
  Object.assign(counts, empty);
  const start = performance.now();
  let view = await host.snapshot(optimized ? { interactiveOnly: true } : {});
  const target = (name, role) => ref(view, name, role);
  async function step(args, observe = 'full') {
    const result = await host.act(optimized ? { ...args, observe } : args);
    view = optimized ? result.observation : await host.snapshot();
  }
  for (const name of ['Channel A', 'Channel B']) {
    await step({ action: 'click', ref: target(name, 'checkbox') }, 'diff');
    if (optimized) assert.ok(view.text.split('\n').some(row => row.includes(name) && row.includes('[checked]')));
  }
  if (optimized) {
    assert.equal(counts.full, 1, 'reading both checkboxes should not require a second full tree');
    assert.equal(counts.partial, 2);
  }
  const pair = { ...counts };
  if (optimized) assert.match(view.text, /Channel A".*\[checked\]/);
  // A diff only promises nearby controls. If Schedule falls outside that
  // window, count an additional focused call instead of guessing its ref.
  if (optimized && !view.text.includes('button "Schedule"')) view = await host.snapshot({ interactiveOnly: true });
  await step({ action: 'click', ref: target('Schedule', 'button') });
  const date = '2027-01-18';
  await step({ action: 'type', ref: target('Start date', 'textbox'), text: date, ...(optimized && { pressEnter: true }) });
  if (!optimized) await step({ action: 'key', key: 'Enter' });
  const delivery = target('Delivery', 'combobox');
  if (optimized) {
    await step({ action: 'choose', ref: delivery, option: 'Express' });
  } else {
    await host.act({ action: 'click', ref: delivery });
    await step({ action: 'wait', for: 'Express' });
    await step({ action: 'click', ref: target('Express', 'option') });
  }
  await step({ action: 'select', ref: target('Region', 'combobox'), values: ['South'] });
  await step({ action: 'click', ref: target('Address', 'button') });
  const expected = { a: true, b: true, date, delivery: 'Express', region: 'South' };
  for (const form of ['sender', 'receiver']) {
    const fields = [];
    for (let i = 1; i <= 10; i++) {
      const text = 'Item ' + i;
      expected[form + i] = text;
      const field = { ref: target(form + ' ' + i, 'textbox'), text, clear: true };
      if (optimized) fields.push(field);
      else await step({ action: 'type', ...field });
    }
    if (optimized) await step({ action: 'fill', fields });
    await step({ action: 'click', ref: target(form === 'sender' ? 'Review' : 'Save locally', 'button') });
  }
  const elapsedMs = Math.round(performance.now() - start);
  const { events, saves } = await evaluate(cdp, 'formEvidence()');
  assert.deepEqual(saves, [expected]);
  assert.deepEqual(events.filter(event => event.startsWith('submit:')), []);
  assert.equal(events.filter(event => event === 'click:choice1').length, 1);
  const measured = { optimized, pair, ...counts, elapsedMs, verifiedSaves: saves.length };
  console.log(JSON.stringify(measured));
  return measured;
}

// Failures are checked against independent DOM events, outside the timed run.
async function guards(host, cdp, counts) {
  await evaluate(cdp, 'document.getElementById("reset").click()');
  const evidence = () => evaluate(cdp, 'formEvidence()');
  const scope = await host.snapshot({ interactiveOnly: true });
  assert.doesNotMatch(scope.text, /archived order 1"/);
  assert.match(scope.text, /Channel A".*\[checked=false\]/);
  assert.match(scope.text, /Mixed channel".*\[checked=mixed\]/);
  assert.match(scope.text, /Restricted channel".*\[disabled\]/);
  const within = ref(scope, 'Workspace', 'navigation');
  const first = await host.snapshot({ within, maxChars: 500 });
  assert.match(first.text, /archived order 1"/);
  assert.ok(first.cursor && first.text.includes(first.cursor));
  const reads = counts.full;
  const next = await host.snapshot({ cursor: first.cursor });
  assert.equal(next.continued, true);
  assert.equal(counts.full, reads);
  assert.doesNotMatch(next.text, /archived order 1"/);
  await assert.rejects(host.snapshot({ cursor: first.cursor }), { code: 'STALE_STATE' });

  const button = async label => ref(await host.snapshot({ interactiveOnly: true }), label, 'button');
  await evaluate(cdp, 'mountGuards()');
  for (const pressEnter of [false, true]) {
    const date = ref(await host.snapshot({ interactiveOnly: true }), 'Native date', 'Date');
    await assert.rejects(host.act({ action: 'type', ref: date, text: '2027-01-18', clear: true, pressEnter }),
      { code: 'INVALID_ACTION' });
    assert.equal(await evaluate(cdp, 'document.getElementById("nativeDate").value'), '2027-01-01');
  }
  // #86 / #89: the hit is inside the target's open shadow tree. Attribute
  // changes every 40ms must keep resetting the 150ms quiet window.
  const shadow = 'document.getElementById("shadowHost")';
  const settled = await host.act({ action: 'click', ref: await button('Shadow target'),
    waitFor: { quiet: 150, timeoutMs: 3000 } });
  assert.equal(settled.settled, true);
  assert.equal(await evaluate(cdp, shadow + '.dataset.count'), '10');
  await evaluate(cdp, shadow + '.shadowRoot.firstElementChild.setAttribute("role", "button")');
  await assert.rejects(host.act({ action: 'click', ref: await button('Shadow target') }), { code: 'OBSCURED' });
  assert.deepEqual((await evidence()).events.filter(e => e.endsWith(':shadowHost')), ['mousedown:shadowHost', 'click:shadowHost']);
  await evaluate(cdp, 'document.getElementById("guards").remove()');
  const schedule = await button('Schedule');
  await host.act({ action: 'click', ref: schedule, observe: 'full' });
  await assert.rejects(host.act({ action: 'click', ref: schedule }), { code: 'STALE_REF' });
  const toggle = await button('Toggle cover');
  await assert.rejects(host.act({
    action: 'click', ref: toggle, waitFor: { selector: '#never', timeoutMs: 1200 },
  }), { code: 'TIMEOUT' });
  assert.equal((await evidence()).events.filter(e => e === 'click:toggle').length, 1);
  await assert.rejects(host.act({ action: 'click', ref: await button('Covered target') }), { code: 'OBSCURED' });
  await host.act({ action: 'click', ref: await button('Toggle cover') });
  await evaluate(cdp, 'document.getElementById("covered").onmouseenter = () => { document.getElementById("cover").hidden = false }');
  await assert.rejects(host.act({ action: 'click', ref: await button('Covered target') }), { code: 'OBSCURED' });
  assert.deepEqual((await evidence()).events.filter(e => /:(cover|covered)$/.test(e)), []);
  await host.act({ action: 'click', ref: await button('Toggle cover') });
  const delivery = ref(await host.snapshot(), 'Delivery', 'combobox');
  const loaded = await host.act({
    action: 'click', ref: delivery, waitFor: { text: 'Express', timeoutMs: 3000 }, observe: 'full',
  });
  assert.match(loaded.observation.text, /option "Express"/);
  await assert.rejects(host.act({
    action: 'choose', ref: ref(loaded.observation, 'Delivery', 'combobox'), option: 'Standard',
  }), { code: 'AMBIGUOUS_OPTION' });
  assert.equal((await evidence()).delivery, '');
  const list = ref(await host.snapshot(), 'Delivery choices', 'listbox');
  const selected = await host.act({ action: 'choose', ref: list, option: 'Express' });
  assert.equal(selected.selected, 'Express');
  assert.equal((await evidence()).delivery, 'Express');
  // The portal takes 500ms to open. Its search must not consume waitFor's 400ms.
  const delayed = await host.act({
    action: 'choose', ref: ref(await host.snapshot(), 'Delivery', 'combobox'), option: 'Express',
    waitFor: { selector: '#delivery', timeoutMs: 400 },
  });
  assert.ok(delayed.settled);
  await host.act({ action: 'click', ref: await button('Address') });
  const page = await host.snapshot({ interactiveOnly: true });
  const fields = ['redraw', 'wrong', 'wrong'].map((text, i) => ({
    ref: ref(page, 'sender ' + (i + 1), 'textbox'), text,
  }));
  await assert.rejects(host.act({ action: 'fill', fields }), error => {
    assert.equal(error.code, 'STALE_REF');
    assert.deepEqual(error.fields.map(f => f.status), ['completed', 'failed', 'unattempted']);
    return true;
  });
  const result = await evidence();
  assert.equal(result.fields.sender1, 'redraw');
  assert.equal(result.fields.sender2, '');
  assert.equal(result.fields.sender3, '');
  assert.deepEqual(result.saves, []);
  console.log('FORM_GUARDS_OK');
}

const count = Number(process.argv.find(arg => arg.startsWith('--pairs='))?.slice(8) ?? 1);
assert.ok(Number.isSafeInteger(count) && count >= 1 && count <= 10);
await withPage(async cdp => {
  const counts = { ...empty };
  if (cursorOnly) return verifyCursor(cdp, counts);
  const host = await registerHost(cdp, counts);
  const controlOnly = process.argv.includes('--control');
  if (!controlOnly) await guards(host, cdp, counts);
  for (let i = 0; i < count; i++) {
    const order = i % 2 === 0 ? [false, true] : [true, false];
    const results = {};
    for (const optimized of controlOnly ? [false] : order) {
      results[optimized] = await wizard(host, cdp, counts, optimized);
    }
    if (!controlOnly) {
      const base = results.false;
      const candidate = results.true;
      assert.ok(candidate.snapshot <= base.snapshot / 2);
      assert.ok(candidate.chars <= base.chars / 2);
      assert.ok(candidate.act < base.act);
      assert.ok(candidate.full + candidate.partial < base.full);
    }
  }
});
