import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { actionInvalidatesRefs, keyDescriptor, normalizeModifiers, modifierMask, runChromeAct } from '../lib/act.js';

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

for (const action of ['navigate', 'back', 'forward', 'reload', 'click', 'type', 'select', 'key']) {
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

console.log('ACT_HELPERS_OK');
