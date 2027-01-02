import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { actionInvalidatesRefs, keyDescriptor, normalizeModifiers, modifierMask, runChromeAct } from '../lib/act.js';
import { findOption } from '../lib/form-actions.js';

assert.deepEqual(normalizeModifiers(['Alt', 'ctrl', 'Meta', 'Shift']), ['Alt', 'Control', 'Meta', 'Shift']);
assert.equal(modifierMask(['Alt', 'Control', 'Meta', 'Shift']), 15);
assert.throws(() => normalizeModifiers(['Hyper']));

assert.equal(keyDescriptor('Enter', []).vk, 13);
assert.equal(keyDescriptor('Enter', []).text, '\r');
assert.equal(keyDescriptor('a', ['Shift']).key, 'A');
assert.equal(keyDescriptor('a', ['Shift']).text, 'A');
assert.equal(keyDescriptor('a', ['Meta']).text, undefined);
assert.equal(keyDescriptor('Tab', []).code, 'Tab');
assert.equal(keyDescriptor('a', ['Control']).modifiers, undefined);
assert.equal(keyDescriptor('a', ['Control']).mask, 2);
assert.throws(() => keyDescriptor('NotAKey', []));

for (const action of ['navigate', 'back', 'forward', 'reload', 'click', 'type', 'select', 'key', 'focus', 'setValue', 'selectText', 'paste']) {
  assert.equal(actionInvalidatesRefs(action), true, action);
}

// #38: wait.for must stop before reading page text when polling lands on an
// origin that is no longer authorized, while the authorized path still matches.
{
  const expressions = [];
  const fakeRequest = async (method, params) => {
    if (method === 'debugger.attach') return {};
    if (method === 'cdp') {
      expressions.push(params.method + ':' + (params.params?.expression ?? ''));
      if (params.params?.expression === 'location.href') return { result: { result: { value: 'https://b.test/' } } };
      if (String(params.params?.expression ?? '').includes('document.body')) return { result: { result: { value: 'secret text' } } };
      return { result: { result: { value: { url: 'https://b.test/', title: 'secret text' } } } };
    }
    return {};
  };
  const timeouts = { toolDefaultMs: 1000, attachMs: 1000, navigationMs: 1000 };
  await assert.rejects(
    runChromeAct({ request: fakeRequest, tabId: 1, action: 'wait', args: { for: 'secret' }, refs: new Map(), timeouts, isUrlAuthorized: () => false }),
    (error) => error?.code === 'SITE_NOT_AUTHORIZED',
  );
  assert.equal(expressions.some((line) => line.includes('document.body')), false, 'unauthorized wait must not read body text');
  assert.equal(expressions.some((line) => line.includes('document.title')), false, 'unauthorized wait must not read page title');

  let href = 'https://a.test/';
  const reads = [];
  const allowedRequest = async (method, params) => {
    if (method === 'debugger.attach') return {};
    if (method === 'cdp' && params.params?.expression === 'location.href') return { result: { result: { value: 'https://a.test/' } } };
    if (method === 'cdp') {
      const value = runInNewContext(params.params.expression, { location: { href }, document: {
        get title() { reads.push('title'); return 'hello secret'; },
        get body() { reads.push('body'); return { innerText: 'a "quoted" word' }; },
      } });
      return { result: { result: { value } } };
    }
    return {};
  };
  const matched = await runChromeAct({ request: allowedRequest, tabId: 1, action: 'wait', args: { for: 'secret' }, refs: new Map(), timeouts, isUrlAuthorized: () => true });
  const search = text => runChromeAct({ request: allowedRequest, tabId: 1, action: 'wait',
    args: { for: text, ms: 20 }, timeouts, isUrlAuthorized: () => true });
  assert.ok((await search('"quoted"')).matched);
  assert.deepEqual(reads, ['title', 'title', 'body']);
  href = 'https://b.test/';
  await assert.rejects(search('secret'), { code: 'TIMEOUT' });
  assert.deepEqual(reads, ['title', 'title', 'body']);
  assert.equal(matched.matched, true);
}
for (const action of ['scroll', 'wait']) {
  assert.equal(actionInvalidatesRefs(action), false, action);
}

for (const action of ['choose', 'fill']) assert.equal(actionInvalidatesRefs(action), true);
// #96: malformed fill arguments fail before attaching. No field text, labels
// or page exceptions belong in a recovery suggestion.
for (const fields of [undefined, [{ ref: 'e1', text: 'private-value' }]]) {
  await assert.rejects(runChromeAct({ action: 'fill', args: { ref: 'e1', text: 'private-value', fields } }), error => {
    assert.equal(error.code, 'INVALID_ARGS');
    assert.match(error.message, /No write sent.*type.*fields\[\]\.ref.*no top-level ref/);
    assert.doesNotMatch(error.message, /private-value/);
    return true;
  });
}
for (const args of [
  { action: 'choose', option: ' ' },
  { action: 'fill', fields: [] },
  { action: 'fill', fields: [{ ref: 'e1', text: '', pressEnter: true }] },
  { action: 'fill', fields: [{ ref: 'e1', text: '' }, { ref: 'e1', text: '' }] },
  { action: 'fill', fields: Array.from({ length: 11 }, (_, i) => ({ ref: 'e' + i, text: '' })) },
  { action: 'click', pressEnter: true },
  { action: 'wait', waitFor: { quiet: 10 } },
  { action: 'key', waitFor: { text: 'appeared', quiet: 20 } },
  { action: 'type', waitFor: { selector: '#ok', timeoutMs: -1 } },
  { action: 'setValue', ref: 'e1' },
  { action: 'selectText', ref: 'e1', text: '', prefix: 'secret' },
  { action: 'selectText', ref: 'e1', text: 'example', selectionType: 'everything' },
  { action: 'paste', ref: 'e1', text: 'replacement', clear: true },
  { action: 'focus', ref: 'e1', text: 'replacement' },
]) {
  await assert.rejects(runChromeAct({ action: args.action, args }), { code: 'INVALID_ARGS' });
}

// Execute the actual CDP functions against a small synthetic form. Track
// events independently from the action result and retain remote object identity.
function formPage() {
  const document = { body: { innerText: '' } };
  const window = {};
  window.top = window;
  const form = { isConnected: true };
  const frame = { loaderId: 'f1', url: 'https://a.test/' };
  const events = [];
  const objects = new Map();
  const groups = new Map();
  const released = [];
  const refs = new Map();
  class Input {
    constructor(name) {
      Object.assign(this, {
        name, form, localName: 'input', type: 'text', tagName: 'INPUT', isConnected: true,
        ownerDocument: document, attrs: {}, current: '',
      });
    }
    get value() { return this.current; }
    set value(value) { this.current = value; }
    getAttribute(key) { return this.attrs[key] ?? null; }
    matches(selector) { return this.localName === 'input' && selector.includes('input,'); }
    closest(selector) {
      if (selector === '[role=listbox]') return this.list;
      if (selector === 'button,input') return this.associatedControl ?? (this.localName === 'input' ? this : null);
      if (selector.includes('[role=combobox]') && this.attrs.role === 'combobox') return this;
      return null;
    }
    getClientRects() { return this.hidden ? [] : [this.getBoundingClientRect()]; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10 }; }
    checkVisibility() { return !this.hidden; }
    contains(other) { return this === other; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
    focus() { document.activeElement = this; }
    dispatchEvent(event) { events.push(this.name + '.' + event.type); this.handler?.(event.type); }
    scrollIntoView() { document.point = this; }
  }
  class Select extends Input {
    constructor() {
      super('color');
      this.localName = 'select';
      this.options = ['Red', 'Blue'].map((textContent, i) => ({ value: String(i), textContent, selected: !i }));
    }
    get selectedOptions() { return this.options.filter(option => option.selected); }
  }
  const inputs = [new Input('a'), new Input('b')];
  inputs.forEach((input, i) => {
    refs.set('e' + (i + 1), { backendDOMNodeId: i + 1 });
    objects.set(String(i + 1), input);
  });
  document.elementFromPoint = () => document.overlay || document.point;
  document.querySelector = () => null;
  document.createDocumentFragment = () => ({
    querySelector(selector) { if (selector === '[') throw new SyntaxError(); },
  });
  document.querySelectorAll = selector => selector === '#a' ? [inputs[0]] : [];
  const context = { document, window, innerHeight: 720, innerWidth: 1024, location: { href: frame.url }, Event, Element: Input, HTMLInputElement: Input, HTMLSelectElement: Select,
    getComputedStyle: () => ({ visibility: 'visible' }), setTimeout, clearTimeout,
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe() {
        document.observing = true;
        document.onObserve?.(this.callback);
      }
      disconnect() { document.observing = false; }
    },
  };
  const request = async (method, { method: command, params }, options = {}) => {
    if (options.signal?.aborted) throw Object.assign(Error('Cancelled'), { code: 'CANCELLED' });
    options.onSent?.();
    if (method === 'debugger.attach' || command === 'DOM.enable') return {};
    if (command === 'Page.getFrameTree') return { result: { frameTree: { frame: { ...frame } } } };
    if (command === 'DOM.resolveNode') return { result: { object: { objectId: String(params.backendNodeId) } } };
    if (command === 'DOM.getBoxModel') return { result: { model: { border: [0,0,10,0,10,10,0,10] } } };
    if (command === 'Runtime.releaseObjectGroup') {
      for (const [id, group] of groups) {
        if (group === params.objectGroup) {
          objects.delete(id);
          groups.delete(id);
        }
      }
      released.push(params.objectGroup);
      return {};
    }
    if (command === 'Runtime.evaluate') {
      const value = await runInNewContext(params.expression, context);
      return { result: { result: { value } } };
    }
    if (command === 'Runtime.callFunctionOn') {
      const fn = runInNewContext('(' + params.functionDeclaration + ')', context);
      const value = fn.apply(objects.get(params.objectId), params.arguments.map(a => a.objectId ? objects.get(a.objectId) : a.value));
      if (!params.returnByValue && value && typeof value === 'object') {
        const objectId = 'tmp' + objects.size;
        objects.set(objectId, value);
        groups.set(objectId, params.objectGroup);
        return { result: { result: { objectId } } };
      }
      return { result: { result: { value } } };
    }
    if (command === 'Input.insertText') {
      const field = document.activeElement;
      field.value = field.value.slice(0, field.selectionStart) + params.text + field.value.slice(field.selectionEnd);
      field.dispatchEvent(new Event('input'));
      document.onInsert?.();
      return {};
    }
    if (command === 'Input.dispatchMouseEvent' || command === 'Input.dispatchKeyEvent') {
      events.push(params.type);
      document.handle?.(params.type);
      return {};
    }
    throw Error('Unexpected command ' + command);
  };
  const act = (args, options) => runChromeAct({
    request, args, action: args.action, refs, tabId: 1,
    timeouts: { toolDefaultMs: 2000, attachMs: 2000, navigationMs: 2000 }, ...options,
  });
  return { act, events, document, inputs, objects, frame, Input, Select, released, request, context };
}

{
  const { act, inputs: [first, other], events, document } = formPage();
  first.value = 'aa aaa';
  const ref = 'e1';
  const select = { action: 'selectText', ref, text: 'aa' };
  await assert.rejects(act(select), { code: 'INVALID_ACTION' });
  assert.equal(document.activeElement, undefined);
  assert.equal((await act({ action: 'focus', ref })).focused, true);
  assert.equal((await act({ ...select, prefix: ' ' })).selectionLength, 2);
  assert.deepEqual([first.selectionStart, first.selectionEnd], [3,5]);
  other.focus();
  await assert.rejects(act({ action: 'paste', ref, text: 'private' }), { code: 'INVALID_ACTION' });
  assert.equal(first.value, 'aa aaa');
  assert.equal(other.value, '');
  const replace = { action: 'setValue', ref, text: 'private', waitFor: { selector: '#a' } };
  const result = await act(replace);
  assert.equal(result.verified, true);
  assert.doesNotMatch(JSON.stringify(result), /private|aa aaa/);
  first.handler = () => { first.value = 'restored'; };
  await assert.rejects(act(replace), { code: 'ACTION_FAILED' });
  assert.deepEqual(events, ['a.input','a.input']);
}

// #96: rejected writes should identify the narrowest supported recovery.
{
  const { act, inputs: [field], events, document } = formPage();
  field.form = null;
  field.value = 'old';
  let dispatched = 0;
  await assert.rejects(act({ action: 'fill', fields: [{ ref: 'e1', text: 'private-value' }] },
    { onDispatch: () => dispatched++ }), error => {
    assert.equal(error.code, 'INVALID_ACTION');
    assert.deepEqual(error.fields, [{ ref: 'e1', status: 'unattempted' }]);
    assert.match(error.message, /No write sent.*one shared form.*type.*chrome_snapshot/);
    assert.doesNotMatch(error.message, /private-value/);
    return true;
  });
  assert.equal(dispatched, 0);
  assert.equal(document.activeElement, undefined);
  assert.equal(field.value, 'old');
  assert.deepEqual(events, []);
  await act({ action: 'type', ref: 'e1', text: 'updated', clear: true, waitFor: { selector: '#a' } });
  assert.equal(field.value, 'updated');
  assert.deepEqual(events, ['a.input']); // One replacement, no transient empty value.
}
{
  const { act, inputs: [field], events } = formPage();
  field.readOnly = true;
  await assert.rejects(act({ action: 'fill', fields: [{ ref: 'e1', text: 'private-value' }] }), error => {
    assert.match(error.message, /No write sent.*editable plain text fields/);
    assert.doesNotMatch(error.message, /private-value|use type/);
    return true;
  });
  assert.deepEqual(events, []);
}
{
  const { act, objects, events, Select } = formPage();
  await assert.rejects(act({ action: 'select', ref: 'e1', values: ['private-value'] }), {
    code: 'ACTION_FAILED', message: /No write sent.*native select.*chrome_snapshot/,
  });
  await assert.rejects(act({ action: 'fill', fields: [{ ref: 'e99', text: 'private-value' }] }), error => {
    assert.equal(error.code, 'STALE_REF');
    assert.deepEqual(error.fields, [{ ref: 'e99', status: 'unattempted' }]);
    assert.match(error.message, /No write sent.*chrome_snapshot/);
    assert.doesNotMatch(error.message, /private-value|Do not replay/);
    return true;
  });
  const control = new Select();
  objects.set('1', control);
  await assert.rejects(act({ action: 'choose', ref: 'e1', option: 'Blue' }), {
    code: 'INVALID_ACTION', message: /No press sent.*chrome_snapshot.*select with values/,
  });
  await assert.rejects(act({ action: 'select', ref: 'e1', values: ['private-value'] }), error => {
    assert.equal(error.code, 'ACTION_FAILED');
    assert.match(error.message, /No write sent.*Option not found.*chrome_snapshot/);
    assert.doesNotMatch(error.message, /private-value/);
    return true;
  });
  assert.deepEqual(events, []);
  assert.equal(control.selectedOptions[0].textContent, 'Red');
  const selected = await act({ action: 'select', ref: 'e1', values: ['Blue'] });
  assert.equal(selected.selected[0], '1');
  assert.deepEqual(events, ['color.input', 'color.change']);
}
{
  const { act, request, events } = formPage();
  const pageError = (method, params, options) => params.method === 'Runtime.callFunctionOn'
    ? { result: { exceptionDetails: { exception: { description: 'private-page-exception' } } } }
    : request(method, params, options);
  await assert.rejects(act({ action: 'type', ref: 'e1', text: 'private-text', pressEnter: true },
    { request: pageError }), error => {
    assert.equal(error.code, 'ACTION_FAILED');
    assert.doesNotMatch(error.message, /private-/);
    return true;
  });
  assert.deepEqual(events, []);
}

// #85: native date/time widgets do not accept ordinary text insertion.
for (const type of ['date', 'time', 'datetime-local', 'month', 'week']) {
  for (const pressEnter of [true, false]) {
    const { act, inputs: [field], events, document } = formPage();
    Object.assign(field, { type, form: null, value: 'original' });
    await assert.rejects(act({ action: 'type', ref: 'e1', text: '2027-01-18', clear: true, pressEnter,
      waitFor: { selector: '#a' } }), { code: 'INVALID_ACTION' });
    assert.equal(field.value, 'original');
    assert.equal(document.activeElement, undefined);
    assert.deepEqual(events, []);
  }
}

// Wait for the scroll animation to settle before moving the pointer.
for (const moving of [false, true]) {
  const { act, events, request } = formPage();
  let samples = 0;
  const pending = act({ action: 'click', ref: 'e1', waitFor: { selector: '#a' } }, {
    request(method, payload, options) {
      if (payload.method === 'DOM.getBoxModel') {
        samples++;
        const x = moving || samples < 3 ? 10 * samples : 30;
        return { result: { model: { border: [x,0,x+10,0,x+10,10,x,10] } } };
      }
      if (payload.params?.type === 'mouseMoved') {
        assert.equal(samples, 4);
        assert.equal(payload.params.x, 35);
      }
      return request(method, payload, options);
    },
  });
  if (moving) {
    await assert.rejects(pending, { code: 'OBSCURED' });
    assert.deepEqual(events, []);
  } else {
    assert.ok((await pending).settled);
  }
}

// #86: leaving an open shadow root must return to the host, without
// overlooking another interactive control in between.
for (const independent of [false, true]) {
  const { act, inputs: [host], Input, events } = formPage();
  const hit = new Input('nested');
  if (!independent) hit.localName = 'span';
  host.shadowRoot = { host, elementFromPoint: () => hit };
  hit.getRootNode = () => host.shadowRoot;
  const pending = act({ action: 'click', ref: 'e1', waitFor: { selector: '#a' } });
  if (independent) {
    await assert.rejects(pending, { code: 'OBSCURED' });
    assert.deepEqual(events, []);
  } else {
    assert.ok((await pending).settled);
    assert.deepEqual(events, ['mouseMoved', 'mousePressed', 'mouseReleased']);
  }
}

// #91: a light-DOM span belongs to the host but renders inside a shadow
// button. Following parentElement first would reverse both outcomes.
for (const ref of ['e1', 'e2']) {
  const { act, document, inputs: [button, host], Input, events } = formPage();
  host.localName = 'div';
  host.shadowRoot = { host };
  button.localName = 'button';
  button.matches = selector => selector.includes('button,');
  button.getRootNode = () => host.shadowRoot;
  const slot = Object.assign(new Input('slot'), { localName: 'slot', parentElement: button });
  document.overlay = Object.assign(new Input('light'), {
    localName: 'span', parentElement: host, assignedSlot: slot,
  });
  const pending = act({ action: 'click', ref, waitFor: { selector: '#a' } });
  if (ref === 'e1') {
    assert.ok((await pending).settled);
    assert.deepEqual(events, ['mouseMoved', 'mousePressed', 'mouseReleased']);
  } else {
    await assert.rejects(pending, { code: 'OBSCURED' });
    assert.deepEqual(events, []);
  }
}

// #88: separate refusal by the last checkRef from a transport failure
// after sending the first field. No entered value belongs in error text.
for (const sent of [false, true]) {
  const { act, request, events } = formPage();
  let prepared = false;
  let dispatches = 0;
  const refusal = Object.assign(Error('denied'), { code: 'STALE_REF', hint: 'Read again', retryable: true });
  const fields = [{ ref: 'e1', text: 'sensitive' }, { ref: 'e2', text: 'skip' }];
  await assert.rejects(act({ action: 'fill', fields }, {
    checkRef() { if (prepared && !sent) throw refusal; },
    onDispatch() { dispatches++; },
    request(method, params, options) {
      const fn = params.params?.functionDeclaration;
      if (fn?.includes('prepareFields')) prepared = true;
      if (fn?.includes('fillOne')) {
        options.onSent?.();
        throw refusal;
      }
      return request(method, params, options);
    },
  }), error => {
    assert.equal(error.code, 'STALE_REF');
    assert.deepEqual(error.fields.map(f => f.status), [sent ? 'failed' : 'unattempted', 'unattempted']);
    assert.equal(error.hint, refusal.hint);
    assert.ok(error.retryable);
    assert.doesNotMatch(error.message, /sensitive/);
    return true;
  });
  assert.equal(dispatches, Number(sent));
  assert.deepEqual(events, []);
}

for (const when of ['before', 'hover', 'after-click']) {
  const { act, events, document, inputs } = formPage();
  if (when === 'before') document.overlay = inputs[1];
  document.handle = type => {
    if (type === (when === 'hover' ? 'mouseMoved' : 'mouseReleased')) document.overlay = inputs[1];
  };
  await assert.rejects(act({ action: 'click', ref: 'e1', clickCount: 2 }), { code: 'OBSCURED' });
  assert.deepEqual(events, when === 'before' ? [] : when === 'hover' ? ['mouseMoved'] : ['mouseMoved', 'mousePressed', 'mouseReleased']);
}

{
  const { act, events, document, inputs, Input } = formPage();
  document.overlay = Object.assign(new Input('child'), { localName: 'span', parentElement: inputs[0] });
  document.handle = type => {
    if (type === 'mouseReleased') setTimeout(() => { document.body.innerText = 'delayed options'; }, 500);
  };
  const result = await act({ action: 'click', ref: 'e1', waitFor: { text: 'delayed options', timeoutMs: 1800 } });
  assert.equal(result.settled, true);
  assert.equal(document.body.innerText, 'delayed options');
  assert.deepEqual(events, ['mouseMoved', 'mousePressed', 'mouseReleased']);
}

{
  const { act, document, frame, events } = formPage();
  const key = waitFor => ({ action: 'key', key: 'Tab', waitFor });
  await assert.rejects(act(key({ selector: '[' })), { code: 'INVALID_ARGS' });
  assert.deepEqual(events, []);
  assert.ok((await act(key({ selector: '#a' }))).settled);
  assert.ok((await act(key({ quiet: 20 }))).settled);
  assert.equal(document.observing, false);
  await assert.rejects(act(key({ text: 'missing', timeoutMs: 40 })), { code: 'TIMEOUT' });
  let probes = 0;
  await assert.rejects(act(key({ text: 'missing', timeoutMs: 40 }), {
    checkPage: () => ++probes === 1 ? frame : new Promise(() => {}),
  }), { code: 'TIMEOUT' });
  await assert.rejects(act(key({ text: 'missing' }), { signal: AbortSignal.timeout(25) }), { code: 'CANCELLED' });
  await assert.rejects(act(key({ text: 'missing' }), { isUrlAuthorized: () => false }), { code: 'SITE_NOT_AUTHORIZED' });
  document.handle = type => { if (type === 'keyUp') frame.loaderId = 'f2'; };
  await assert.rejects(act(key({ selector: '#a' })), { code: 'STALE_STATE' });
}

// #91: quiet starts over on each mutation. The first timer would expire
// shortly after the second mutation if the observer failed to reset it.
{
  const { act, document } = formPage();
  let lastChange;
  document.onObserve = notify => {
    for (const delay of [30, 60]) setTimeout(() => {
      document.body.innerText += '.';
      lastChange = performance.now();
      notify();
    }, delay);
  };
  const result = await act({ action: 'key', key: 'Tab', waitFor: { quiet: 90, timeoutMs: 1500 } });
  assert.ok(result.settled);
  assert.equal(document.body.innerText, '..');
  assert.ok(performance.now() - lastChange >= 85, 'waited for quiet after the last change');
  assert.equal(document.observing, false);
}

// A cancelled press needs its paired release if it reached the transport.
// A pre-dispatch cancellation must not invent an up event, and a release
// failure on a lost claim must not be retried on a new one.
for (const [args, down, up] of [
  [{ action: 'click', ref: 'e1', clickCount: 2 }, 'mousePressed', 'mouseReleased'],
  [{ action: 'key', key: 'Enter' }, 'keyDown', 'keyUp'],
]) {
  for (const phase of ['before', 'in-flight', 'acknowledged', 'lost']) {
    const { act, request } = formPage();
    const controller = new AbortController();
    const sent = [];
    let releases = 0, releasePoint;
    const press = async (method, payload, options) => {
      if (payload.params?.type !== down) return request(method, payload, options);
      if (phase !== 'before') {
        sent.push(down);
        options.onSent();
      }
      controller.abort();
      if (phase === 'acknowledged') return {};
      throw Object.assign(Error('Cancelled'), { code: 'CANCELLED' });
    };
    const releaseInput = async (_, payload, options) => {
      releases++;
      releasePoint = [payload.params.x, payload.params.y];
      assert.equal(options.signal, undefined);
      assert.ok(options.timeoutMs <= 1000);
      if (phase === 'lost') throw Object.assign(Error('Lost'), { code: 'CONNECTION_LOST' });
      sent.push(payload.params.type);
    };
    await assert.rejects(act(args, { request: press, releaseInput, signal: controller.signal }), { code: 'CANCELLED' });
    assert.equal(releases, phase === 'before' ? 0 : 1);
    if (releases && down === 'mousePressed') assert.deepEqual(releasePoint, [-1,-1]);
    assert.deepEqual(sent, phase === 'before' ? [] : phase === 'lost' ? [down] : [down, up]);
  }
}

for (const mode of ['ambiguous', 'normal', 'collapsed', 'recycled', 'submit']) {
  const { act, events, document, inputs: [box, option], objects } = formPage();
  box.attrs = { role: 'combobox', 'aria-controls': 'list', 'aria-expanded': 'true' };
  option.attrs = { role: 'option' };
  option.innerText = 'Exact option';
  option.localName = 'div';
  option.list = {
    getAttribute: () => 'listbox',
    querySelectorAll: () => mode === 'ambiguous' ? [option, option] : [option],
  };
  document.getElementById = id => id === 'list' ? option.list : null;
  if (mode === 'submit') option.associatedControl = { form: {}, type: 'submit' };
  document.handle = type => {
    if (type !== 'mouseReleased') return;
    if (mode === 'normal') box.value = option.innerText;
    if (mode === 'collapsed' || mode === 'recycled') {
      option.attrs['aria-selected'] = 'true';
      option.hidden = true;
      if (mode === 'recycled') option.innerText = 'Another option';
    }
  };
  const choice = act({ action: 'choose', ref: 'e1', option: 'Exact option' });
  if (mode === 'ambiguous' || mode === 'submit') {
    await assert.rejects(choice, { code: mode === 'ambiguous' ? 'AMBIGUOUS_OPTION' : 'INVALID_ACTION' });
    assert.deepEqual(events, []);
  } else if (mode === 'recycled') {
    await assert.rejects(choice, { code: 'STALE_REF' });
    assert.deepEqual(events, ['mouseMoved', 'mousePressed', 'mouseReleased']);
  } else {
    assert.equal((await choice).selected, option.innerText);
    if (mode === 'normal') assert.equal(box.value, option.innerText);
  }
  assert.equal(objects.size, 2);
}

// Search text alone cannot distinguish a suggestion from a committed choice.
// Exercise the in-page verifier directly to avoid a separate timeout per case.
for (const mode of ['search', 'autocomplete', 'nested', 'replacement-search', 'selected']) {
  const { document, inputs: [box, option], Input, context } = formPage();
  box.attrs = { role: 'combobox', 'aria-controls': 'list', 'aria-expanded': 'true' };
  const wrapped = mode === 'nested' || mode === 'replacement-search';
  const editor = wrapped ? new Input('editor') : box;
  if (wrapped) {
    box.localName = 'div';
    box.querySelectorAll = () => [editor];
  } else if (mode === 'autocomplete') box.attrs['aria-autocomplete'] = 'list';
  else box.type = 'search';
  option.attrs = { role: 'option', 'aria-selected': 'false' };
  option.localName = 'div';
  option.innerText = 'Blue';
  option.list = {
    getAttribute: key => key === 'role' ? 'listbox' : null,
    querySelectorAll: () => [option],
  };
  document.getElementById = () => option.isConnected ? option.list : null;
  const inspect = runInNewContext('(' + findOption + ')', context).bind(box);
  const before = inspect('check', 'Blue', 'combobox', option);
  if (mode === 'replacement-search') {
    editor.isConnected = false;
    const replacement = new Input('next');
    replacement.type = 'search';
    replacement.value = 'Blue';
    box.querySelectorAll = () => [replacement];
  } else editor.value = 'Blue';
  box.attrs['aria-expanded'] = 'false';
  option.isConnected = mode === 'selected';
  if (option.isConnected) option.attrs['aria-selected'] = 'true';
  assert.equal(inspect('verify', 'Blue', 'combobox', option, before === 'match' ? false : before),
    mode === 'selected', mode);
}

// #85 / #91: the 5s search budget and post-action wait are independent.
for (const [mode, waitFor] of [
  ['delayed', { selector: '#a', timeoutMs: 100 }],
  ['delayed-timeout', { text: 'missing', timeoutMs: 100 }],
  ['async-result', { text: 'ready', timeoutMs: 60000 }],
  ['selected', { selector: '#a', timeoutMs: 60000 }],
  ['unconfirmed', { selector: '#a', timeoutMs: 100 }],
]) {
  const { act, events, document, inputs: [list, option], objects, request } = formPage();
  list.localName = 'div';
  list.attrs = { role: 'listbox', 'aria-owns': 'unrelated' };
  list.querySelectorAll = () => option.hidden ? [] : [option];
  option.localName = 'div';
  option.list = list;
  option.attrs = { role: 'option', 'aria-selected': String(mode === 'selected') };
  option.innerText = 'Local item';
  if (mode === 'delayed' || mode === 'delayed-timeout') {
    option.hidden = true;
    setTimeout(() => { option.hidden = false; }, 220);
  }
  document.getElementById = () => { throw Error('Must not follow aria-owns on a direct listbox'); };
  document.handle = type => {
    assert.equal(document.point, option, 'Only the option may be clicked');
    if (type !== 'mouseReleased') return;
    list.innerText = option.innerText;
    if (mode !== 'unconfirmed') option.attrs['aria-selected'] = 'true';
  };
  const budgets = [];
  const waits = [];
  const choice = act({ action: 'choose', ref: 'e1', option: 'Local item', waitFor }, {
    request(method, payload, options) {
      if (payload.params?.functionDeclaration?.includes('findOption')) budgets.push(options.timeoutMs);
      if (payload.method === 'Runtime.evaluate' && payload.params.awaitPromise) {
        assert.equal(option.attrs['aria-selected'], 'true');
        waits.push(options.timeoutMs);
        if (mode === 'async-result' && waits.length === 1) {
          setTimeout(() => { document.body.innerText = 'ready'; }, 20);
        }
      }
      return request(method, payload, options);
    },
  });
  if (mode === 'unconfirmed') {
    await assert.rejects(choice, { code: 'TIMEOUT', message: /Option pressed.*not confirmed/, retryable: false });
  } else if (mode === 'delayed-timeout') {
    await assert.rejects(choice, { code: 'TIMEOUT' });
  } else {
    const result = await choice;
    assert.equal(result.selected, option.innerText);
    assert.ok(result.settled);
  }
  if (mode === 'unconfirmed') assert.deepEqual(waits, []);
  else assert.ok(waits.length && waits.every(ms => ms > 0 && ms <= waitFor.timeoutMs));
  if (mode === 'async-result') assert.ok(waits.length >= 2 && waits[0] > 5000);
  assert.ok(budgets[0] > 100 && budgets.every(ms => ms <= 5000));
  assert.deepEqual(events, mode === 'selected' ? [] : ['mouseMoved', 'mousePressed', 'mouseReleased']);
  assert.equal(objects.size, 2);
}

for (const mode of ['normal', 'different-form', 'replaced']) {
  const { act, events, inputs: [a, b], objects } = formPage();
  if (mode === 'different-form') b.form = { isConnected: true };
  if (mode === 'replaced') a.handler = () => { b.isConnected = false; };
  b.value = 'B';
  const pending = act({ action: 'fill', fields: [{ ref: 'e1', text: 'A' }, { ref: 'e2', text: '2', clear: false }] });
  if (mode === 'normal') {
    assert.deepEqual((await pending).fields.map(item => item.status), ['completed', 'completed']);
    assert.equal(b.value, 'B2');
    assert.deepEqual(events, ['a.input', 'a.change', 'b.input', 'b.change']);
  } else {
    const expected = mode === 'replaced' ? ['completed', 'failed'] : ['unattempted', 'unattempted'];
    await assert.rejects(pending, error => {
      assert.deepEqual(error.fields.map(item => item.status), expected);
      if (mode === 'replaced') {
        assert.doesNotMatch(error.message, /No write sent|use type/);
        assert.match(error.message, /Do not replay/);
      } else assert.match(error.message, /No write sent.*one shared form/);
      return true;
    });
    if (mode === 'different-form') assert.deepEqual(events, []);
    assert.equal(b.value, 'B');
  }
  assert.equal(objects.size, 2);
}

{
  const { act, inputs: [a, b], objects, released, events } = formPage();
  const controller = new AbortController();
  a.handler = type => { if (type === 'change') controller.abort(); };
  const fields = [{ ref: 'e1', text: 'ok' }, { ref: 'e2', text: 'skip' }];
  await assert.rejects(act({ action: 'fill', fields }, { signal: controller.signal }), error => {
    assert.equal(error.code, 'CANCELLED');
    assert.deepEqual(error.fields.map(item => item.status), ['completed', 'unattempted']);
    return true;
  });
  assert.equal(objects.size, 2);
  assert.equal(released.length, 1);
  assert.equal(b.value, '');
  assert.deepEqual(events, ['a.input', 'a.change']);
}

{
  const { act, events } = formPage();
  await assert.rejects(act({ action: 'fill', fields: [{ ref: 'e1', text: 'sample' }],
    waitFor: { text: 'missing', timeoutMs: 40 } }), error => {
    assert.equal(error.code, 'TIMEOUT');
    assert.deepEqual(error.fields, [{ ref: 'e1', status: 'completed' }]);
    assert.doesNotMatch(error.message, /sample/);
    return true;
  });
  assert.deepEqual(events, ['a.input', 'a.change']);
}

for (const mode of ['normal', 'moves-focus', 'submit', 'combobox']) {
  const { act, events, document, inputs: [a, b] } = formPage();
  if (mode !== 'submit') a.form = null;
  if (mode === 'combobox') a.attrs.role = 'combobox';
  if (mode === 'moves-focus') document.onInsert = () => { document.activeElement = b; };
  const pending = act({ action: 'type', ref: 'e1', text: 'date', pressEnter: true, waitFor: { selector: '#a' } });
  if (mode === 'normal') {
    assert.equal((await pending).pressedEnter, true);
    assert.deepEqual(events, ['a.input', 'keyDown', 'keyUp']);
  } else {
    const changed = mode === 'moves-focus';
    await assert.rejects(pending, {
      code: 'INVALID_ACTION',
      message: changed ? /Text may have changed.*Enter was not sent.*Read back/ : /No write sent.*standalone.*omit pressEnter/,
    });
    assert.equal(a.value, changed ? 'date' : '');
    assert.deepEqual(events, changed ? ['a.input'] : []);
  }
}

console.log('ACT_HELPERS_OK');
