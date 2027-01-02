import { keyDescriptor, normalizeModifiers, validateFormArgs } from './act.js';
import { ChromeBridgeError } from './errors.js';
import { siteOriginOf } from './sites.js';

const keys = {
  navigate: ['url'], back: [], forward: [], reload: [],
  click: ['ref', 'button', 'clickCount', 'modifiers', 'waitFor'],
  type: ['ref', 'text', 'clear', 'pressEnter', 'waitFor'],
  focus: ['ref'], setValue: ['ref', 'text', 'waitFor'], paste: ['ref', 'text', 'expectedSelection', 'waitFor'],
  replaceText: ['ref', 'oldText', 'newText', 'prefix', 'suffix', 'waitFor'],
  selectText: ['ref', 'text', 'prefix', 'suffix', 'selectionType'],
  select: ['ref', 'values', 'waitFor'], choose: ['ref', 'option', 'waitFor'],
  fill: ['fields', 'waitFor'], check: ['ref', 'checked'],
  scroll: ['ref', 'deltaX', 'deltaY'], key: ['ref', 'key', 'modifiers', 'waitFor'], wait: ['ms', 'for'],
};
const maxSteps = 12;
const checks = ['checkbox', 'switch', 'radio', 'menuitemcheckbox', 'menuitemradio'];
const clicks = ['button','tab','menuitem','option','treeitem'];

export function planSchema(singleProperties) {
  const properties = { action: { type: 'string', required: true, enum: Object.keys(keys) } };
  properties.locator = {
    type: 'object', additionalProperties: false,
    description: 'Later click/check only. Instead of ref, target one newly appearing AX role and exact name after an earlier action. Example steps: [{"action":"click","ref":"e1"},{"action":"click","locator":{"role":"button","name":"Details"}}]. Stop if a decision is needed.',
    properties: {
      role: {type: 'string', required: true, enum: [...clicks,...checks]},
      name: {type: 'string', required: true},
      openedBy: {type:'integer', description:'Earlier click number (1-based). Require its linked panel.'},
    },
  };
  properties.requires = {
    type:'array', description:'Before this step recheck earlier state steps (1-based) or exact current ref conditions together. Never replay an uncertain write.',
    items:{oneOf:[{type:'integer'}, {type:'object', additionalProperties:false, properties:{
      ref:{type:'string',required:true}, checked:{type:'boolean'}, value:{type:'string'}, values:{type:'array',items:{type:'string'}},
    }}]},
  };
  for (const key of new Set(Object.values(keys).flat())) {
    if (key === 'checked') properties.checked = { type: 'boolean' };
    else {
      const { description, ...schema } = singleProperties[key];
      properties[key] = schema;
    }
  }
  return {
    type: 'array',
    description: `batch: 1–${maxSteps} ordered actions using current snapshot refs. Default observe:diff. Native date/time requires type with a valid full value and clear:true. check needs ref and checked. key requires ref. No Enter or submit. Same-origin navigation only as the last step.`,
    items: { type: 'object', additionalProperties: false, properties },
  };
}

// All explicit refs must be live on the same page before the plan starts.
export function validatePlan(steps) {
  if (!Array.isArray(steps) || !steps.length || steps.length > maxSteps) {
    throw new ChromeBridgeError('INVALID_ARGS', `No write sent. Provide 1–${maxSteps} batch steps.`);
  }
  const refs = [];
  const selections = new Set();
  const producers = new Map();
  const outputs = [];
  for (const [i, step] of steps.entries()) {
    const reject = reason => {
      throw new ChromeBridgeError('INVALID_ARGS', `No write sent. Step ${i + 1}: ${reason}`);
    };
    if (!step || typeof step !== 'object' || ![null, Object.prototype].includes(Object.getPrototypeOf(step)) || !Object.hasOwn(step, 'action')
      || typeof step.action !== 'string' || !Object.hasOwn(keys, step.action)) reject('Expected a single action.');
    const { action, ref, locator, modifiers } = step;
    if (Object.keys(step).some(k => !['action','locator','requires'].includes(k) && !keys[action].includes(k))) reject('Unexpected action parameter.');
    const earlierRefs = refs.length;
    const {requires, ...args} = step;
    validateFormArgs(args);
    if (Object.hasOwn(step,'requires')) {
      if (!Array.isArray(requires) || !requires.length) reject('Expected one or more state requirements.');
      for (const condition of requires) {
        if (Number.isSafeInteger(condition)) {
          const targets = outputs[condition-1];
          if (!targets?.length || targets.some(id => producers.get(id) !== condition)) reject('Reference an earlier state step that has not been overwritten.');
          continue;
        }
        if (!condition || ![null,Object.prototype].includes(Object.getPrototypeOf(condition)) ||
            !Object.hasOwn(condition,'ref') || typeof condition.ref !== 'string' || !/^e\d+$/.test(condition.ref) ||
            Object.keys(condition).length !== 2) reject('Expected a current ref and one exact state.');
        const valid = typeof condition.checked === 'boolean' || typeof condition.value === 'string' ||
          (Array.isArray(condition.values) && !condition.values.includes(undefined) &&
            condition.values.every(v=>typeof v==='string') && new Set(condition.values).size === condition.values.length);
        if (!valid) reject('Expected checked, value or values with its exact type.');
        refs.push(condition.ref);
      }
    }
    if (Object.hasOwn(step,'locator')) {
      const roles = action === 'click' ? clicks : action === 'check' ? checks : [];
      if (!earlierRefs || Object.hasOwn(step,'ref') || !locator || typeof locator !== 'object'
        || ![null,Object.prototype].includes(Object.getPrototypeOf(locator))
        || Object.keys(locator).some(key => !['role','name','openedBy'].includes(key))
        || (Object.hasOwn(locator,'openedBy') && (!Number.isInteger(locator.openedBy) || locator.openedBy < 1 ||
            locator.openedBy > i || steps[locator.openedBy-1].action !== 'click' || !steps[locator.openedBy-1].ref))
        || !roles.includes(locator.role) || typeof locator.name !== 'string' || !locator.name.trim()
        || locator.name.length > 256 || locator.name !== locator.name.trim()
        || (step.button ?? 'left') !== 'left' || (step.clickCount ?? 1) !== 1 || modifiers !== undefined) {
        reject('Use only a later click or check with a unique newly visible role and exact name.');
      }
    } else if (keys[action].includes('ref') && (action !== 'scroll' || ref !== undefined)) {
      if (typeof ref !== 'string' || !/^e\d+$/.test(ref)) reject('Expected a current snapshot ref.');
      if (action === 'type' && selections.has(ref)) reject('type appends. Use replaceText or paste at the selection.');
      if (action === 'selectText') selections.add(ref);
      if (['setValue','paste','replaceText'].includes(action)) selections.delete(ref);
      refs.push(ref);
    }
    const targets = action === 'fill' ? step.fields.map(f=>f.ref) :
      ['check','select','choose','type','setValue','paste','replaceText'].includes(action) ? [ref ?? '@'+i] : [];
    outputs.push(targets);
    for (const id of targets) producers.set(id,i+1);
    if (action === 'fill') {
      refs.push(...targets);
      for (const id of targets) selections.delete(id);
    }
    if (action === 'check' && typeof step.checked !== 'boolean') reject('Provide a boolean checked state.');
    if (action === 'type' && (typeof step.text !== 'string' || step.pressEnter
      || (step.clear !== undefined && typeof step.clear !== 'boolean'))) reject('Use text with optional clear. Send Enter separately.');
    if (action === 'select' && (!Array.isArray(step.values) || !step.values.length
      || step.values.includes(undefined) || step.values.some(v => typeof v !== 'string'))) reject('Expected one or more string values.');
    if (action === 'click' && ((step.button !== undefined && !['left', 'middle', 'right'].includes(step.button))
      || (step.clickCount !== undefined && ![1, 2, 3].includes(step.clickCount)))) reject('Invalid button or click count.');
    if (action === 'key' || modifiers !== undefined) {
      // Single-action helper errors can include the supplied key. Do not echo it.
      let descriptor;
      try {
        if (action === 'key') descriptor = keyDescriptor(step.key, modifiers);
        else normalizeModifiers(modifiers);
      } catch { reject('Invalid key or modifiers.'); }
      if (action === 'key' && (!descriptor.key || descriptor.key === 'Enter' || /[\x00-\x1f\x7f]/.test(descriptor.key))) {
        reject('Use a non-Enter key. Send Enter separately.');
      }
    }
    if (action === 'scroll' && [step.deltaX, step.deltaY].some(d => d !== undefined && !Number.isInteger(d))) {
      reject('Scroll deltas must be integers.');
    }
    if (action === 'wait' && ((step.ms !== undefined && (!Number.isInteger(step.ms) || step.ms < 0 || step.ms > 60000))
      || (step.for !== undefined && (typeof step.for !== 'string' || !step.for.trim())))) reject('Use 0–60000 ms and optional visible text.');
    if (action === 'navigate' && !siteOriginOf(step.url)) reject('Use an absolute same-origin HTTP(S) URL.');
    if (['navigate', 'back', 'forward', 'reload'].includes(action) && i !== steps.length - 1) {
      reject('Navigation must end the batch.');
    }
  }
  return refs;
}
