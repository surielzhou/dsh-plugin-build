import assert from 'node:assert/strict';
import { planSchema, validatePlan } from '../lib/action-plan.js';

const click = { action: 'click', ref: 'e1' };
const key = { action: 'key', ref: 'e2', key: 'ArrowDown' };
const fields = [{ ref: 'e4', text: 'one' }, { ref: 'e5', text: 'two', clear: false }];
const plan = [
  { ...click, button: 'left', clickCount: 1, modifiers: ['Shift'] },
  { action: 'type', ref: 'e2', text: 'new', clear: true, pressEnter: false, waitFor: { text: 'ready' } },
  key, { action: 'choose', ref: 'e2', option: 'next' },
  { action: 'select', ref: 'e3', values: ['red', 'blue'] },
  { action: 'fill', fields, waitFor: { quiet: 90, timeoutMs: 100 } },
  { action: 'check', ref: 'e6', checked: false },
  { action: 'scroll', ref: 'e7', deltaY: 10 }, { action: 'scroll', deltaX: -1 },
  { action: 'wait', for: 'ready', ms: 500 }, click, { action: 'navigate', url: 'https://example.test/' },
];
assert.deepEqual(validatePlan(plan), ['e1','e2','e2','e2','e3','e4','e5','e6','e7','e1']);
for (const action of ['back', 'forward', 'reload']) assert.deepEqual(validatePlan([{ action }]), []);

const invalid = value => assert.throws(() => validatePlan(value), error =>
  error.code === 'INVALID_ARGS' && !error.message.includes('PRIVATE'));
for (const steps of [null, {}, [], Array(1), [...plan, click]]) invalid(steps);
for (const action of ['navigate', 'back', 'forward', 'reload']) {
  invalid([action === 'navigate' ? plan.at(-1) : { action }, click]);
}
for (const step of [
  null, [], {}, { action: 'constructor' }, { action: 'batch', steps: [click] },
  Object.assign(Object.create({ ref: 'e1' }), { action: 'click' }),
  { ...click, modifiers: ['constructor'] }, { ...key, modifiers: ['__proto__'] },
  { ...click, tabId: 1 }, { ...click, observe: 'diff' }, { ...click, ref: 'next' },
  { ...click, button: 'other' }, { ...click, clickCount: 4 }, { ...click, modifiers: ['PRIVATE'] },
  { ...click, waitFor: { text: 'ok', selector: 'p' } }, { ...click, waitFor: { text: 'ok', timeoutMs: 0 } },
  { action: 'type', ref: 'e1' }, { ...plan[1], pressEnter: true }, { ...plan[1], clear: 1 },
  { action: 'check', ref: 'e1', checked: 'false' }, { action: 'check', checked: true },
  { action: 'fill', fields: [...fields, fields[0]] }, { action: 'fill', fields: [{ ...fields[0], url: '/' }] },
  { action: 'select', ref: 'e3', values: [] }, { action: 'select', ref: 'e3', values: [2] },
  { action: 'select', ref: 'e3', values: Array(1) },
  { action: 'choose', ref: 'e2', option: '' }, { action: 'scroll', deltaX: 0.5 },
  { action: 'navigate', url: 'javascript:PRIVATE' }, { action: 'navigate', url: 'about:blank' },
  { action: 'wait', ms: 60001 }, { action: 'wait', for: ' ' }, { action: 'key', key: 'Tab' },
  ...['Enter','ENTER','\r','\n','\x00','PRIVATE','__proto__'].map(value => ({...key, key: value})),
]) invalid([click, step]);

const next = { action:'click', locator:{ role:'button', name:'Continue' } };
assert.deepEqual(validatePlan([click,next]), ['e1']);
invalid([next]);
invalid([{...next,requires:[{ref:'e1',checked:true}]}]);
for (const step of [
  {...next, ref:'e2'}, {...next, clickCount:2}, {...next, button:'right'}, {...next, modifiers:['Alt']},
  {...next, locator: {role:'link',name:'Open'}}, {...next, locator:{...next.locator,index:1}},
  {...next, locator:{role:'button',name:' '}}, {...next,action:'type',text:'PRIVATE'},
  {action:'paste',ref:'e1',text:''}, {action:'selectText',ref:'e1',text:'x',selectionType:'all'},
  {action:'focus',ref:'e1',text:'x'}, {action:'setValue',ref:'e1',text:'x',clear:false},
]) invalid([click, step]);
const checked = {action:'check',ref:'e4',checked:true};
const scoped = {...next,locator:{...next.locator,openedBy:2},requires:[1,{ref:'e5',value:''},{ref:'e6',values:['a']},{ref:'e7',checked:false}]};
assert.deepEqual(validatePlan([checked,click,scoped]),['e4','e1','e5','e6','e7']);
for (const requires of [[],[0],[2],['1'],[true],[{}],[null],[{ref:'e4',checked:'true'}],[{ref:'e5',value:1}],
  [{ref:'e6',values:['a','a']}],[{ref:'e6',values:[0]}],[{ref:'e6',value:'a',extra:0}],[{ref:'e6',value:'a',checked:true}]]) {
  invalid([checked,{...click,requires}]);
}
invalid([click,{...next,requires:[1]}]);
invalid([checked,{...next,locator:{...next.locator,openedBy:1}}]);
invalid([click,{...next,locator:{...next.locator,openedBy:2}}]);
invalid([{action:'fill',fields},{action:'setValue',ref:fields[0].ref,text:'changed'},{...click,requires:[1]}]);
invalid([{action:'type',ref:'e4',text:'x',clear:true},{action:'fill',fields,requires:[1]}]);
invalid([{action:'fill',fields,requires:[{ref:'e5',value:'alpha'}]}]);
assert.deepEqual(validatePlan([{action:'fill',fields,requires:[{ref:'e6',checked:true}]}]),['e6','e4','e5']);
const edit = { action:'replaceText', ref:'e1', oldText:'red', newText:'blue' };
assert.deepEqual(validatePlan([edit]), ['e1']);
for (const args of [{oldText:''}, {newText:''}, {oldText:'x'.repeat(2049)}, {prefix:1}, {selectionType:'after'}, {ref:undefined}]) {
  invalid([click, {...edit,...args}]);
}
assert.throws(() => validatePlan([{action:'selectText',ref:'e1',text:'a'},click,{action:'type',ref:'e1',text:'b'}]), /Step 3:.*replaceText/);
const fake = Object.fromEntries([...plan.flatMap(Object.keys), 'oldText', 'newText', 'tabId', 'steps', 'targets', 'observe', 'prefix','suffix','selectionType','expectedSelection']
  .map(k => [k, { type: 'string', description: 'single' }]));
const { items } = planSchema(fake);
assert.equal(items.additionalProperties, false);
assert.equal(items.properties.action.required, true);
for (const key of ['tabId', 'steps', 'targets', 'observe']) assert.ok(!Object.hasOwn(items.properties, key));
assert.ok(!items.properties.action.enum.includes('batch'));
for (const step of plan) assert.ok(items.properties.action.enum.includes(step.action));
assert.equal(items.properties.checked.type, 'boolean');
