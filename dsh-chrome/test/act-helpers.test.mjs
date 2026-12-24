import assert from 'node:assert/strict';
import { actionInvalidatesRefs, keyDescriptor, normalizeModifiers, modifierMask } from '../lib/act.js';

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
for (const action of ['scroll', 'wait']) {
  assert.equal(actionInvalidatesRefs(action), false, action);
}

console.log('ACT_HELPERS_OK');
