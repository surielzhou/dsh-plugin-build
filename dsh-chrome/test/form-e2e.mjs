// Opt-in smoke. Run "node test/form-e2e.mjs" or add "--pairs=3".
// Use "--cursor" alone for the two-page text fixture.
// "--oracle" tests the benchmark collector. "--batch" tests the checkbox prototype.
// "--plan" tests the plan runner. "--blind" tests reported interactions on isolated loopback pages.
// Only the transport and DSH service registrations are stubbed. The Host,
// AX tree, DOM, input dispatch and form event log all run for real. No existing
// profile, extension, DSH instance, browser socket or external site is needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock } from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';

const cursorOnly = process.argv.includes('--cursor');
const controlOnly = process.argv.includes('--control');
const oracleOnly = process.argv.includes('--oracle');
const batchOnly = process.argv.includes('--batch');
const planOnly = process.argv.includes('--plan');
const blindOnly = process.argv.includes('--blind');
const extras = {
  '--text-ops': ['text-ops', 'verifyTextOps'],
  '--visual-ops': ['visual-ops', 'verifyVisualOps'],
  '--interaction-sample': ['interaction-sample', 'verifyInteractionSample'],
  '--capabilities': ['capability-sample', 'verifyCapabilities'],
  '--dynamic': ['dynamic', 'verifyDynamic'],
};
const mode = process.argv.filter(arg => Object.hasOwn(extras, arg));
const local = oracleOnly || batchOnly || planOnly || blindOnly || mode.length > 0;
assert.ok([cursorOnly, controlOnly, oracleOnly, batchOnly, planOnly, blindOnly, ...mode].filter(Boolean).length <= 1, 'Select one smoke mode');
const fixture = cursorOnly ? 'cursor.html' : 'form-e2e.html';
const html = await readFile(new URL('./fixtures/' + fixture, import.meta.url), 'utf8');
const chrome = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Chrome's private child-process pipe carries NUL-delimited JSON. A fresh temp
// profile and a new blank target keep every request away from existing tabs.
async function withPage(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-form-'));
  const child = spawn(chrome, [
    '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-sync', '--disable-extensions', '--disable-component-update',
    '--host-resolver-rules=MAP * ~NOTFOUND' + (local ? ', EXCLUDE 127.0.0.1' : ''),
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
      if (error) request.reject(Object.assign(Error(error.message), {code:'CDP_COMMAND_FAILED'}));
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
    if (!local) {
      const { frameTree } = await cdp('Page.getFrameTree');
      await cdp('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    }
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

async function registerHost(cdp, counts, origin) {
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
  let guard, policy, drop, afterPress, seq = 0;
  const evalFixture = blindOnly && process.argv.every(arg=>!arg.startsWith('--case=') || arg==='--case=navigation');
  let approved = false;
  const approval = evalFixture && { async request({toolName,displayReason}) {
    if (approved || toolName !== 'chrome_eval' || !displayReason.en.includes('Local navigation fixture')
        || !displayReason.en.includes(origin)) return 'rejected';
    approved=true;
    return 'allowed-once';
  } };
  mock.method(BridgeServer.prototype, 'start', async function () {
    this.getCapabilities = () => ({eval:evalFixture});
    this.hasConnection = () => true;
    this.request = async (method, payload, options) => {
      if (method === 'tabs.list') {
        const url = origin ? (await cdp('Page.getFrameTree')).frameTree.frame.url : 'about:blank';
        return { tabs: [{ tabId: 1, url, title: cursorOnly ? 'Harbor field notes' : 'Local order wizard' }] };
      }
      if (method === 'debugger.attach') return {};
      assert.equal(method, 'cdp');
      assert.equal(payload.tabId, 1);
      if (payload.method === 'Accessibility.getFullAXTree') counts.full++;
      const partial = ['Accessibility.getPartialAXTree', 'Accessibility.queryAXTree'].includes(payload.method);
      if (partial) counts.partial++;
      const pending = cdp(payload.method, payload.params);
      options?.onSent?.();
      const result = await pending;
      if (afterPress && payload.params?.type==='mousePressed') {
        const interrupt = afterPress;
        afterPress = undefined;
        await interrupt();
      }
      if (drop && (payload.params?.type === drop || payload.method === drop)) {
        drop = undefined;
        throw Object.assign(Error('Lost response'), { code: 'TIMEOUT', retryable: true });
      }
      return { result };
    };
  });
  // Grant only the ephemeral loopback origin, in memory for this child.
  let state = { version: 1, siteGrants: origin ? { [origin]: { createdAt: 1, lastUsedAt: 1 } } : {},
    allowAllSites: false, blockedOrigins: [], audit: [] };
  const storage = { open: async () => ({
    global: { get: () => state, set: async value => { state = value; } }, close: async () => {},
  }) };
  const attachments = { async saveImage({data}) {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20), mediaType: 'image/png' };
  } };
  apply({
    get: key => key === 'attachments' ? attachments : key === 'storageDomain' ? storage ?? null : key==='approval' ? approval : null, effect: start => start(),
    on: (event, fn) => { if (event === 'tools/pre-execute') policy = fn; },
    tools: { register: tool => tools.set(tool.name, tool), guard: fn => { guard = fn; } },
    systemPrompt: { section() {} }, agents: { list: () => [] },
  }, {});
  async function call(name, args, signal = AbortSignal.timeout(30000)) {
    const tool = tools.get(name);
    const exec = { name, agent, arguments: args, callId: String(++seq), signal };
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
    dropReply(type) { drop = type; },
    onPress(interrupt) { afterPress = interrupt; },
    async reclaim() {
      await call('chrome_tabs',{action:'release',tabId:1});
      await call('chrome_tabs',{action:'claim',tabId:1});
    },
    lastAudit: () => state.audit.at(-1),
    navigateFixture() {
      assert.ok(evalFixture && origin?.startsWith('http://127.0.0.1:'));
      return call('chrome_eval',{
        summary:'Local navigation fixture', awaitPromise:true,
        expression:"new Promise(() => {sessionStorage.setItem('evalCount',Number(sessionStorage.getItem('evalCount'))+1); location.href='/wizard.html?to=eval'})",
      });
    },
    screenshot(args = {}) { counts.screenshot = (counts.screenshot || 0) + 1; return call('chrome_screenshot', args); },
    snapshot(args = {}) { counts.snapshot++; return call('chrome_snapshot', args); },
    act(args, signal) { counts.act++; return call('chrome_act', args, signal); },
  };
}

const dateLabel = 'Start date (press Enter to confirm)';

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
async function wizard(host, cdp, counts, optimized, batch = false) {
  if (!local) await evaluate(cdp, 'document.getElementById("reset").click()');
  Object.assign(counts, empty);
  const start = performance.now();
  let view = await host.snapshot(optimized ? { interactiveOnly: true } : {});
  const target = (name, role) => ref(view, name, role);
  async function step(args, observe = 'full') {
    const result = await host.act(optimized ? { ...args, observe } : args);
    view = optimized ? result.observation : await host.snapshot();
  }
  if (batch) {
    const targets = ['Channel A', 'Channel B'].map(name => ({ref: target(name, 'checkbox'), checked: true}));
    await step({ action: 'batch', targets }, 'diff');
    for (const name of ['Channel A', 'Channel B']) {
      assert.ok(view.text.split('\n').some(row => row.includes(name) && row.includes('[checked]')));
    }
  } else for (const name of ['Channel A', 'Channel B']) {
    await step({ action: 'click', ref: target(name, 'checkbox') }, 'diff');
    if (optimized) assert.ok(view.text.split('\n').some(row => row.includes(name) && row.includes('[checked]')));
  }
  if (optimized) {
    assert.equal(counts.full, 1, 'reading both checkboxes should not require a second full tree');
    assert.equal(counts.partial, batch ? 1 : 2);
  }
  const pair = { ...counts };
  if (optimized) assert.match(view.text, /Channel A".*\[checked\]/);
  // A diff only promises nearby controls. If Schedule falls outside that
  // window, count an additional focused call instead of guessing its ref.
  if (optimized && !view.text.includes('button "Schedule"')) view = await host.snapshot({ interactiveOnly: true });
  await step({ action: 'click', ref: target('Schedule', 'button') });
  const date = '2027-01-18';
  await step({ action: 'type', ref: target(dateLabel, 'textbox'), text: date, ...(optimized && { pressEnter: true }) });
  if (!optimized) await step({ action: 'key', key: 'Enter' });
  const delivery = target('Delivery', 'combobox');
  assert.match(view.text, /combobox "Delivery".*\[editable\] \[popup=listbox\]/);
  assert.match(view.text, /combobox "Region".*\[popup=menu\]/);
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
  const measured = { optimized, ...(batchOnly && {batch}), pair, ...counts, elapsedMs, verifiedSaves: saves.length };
  console.log(JSON.stringify(measured));
  return measured;
}

// Keep the scored wizard unchanged. Vary just the receiver and selection evidence.
function mountPicker(mode) {
  const box = document.createElement('div');
  box.setAttribute('role', 'combobox');
  box.setAttribute('aria-controls', 'portal');
  box.setAttribute('aria-expanded', 'false');
  box.setAttribute('aria-label', 'Colors');
  box.style.cssText = 'width:220px;min-height:36px;display:grid;position:relative';
  box.innerHTML = {
    wrapped: '<input>', search: '<input value="Blue">', tags: '<span>Red</span>',
    multiple: '<input><input style="position:absolute;right:0;width:20px">',
    clear: '<button type="button">Clear</button>', link: '<a href="#other">Elsewhere</a>',
  }[mode];
  window.pickerEvents = [];
  box.onmousedown = e => pickerEvents.push(e.target.localName);
  box.onclick = () => {
    box.setAttribute('aria-expanded', 'true');
    const portal = document.createElement('div');
    portal.id = 'portal';
    portal.style.cssText = 'position:fixed;top:1rem;right:2rem';
    portal.setAttribute('role', 'listbox');
    if (mode === 'tags') portal.setAttribute('aria-multiselectable', 'true');
    portal.innerHTML = '<div role="option">Blue</div>';
    portal.onmousedown = () => pickerEvents.push('option');
    portal.onclick = () => {
      if (mode === 'wrapped') box.innerHTML = '<input value="Blue">';
      if (mode === 'tags') box.insertAdjacentHTML('beforeend', '<span>Blue</span>');
      box.setAttribute('aria-expanded', 'false');
      portal.remove();
    };
    document.body.append(portal);
  };
  document.getElementById('guards').prepend(box);
}

async function pickerGuards(host, cdp) {
  for (const mode of ['wrapped', 'tags', 'multiple', 'clear', 'link', 'search']) {
    await evaluate(cdp, `(${mountPicker})("${mode}")`);
    const target = ref(await host.snapshot({ interactiveOnly: true }), 'Colors', 'combobox');
    const result = host.act({ action: 'choose', ref: target, option: 'Blue' });
    if (mode === 'wrapped' || mode === 'tags') {
      assert.equal((await result).selected, 'Blue');
      assert.equal(await evaluate(cdp, mode === 'tags'
        ? 'document.querySelector("#guards > div").innerText.replace(/\\s/g,"")'
        : 'document.querySelector("#guards input").value'), mode === 'tags' ? 'RedBlue' : 'Blue');
    } else await assert.rejects(result, { code: mode === 'search' ? 'TIMEOUT' : 'OBSCURED' });
    assert.deepEqual(await evaluate(cdp, 'pickerEvents'), mode === 'tags' ? ['span', 'option']
      : mode === 'wrapped' || mode === 'search' ? ['input', 'option'] : [], mode);
    await evaluate(cdp, 'document.getElementById("guards").firstChild.remove()');
  }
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
  await pickerGuards(host, cdp);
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
  for (const onHover of [false, true]) {
    if (onHover) await evaluate(cdp, 'document.getElementById("covered").onmouseenter = () => { document.getElementById("cover").hidden = false }');
    const view = await host.snapshot({ interactiveOnly: true });
    await assert.rejects(host.act({ action: 'click', ref: ref(view, 'Covered target', 'button') }), { code: 'OBSCURED' });
    assert.deepEqual((await evidence()).events.filter(e => /:(cover|covered)$/.test(e)), []);
    await host.act({ action: 'click', ref: ref(view, 'Toggle cover', 'button') });
  }
  const beforeRefusal = (await evidence()).events.slice();
  const formView = await host.snapshot();
  await assert.rejects(host.act({
    action: 'fill', fields: [{ ref: ref(formView, dateLabel, 'textbox'), text: 'wrong' }],
  }), {code: 'INVALID_ACTION', message: /No write sent.*one shared form/});
  await assert.rejects(host.act({
    action: 'choose', ref: ref(formView, 'Region', 'combobox'), option: 'South',
  }), {code: 'INVALID_ACTION', message: /Native dropdown/});
  assert.deepEqual((await evidence()).events, beforeRefusal);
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
  // A typed value is not a confirmed date. Editing after confirmation must
  // revoke the prior confirmation and block both navigation and local save.
  const dateInput = async (text, pressEnter) => host.act({ action: 'type', text, clear:true, pressEnter,
    ref: ref(await host.snapshot({ interactiveOnly:true }), dateLabel, 'textbox') });
  const blocked = async () => {
    assert.equal((await evidence()).confirmed, '');
    assert.equal(await evaluate(cdp, 'document.getElementById("address").disabled'), true);
    await evaluate(cdp, 'document.getElementById("address").click(); document.getElementById("save").click()');
    assert.equal((await evidence()).step, 2);
    assert.deepEqual((await evidence()).saves, []);
  };
  await dateInput('2027-01-17', false);
  await blocked();
  await host.act({ action: 'key', key: 'Enter' });
  assert.equal((await evidence()).confirmed, '2027-01-17');
  await dateInput('2027-01-18', false);
  await blocked();
  await dateInput('2027-01-18', true);
  assert.equal((await evidence()).confirmed, '2027-01-18');
  await host.act({ action: 'click', ref: await button('Address') });
  const page = await host.snapshot({ interactiveOnly: true });
  await assert.rejects(host.act({
    action: 'type', ref: ref(page, 'sender 1', 'textbox'), text: 'wrong', pressEnter: true,
  }), {code: 'INVALID_ACTION', message: /No write sent.*standalone/});
  assert.equal((await evidence()).fields.sender1, '');
  const fresh = await host.snapshot({interactiveOnly:true});
  const fields = ['redraw', 'wrong', 'wrong'].map((text, i) => ({
    ref: ref(fresh, 'sender ' + (i + 1), 'textbox'), text,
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

async function verifyLocal(cdp, counts) {
  let oracle;
  const sample = mode[0] === '--interaction-sample' ? await import('./interaction-sample.mjs') : null;
  const timer = sample?.interactionTimer(cdp);
  const server = createServer((req, res) => {
    if (sample?.interactionAsset(req, res)) return;
    if (oracle?.handler(req, res)) return;
    if ((batchOnly || planOnly || blindOnly || mode.length) && req.url.split('?')[0] === '/wizard.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    } else res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function open(path) {
    const url = origin + path;
    const navigation = await cdp('Page.navigate', { url });
    assert.equal(navigation.errorText, undefined);
    const expression = 'typeof window.formEvidence === "function" && location.href === ' + JSON.stringify(url);
    for (let i = 0; i < 100; i++) {
      if ((await cdp('Runtime.evaluate', { expression })).result?.value) return;
      await pause(25);
    }
    assert.fail('Local wizard did not load');
  }
  try {
    const host = await registerHost(timer?.cdp ?? cdp, counts, origin);
    if (mode.length) {
      counts.screenshot = 0;
      await open('/wizard.html');
      const [file, method] = extras[mode[0]];
      const test = await import('./' + file + '.mjs');
      await test[method]({ host, cdp, counts, evaluate, ref, open, timer });
      return;
    }
    if (blindOnly) {
      const selection = process.argv.find(arg => arg.startsWith('--case='))?.slice(7);
      const cases = ['choices','navigation','editor','spa'];
      if (selection !== undefined) assert.ok([...cases,'sample'].includes(selection), 'Unknown blind case');
      for (const name of selection ? [selection] : cases) {
        await open('/wizard.html');
        const test = await import('./blind-' + name + '.mjs');
        await test['verify' + name[0].toUpperCase() + name.slice(1)]({ host, cdp, counts, evaluate, ref, open });
      }
      return;
    }
    if (planOnly) {
      await open('/wizard.html');
      const { verifyPlan } = await import('./plan-e2e.mjs');
      await verifyPlan({ host, cdp, counts, evaluate, ref, open });
      return;
    }
    if (batchOnly) {
      await open('/wizard.html');
      await verifyBatch(host, cdp, counts);
      // Compare only the additional effect of grouping two checkboxes.
      const { createFormOracle } = await import('../evals/runner/form-oracle.mjs');
      for (let i = 0; i < count; i++) {
        const results = {};
        for (const batch of (i % 2 ? [true,false] : [false,true])) {
          oracle = createFormOracle('wizard');
          await open(oracle.path);
          results[batch] = await wizard(host, cdp, counts, true, batch);
          const verdict = await oracle.settle();
          assert.ok(verdict.ok, JSON.stringify(verdict));
        }
        assert.equal(results.true.act + 1, results.false.act);
        assert.equal(results.true.snapshot, results.false.snapshot);
      }
    } else {
      const { createFormOracle } = await import('../evals/runner/form-oracle.mjs');
      for (const test of ['channels', 'overlay', 'keyboard', 'async', 'fields', 'wizard', 'bad-save', 'repeat-save',
        'mixed-plan', 'mixed', 'interaction-plan', 'interaction-paste-plan', 'interaction', 'interaction-clear', 'dynamic', 'dynamic-plan','edit','linked','linked-plan','ambiguous-plan']) {
        const scenario = test.endsWith('-save') ? 'wizard' : test.replace(/-(paste-plan|plan|clear)$/, '');
        oracle = createFormOracle(scenario);
        await open(oracle.path);
        await exerciseOracle(host, cdp, counts, test.endsWith('-save') ? scenario : test);
        if (test === 'bad-save') {
          await evaluate(cdp, 'formEvidence().saves[0].sender2 = "inconsistent"');
          assert.equal(await evaluate(cdp, 'document.getElementById("result").value'), 'Saved locally. Save count 1');
        }
        if (test === 'repeat-save') {
          const page = await host.snapshot({ interactiveOnly: true });
          await host.act({ action: 'click', ref: ref(page, 'Save locally', 'button') });
        }
        const verdict = await oracle.settle();
        const expectedError = { 'bad-save': 'wrong_save', 'repeat-save': 'save_count', 'interaction-clear':'wrong_input' }[test];
        assert.equal(verdict.ok, !expectedError, JSON.stringify(verdict));
        if (expectedError) assert.ok(verdict.errors.includes(expectedError));
        console.log(test, JSON.stringify(verdict));
      }
      console.log('FORM_ORACLE_CHROME_OK');
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

async function exerciseOracle(host, cdp, counts, scenario) {
  const find = async (label, role) => ref(await host.snapshot({ interactiveOnly: true }), label, role);
  const click = async (label, role) => host.act({ action: 'click', ref: await find(label, role) });
  if (scenario === 'wizard') return wizard(host, cdp, counts, true);
  if (scenario === 'channels') {
    await click('Channel A', 'checkbox');
    await click('Channel B', 'checkbox');
  } else if (scenario === 'overlay') {
    await assert.rejects(click('Covered target', 'button'), { code: 'OBSCURED' });
  } else if (scenario === 'keyboard') {
    const confirmed = await host.act({ action: 'type', ref: await find(dateLabel, 'textbox'), text: '2027-01-18',
      clear: true, pressEnter: true, observe:'diff' });
    assert.match(confirmed.observation.text,/status "Confirmed date"\s+\[e\d+\] StaticText "2027-01-18"/);
  } else if (scenario === 'async') {
    await host.act({ action: 'choose', ref: await find('Delivery', 'combobox'), option: 'Express' });
  } else if (scenario === 'fields') {
    const view = await host.snapshot({ interactiveOnly: true });
    const fields = Array.from({ length: 10 }, (_, i) => ({
      ref: ref(view, 'sender ' + (i + 1), 'textbox'), text: 'Item ' + (i + 1), clear: true,
    }));
    await host.act({ action: 'fill', fields });
  } else if (/^(interaction|dynamic|edit|linked|ambiguous)/.test(scenario)) {
    const view = await host.snapshot({ interactiveOnly: true });
    const note = ref(view, 'Note', 'textbox');
    if (scenario === 'linked-plan') assert.match(view.text,/"openedBy":1/);
    if (scenario === 'dynamic-plan') assert.doesNotMatch(view.text,/openedBy/);
    const edit = {action:'replaceText',ref:note,oldText:'blue',newText:'violet',prefix:'test '};
    const editing = scenario.startsWith('interaction');
    if (scenario==='edit') return host.act(edit);
    if (scenario.endsWith('-plan')) {
      const edits = scenario === 'interaction-paste-plan' ? [
        {action:'selectText',ref:note,text:'blue',prefix:'test '},
        {action:'paste',ref:note,text:'violet'},
      ] : editing ? [edit] : [];
      const openedBy = scenario.startsWith('dynamic') ? {} : {openedBy:edits.length+1};
      const plan = host.act({ action: 'batch', steps: [
        ...edits,
        {action:'click', ref:ref(view, 'Options', 'button')},
        {action:'click', locator:{role:'button', name:'Preview', ...openedBy}, ...(editing && {requires:[edits.length]})},
      ] });
      if (scenario==='ambiguous-plan') return assert.rejects(plan,e=>e.batch?.items[1].dispatched===false);
      const result = await plan;
      assert.equal(result.finalVerified,true);
      assert.match(result.observation.text,editing ? /status\s+\[e\d+\] StaticText "blue test violet"/
        : /status\s+\[e\d+\] StaticText "blue test blue"/);
      assert.deepEqual(result.batch.items.map(item => item.status), [...edits.map(()=>'verified'),'completed','completed']);
    } else {
      if (scenario === 'interaction-clear') {
        await assert.rejects(host.act({action:'setValue',ref:note,text:''}), {code:'ACTION_FAILED'});
        assert.equal(await evaluate(cdp, 'document.getElementById("note").value'), 'blue test blue');
      }
      if (editing) await host.act({...edit,ref:await find('Note','textbox')});
      await host.act({action:'click',ref:await find('Options','button'),waitFor:{text:'Preview'}});
      await click('Preview', 'button');
    }
  } else if (scenario === 'mixed-plan') {
    const view = await host.snapshot({ interactiveOnly: true });
    const answer = await host.act({ action: 'batch', steps: [
      { action: 'check', ref: ref(view, 'Channel A', 'checkbox'), checked: true },
      { action: 'type', ref: ref(view, 'Name', 'textbox'), text: 'Item 1', clear: true },
      { action: 'select', ref: ref(view, 'Region', 'combobox'), values: ['South'] },
    ] });
    assert.deepEqual(answer.batch.items.map(item => item.status), ['verified','verified','verified']);
  } else if (scenario === 'mixed') {
    await click('Channel A', 'checkbox');
    await host.act({ action: 'type', ref: await find('Name', 'textbox'), text: 'Item 1', clear: true });
    await host.act({ action: 'select', ref: await find('Region', 'combobox'), values: ['South'] });
    // Exercise pagehide delivery without an active page at settle time.
    await cdp('Page.navigate', { url: 'about:blank' });
    await pause(250);
  } else assert.fail('Unknown scenario');
}

async function verifyBatch(host, cdp, counts) {
  const get = () => host.snapshot({ interactiveOnly: true });
  const targets = (view, other = 'Channel B') => ['Channel A', other]
    .map(name => ({ ref: ref(view, name, 'checkbox'), checked: true }));
  const run = targets => host.act({ action: 'batch', targets, observe: 'diff' });
  const progress = result => result.batch.items.map(({ status, dispatched }) => [status, dispatched]);
  const reset = () => evaluate(cdp, 'document.getElementById("reset").click()');
  async function checkPage(checked, pressed) {
    const state = await evaluate(cdp, 'formEvidence()');
    assert.deepEqual(state.checked, checked);
    assert.deepEqual(state.events.filter(e => e.startsWith('mousedown:')), pressed.map(id => 'mousedown:' + id));
    assert.deepEqual(state.saves, []);
  }
  const start = await get();
  const pair = targets(start);
  assert.ok(start.text.includes('Same AX group: ' + pair.map(t => t.ref).join(', ')));
  const result = await run(pair);
  assert.deepEqual(progress(result), [['verified', true], ['verified', true]]);
  assert.equal(counts.snapshot, 1);
  assert.equal(counts.act, 1);
  assert.equal(counts.embedded, 1);
  assert.ok(result.observation.snapshotId && result.observation.snapshotId !== start.snapshotId);
  assert.deepEqual(result.batchRefs, targets(result.observation).map(t => t.ref));
  for (const name of ['Channel A', 'Channel B']) {
    assert.ok(result.observation.text.split('\n').some(line => line.includes(name) && line.includes('[checked]')));
    assert.ok(!pair.some(t => t.ref === ref(result.observation, name, 'checkbox')));
  }
  await assert.rejects(host.act({ action: 'click', ref: pair[0].ref }), { code: 'STALE_REF' });
  await checkPage([true, true], ['a', 'b']);

  await reset();
  await evaluate(cdp, 'document.getElementById("a").checked = true');
  const skipped = await run(targets(await get()));
  assert.deepEqual(progress(skipped), [['skipped', false], ['verified', true]]);
  await checkPage([true, true], ['b']);

  for (const other of ['Mixed channel', 'Restricted channel']) {
    await reset();
    await assert.rejects(run(targets(await get(), other)), error => {
      assert.equal(error.code, 'INVALID_ACTION');
      assert.deepEqual(progress(error), [['unattempted', false], ['unattempted', false]]);
      return true;
    });
    await checkPage([false, false], []);
  }
  await reset();
  await evaluate(cdp, 'document.getElementById("a").addEventListener("change", () => {' +
    'const b = document.getElementById("b"); b.replaceWith(b.cloneNode()); }, { once: true })');
  await assert.rejects(run(targets(await get())), error => {
    assert.equal(error.code, 'STALE_REF');
    assert.deepEqual(progress(error), [['verified', true], ['unattempted', false]]);
    return true;
  });
  await checkPage([true, false], ['a']);
  console.log('FORM_BATCH_OK');
}

const count = Number(process.argv.find(arg => arg.startsWith('--pairs='))?.slice(8) ?? 1);
assert.ok(Number.isSafeInteger(count) && count >= 1 && count <= 10);
await withPage(async cdp => {
  const counts = { ...empty };
  if (cursorOnly) return verifyCursor(cdp, counts);
  if (local) return verifyLocal(cdp, counts);
  const host = await registerHost(cdp, counts);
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
