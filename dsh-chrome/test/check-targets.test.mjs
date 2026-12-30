import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { checkTargets, confirmedBatchRefs, validateTargets } from '../lib/check-targets.js';
import { ChromeBridgeError } from '../lib/errors.js';

const targets = [{ ref: 'e1', checked: true }, { ref: 'e2', checked: true }];
// A reordered AX read must name the exact same delivered nodes. A page
// string, a duplicate node or a later conflicting read cannot certify them.
{
  const prior = [1, 2].map(id=>({backendDOMNodeId:id, name:'Field '+id, role:'checkbox', checked:id===1}));
  const fresh = prior.map((n,i)=>({...n,ref:'e'+(i+4)}));
  const match = rows => confirmedBatchRefs(prior, new Map(rows.map(n=>[n.ref,n])));
  assert.deepEqual(match([...fresh].reverse()), ['e4','e5']);
  assert.equal(match(fresh.slice(1)), undefined);
  assert.equal(match([...fresh, {...fresh[0],ref:'e6'}]), undefined);
  for (const change of [{checked:false},{checked:undefined},{name:'Changed'},{role:'link'},{backendDOMNodeId:9}]) {
    assert.equal(match([{...fresh[0], ...change}, fresh[1]]), undefined);
  }
}

for (const invalid of [
  undefined, targets[0], [], [targets[0]], [...targets, targets[0]], [targets[0], targets[0]],
  ...[null, {}, { ref: 'e3' }, { ref: 'b', checked: true }, { ref: 'e3', checked: 1 },
    { ...targets[1], action: 'click' }].map(second => [targets[0], second]),
]) {
  assert.throws(() => validateTargets(invalid), { code: 'INVALID_ARGS', message: /No write sent.*ref/ });
}

// Exercise the actual CDP declarations against pinned objects. The click
// adapter mirrors clickElement's two checks and its bridge onSent boundary.
function page() {
  const document = {};
  const window = {};
  window.top = window;
  const section = { getAttribute: () => 'Channels' };
  class Form {}
  class Input {
    constructor(id) {
      Object.assign(this, { id, type: 'checkbox', form: null, checked: false, isConnected: true, section, labels: [] });
    }
    getRootNode() { return document; }
    getClientRects() { return [{}]; }
    checkVisibility() { return !this.hidden; }
    getAttribute(name) { return this[name] ?? null; }
    hasAttribute() { return false; }
    matches() { return !!this.readOnly; }
    closest(selector) {
      if (selector === 'section') return this.section;
      if (selector === 'label') return this.wrapper;
      if (selector.startsWith('fieldset')) return this.group;
      return this.ancestor && selector.split(',').includes(this.ancestor) ? this : null;
    }
  }
  const context = { window, document, HTMLInputElement: Input, HTMLFormElement: Form };
  const objects = new Map([['e1', new Input('a')], ['e2', new Input('b')]]);
  const resolved = [], presses = [], progress = [];
  const controller = new AbortController();
  const hooks = {};
  async function call(method, params, timeout, onSent) {
    assert.ok(0 < timeout && timeout <= 10_000);
    hooks.beforeCall?.(method);
    if (method === 'Input.dispatchMouseEvent') {
      assert.deepEqual(resolved, ['e1', 'e2']);
      onSent();
      const node = objects.get(params.objectId);
      node.checked = !node.checked;
      hooks.afterClick?.(node);
      return {};
    }
    assert.equal(method, 'Runtime.callFunctionOn');
    const fn = runInNewContext('(' + params.functionDeclaration + ')', context);
    const value = fn.apply(objects.get(params.objectId), params.arguments.map(arg => objects.get(arg.objectId)));
    if (!params.returnByValue && value) {
      objects.set('pair', value);
      return { result: { objectId: 'pair' } };
    }
    return { result: { value } };
  }
  const run = options => checkTargets({
    targets, call, signal: controller.signal,
    resolve(ref) { resolved.push(ref); return { objectId: ref }; },
    async click(objectId, verify, onPress, boundedCall) {
      await verify();
      hooks.hover?.(objects.get(objectId));
      await verify();
      await boundedCall('Input.dispatchMouseEvent', { objectId }, undefined, onPress);
    },
    onDispatch(index) { presses.push(index); },
    onProgress(batch) { progress.push(batch); hooks.progress?.(batch); },
    ...options,
  });
  return { a: objects.get('e1'), b: objects.get('e2'), objects, Form, hooks, run, presses, progress, controller };
}

const item = (status, dispatched = false) => ({ status, dispatched });
const untouched = item('unattempted');
const verified = item('verified', true);
const skipped = item('skipped');
async function stopped(p, code, expected, options) {
  await assert.rejects(p.run(options), error => {
    assert.equal(error.code, code);
    assert.deepEqual(error.batch, { items: expected });
    assert.equal(error.retryable, false);
    assert.doesNotMatch(error.message, /private/);
    if (expected.some(i => i.dispatched || i.status === 'unknown')) {
      assert.doesNotMatch(error.message, /No write sent/);
      assert.match(error.message, /Do not replay/);
    } else {
      assert.match(error.message, /No write sent.*chrome_snapshot/);
      assert.doesNotMatch(error.message, /Do not replay/);
    }
    return true;
  });
  assert.deepEqual(p.presses, expected.flatMap((result, i) => result.dispatched ? [i] : []));
}

{
  const p = page();
  assert.deepEqual(await p.run(), { batch: { items: [verified, verified] } });
  assert.deepEqual(p.presses, [0, 1]);
  assert.deepEqual(p.progress.map(x => x.items), [[verified, untouched], [verified, verified]]);
}
{
  const p = page();
  p.a.form = p.b.form = new p.Form();
  p.a.section = p.b.section = null;
  p.a.checked = p.b.checked = true;
  assert.deepEqual((await p.run()).batch.items, [skipped, skipped]);
  assert.deepEqual(p.presses, []);
}
{
  const p = page();
  p.a.checked = p.b.checked = true;
  assert.deepEqual((await p.run({ targets: [targets[0], { ref: 'e2', checked: false }] })).batch.items, [skipped, verified]);
  assert.deepEqual(p.presses, [1]);
  assert.equal(p.b.checked, false);
}

// Invalid second target must prevent the first press as well.
for (const mutate of [
  p => { p.objects.set('e2', p.a); },
  p => { p.a.section = p.b.section = null; },
  p => { p.b.section = { ...p.a.section }; },
  p => { p.b.form = new p.Form(); },
  p => { p.b.group = {}; },
  p => { p.b.wrapper = { control: p.a }; },
  ...[{ type: 'submit' }, { hidden: true }, { indeterminate: true }, { 'aria-checked': 'mixed' },
    { ancestor: ':disabled' }, { ancestor: 'button' }].map(attrs => p => Object.assign(p.b, attrs)),
]) {
  const p = page();
  mutate(p);
  await stopped(p, 'INVALID_ACTION', [untouched, untouched]);
}
{
  const p = page();
  p.hooks.hover = node => { node.checked = true; };
  await stopped(p, 'STALE_REF', [untouched, untouched]);
}
for (const update of [{ isConnected: false }, { labels: [{ textContent: 'private' }] }, { value: 'private' }]) {
  const p = page();
  p.hooks.afterClick = () => Object.assign(p.b, update);
  await stopped(p, 'STALE_REF', [verified, untouched]);
}
{
  const p = page();
  p.hooks.afterClick = () => { throw new ChromeBridgeError('DISCONNECTED', 'private'); };
  await stopped(p, 'DISCONNECTED', [item('unknown', true), untouched]);
}
{
  const p = page();
  p.hooks.afterClick = node => { node.checked = false; };
  await stopped(p, 'STALE_REF', [item('failed', true), untouched]);
}
{
  const p = page();
  p.hooks.progress = () => { if (p.b.checked) p.a.checked = false; };
  await stopped(p, 'STALE_REF', [item('failed', true), verified]);
}
{
  const p = page();
  p.hooks.beforeCall = method => {
    if (p.a.checked && method === 'Input.dispatchMouseEvent') throw new ChromeBridgeError('SITE_NOT_AUTHORIZED', 'private');
  };
  await stopped(p, 'SITE_NOT_AUTHORIZED', [verified, untouched]);
}
{
  const p = page();
  p.hooks.progress = () => p.controller.abort();
  await stopped(p, 'CANCELLED', [verified, untouched]);
}
await stopped(page(), 'TIMEOUT', [untouched, untouched], { deadline: Date.now() });
console.log('CHECK_TARGETS_OK');
