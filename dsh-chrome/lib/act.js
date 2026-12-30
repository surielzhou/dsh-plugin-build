/** Host-side implementation of the `chrome_act` tool. */

import { randomUUID } from 'node:crypto';
import { ChromeBridgeError } from './errors.js';
import { checkTargets, batchFailure } from './check-targets.js';
import { probeEditor, replaceEditor } from './editor.js';
import { editField } from './editable.js';
import { pinTarget } from './plan-targets.js';
import { findOption, prepareFields, chooseOption, fillFailure, fillFields, hitTest, validateFormArgs, validateSelector, waitForCondition } from './form-actions.js';

export { validateFormArgs };

const MODIFIER_BITS = {
  alt: 1,
  control: 2,
  ctrl: 2,
  meta: 4,
  command: 4,
  cmd: 4,
  shift: 8,
};

const NAMED_KEYS = Object.freeze({
  enter: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  tab: { key: 'Tab', code: 'Tab', vk: 9 },
  escape: { key: 'Escape', code: 'Escape', vk: 27 },
  esc: { key: 'Escape', code: 'Escape', vk: 27 },
  backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  delete: { key: 'Delete', code: 'Delete', vk: 46 },
  del: { key: 'Delete', code: 'Delete', vk: 46 },
  arrowup: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  arrowdown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  arrowleft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  arrowright: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  up: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  down: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  left: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  right: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  home: { key: 'Home', code: 'Home', vk: 36 },
  end: { key: 'End', code: 'End', vk: 35 },
  pageup: { key: 'PageUp', code: 'PageUp', vk: 33 },
  pagedown: { key: 'PageDown', code: 'PageDown', vk: 34 },
  space: { key: ' ', code: 'Space', vk: 32, text: ' ' },
});

const PUNCTUATION = Object.freeze({
  ' ': ['Space', 32],
  '-': ['Minus', 189],
  '=': ['Equal', 187],
  '[': ['BracketLeft', 219],
  ']': ['BracketRight', 221],
  '\\': ['Backslash', 220],
  ';': ['Semicolon', 186],
  "'": ['Quote', 222],
  ',': ['Comma', 188],
  '.': ['Period', 190],
  '/': ['Slash', 191],
  '`': ['Backquote', 192],
});

const FATAL_PROBE_ERRORS = new Set(['CANCELLED', 'CONNECTION_LOST', 'NOT_CONNECTED', 'STALE_STATE', 'STALE_REF', 'TAB_NOT_FOUND']);

const MUTATING_ACTIONS = new Set(['navigate', 'back', 'forward', 'reload', 'click', 'type', 'select', 'key', 'choose', 'fill', 'batch']);

export function actionInvalidatesRefs(action) {
  return MUTATING_ACTIONS.has(action);
}

export function historyEntry(history, action) {
  const entries = Array.isArray(history?.entries) ? history.entries : [];
  const index = Number.isInteger(history?.currentIndex) ? history.currentIndex : entries.length - 1;
  return entries[index + (action === 'back' ? -1 : 1)];
}

/** Validate and normalize a modifiers array; returns canonical names. */
export function normalizeModifiers(modifiers) {
  if (modifiers === undefined) return [];
  if (!Array.isArray(modifiers)) throw new ChromeBridgeError('INVALID_ARGS', 'modifiers must be an array of key names');
  const result = [];
  for (const raw of modifiers) {
    if (typeof raw !== 'string') throw new ChromeBridgeError('INVALID_ARGS', 'modifiers must be strings');
    const lower = raw.toLowerCase();
    if (!Object.hasOwn(MODIFIER_BITS, lower)) throw new ChromeBridgeError('INVALID_ARGS', `Unknown modifier: ${raw}`);
    const canonical = lower === 'alt'
      ? 'Alt'
      : lower === 'control' || lower === 'ctrl'
        ? 'Control'
        : lower === 'shift'
          ? 'Shift'
          : 'Meta';
    if (!result.includes(canonical)) result.push(canonical);
  }
  return result;
}

export function modifierMask(modifiers) {
  let mask = 0;
  for (const raw of modifiers || []) {
    if (typeof raw !== 'string') continue;
    mask |= MODIFIER_BITS[raw.toLowerCase()] || 0;
  }
  return mask;
}

/** Build the CDP key fields for a single key press. */
export function keyDescriptor(key, modifiers) {
  if (typeof key !== 'string' || key.length === 0) throw new ChromeBridgeError('INVALID_ARGS', 'key must be a non-empty string');
  const mods = normalizeModifiers(modifiers);
  const mask = modifierMask(mods);
  const lower = key.toLowerCase();
  if (Object.hasOwn(NAMED_KEYS, lower)) {
    const named = NAMED_KEYS[lower];
    return { key: named.key, code: named.code, vk: named.vk, text: named.text, mask };
  }
  if ([...key].length !== 1) {
    throw new ChromeBridgeError('INVALID_ARGS', `Unsupported key: ${key}. Use a single character or Enter/Tab/Escape/Backspace/Delete/Arrow*/Home/End/PageUp/PageDown/Space.`);
  }
  const char = key;
  const upper = char.toUpperCase();
  let code;
  let vk = 0;
  if (/[a-z]/.test(char)) {
    code = `Key${upper}`;
    vk = upper.charCodeAt(0);
  } else if (/[0-9]/.test(char)) {
    code = `Digit${char}`;
    vk = char.charCodeAt(0);
  } else if (PUNCTUATION[char]) {
    [code, vk] = PUNCTUATION[char];
  } else {
    code = undefined;
  }
  const hasCommandModifier = (mask & (1 | 2 | 4)) !== 0;
  const text = hasCommandModifier ? undefined : (mask & 8 ? upper : char);
  return {
    key: mask & 8 ? upper : char,
    code: code || '',
    vk,
    text,
    mask,
  };
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled'));
      return;
    }
    let timer;
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled'));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function documentState(call) {
  try {
    const payload = await call('Runtime.evaluate', {
      expression: '({ ready: document.readyState, url: location.href, title: document.title })',
      returnByValue: true,
    });
    const value = payload?.result?.value;
    if (value && typeof value === 'object') return value;
  } catch (error) {
    if (FATAL_PROBE_ERRORS.has(error?.code)) throw error;
  }
  return null;
}

async function rootFrame(call) {
  try {
    const payload = await call('Page.getFrameTree', {});
    const frame = payload?.frameTree?.frame;
    if (frame) return { loaderId: frame.loaderId, url: frame.url, urlFragment: frame.urlFragment };
  } catch {
    // Frame info is advisory; the URL/readyState polling below remains the fallback.
  }
  return {};
}

function normalizedUrl(raw) {
  try {
    return new URL(raw).href;
  } catch {
    return String(raw ?? '');
  }
}

async function waitForNavigation(call, before, expectedUrl, timeoutMs, signal, isUrlAuthorized) {
  const start = Date.now();
  await delay(120, signal);
  while (Date.now() - start < timeoutMs) {
    if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled');
    const frame = await rootFrame(call);
    // A redirect can leave the approved site. Let the Host refresh and
    // redact the destination without evaluating JavaScript there.
    if (isUrlAuthorized && !isUrlAuthorized(frame.url)) {
      if (frame.url) return {};
      await delay(150, signal);
      continue;
    }
    const state = await documentState(call);
    if (state && state.ready === 'complete') {
      const loaderChanged = Boolean(before.loaderId && frame.loaderId && frame.loaderId !== before.loaderId);
      const urlMatches = Boolean(expectedUrl && normalizedUrl(state.url) === normalizedUrl(expectedUrl));
      if (loaderChanged || urlMatches) {
        return { url: state.url || frame.url, title: state.title || '', loaderId: frame.loaderId };
      }
    }
    await delay(150, signal);
  }
  throw new ChromeBridgeError('TIMEOUT', `Page did not finish loading within ${timeoutMs}ms`, { retryable: true });
}

/** After a click/key that may navigate, give the browser a moment and wait for a new document. */
async function settleAfterAction(call, before, timeoutMs, signal, isUrlAuthorized) {
  await delay(250, signal);
  const start = Date.now();
  while (Date.now() - start < Math.min(timeoutMs, 15000)) {
    const frame = await rootFrame(call);
    if (isUrlAuthorized && !isUrlAuthorized(frame.url)) return null;
    const state = await documentState(call);
    const loaderChanged = Boolean(before.loaderId && frame.loaderId && frame.loaderId !== before.loaderId);
    if (!loaderChanged) return state || null;
    if (state?.ready === 'complete') return state;
    await delay(150, signal);
  }
  return null;
}

// Check at each ref-dependent dispatch, including after asynchronous node
// resolution. The frame probe itself uses the unguarded bridge to avoid recursion.
async function attachPage({ request, releaseInput = request, tabId, timeouts, signal, checkRef }) {
  await request('debugger.attach', { tabId }, { timeoutMs: timeouts.attachMs, signal });
  const call = async (method, params = {}, timeoutMs = timeouts.toolDefaultMs, onSent) => {
    const response = await request('cdp', { tabId, method, params }, { timeoutMs, signal, onSent });
    return response?.result;
  };
  async function refCall(...args) {
    await checkRef();
    return call(...args);
  }
  // Cleanup stays on the original claim and connection, with a short
  // independent timeout even when the action itself has been cancelled.
  const cleanup = (method, params) => releaseInput('cdp', { tabId, method, params }, { timeoutMs: 500 });
  const releaseGroup = objectGroup => cleanup('Runtime.releaseObjectGroup', { objectGroup });
  const release = async (method, params) => {
    await cleanup(method, params);
    if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled.');
  };
  return { call, refCall: checkRef ? refCall : call, release, releaseGroup };
}

async function inputPair(call, release, method, down, up, onDispatch) {
  let sent = false;
  const onSent = () => {
    sent = true;
    onDispatch?.();
  };
  try {
    await call(method, down, undefined, onSent);
  } catch (error) {
    // Abort may race the acknowledgement. Never release on a pre-dispatch
    // denial or retry a press. A lost binding also prevents cleanup.
    if (sent && (error?.code === 'CANCELLED' || error?.code === 'TIMEOUT')) await release(method, up).catch(() => {});
    throw error;
  }
  await release(method, up);
}

async function resolveRefObject(call, refs, ref, enable = true) {
  if (typeof ref !== 'string' || !refs || !refs.has(ref)) {
    throw new ChromeBridgeError('STALE_REF', `Ref ${String(ref)} is not from the current snapshot. Run chrome_snapshot again and use the new refs.`);
  }
  const entry = refs.get(ref);
  if (typeof entry.backendDOMNodeId !== 'number') {
    throw new ChromeBridgeError('STALE_REF', `Ref ${ref} has no resolvable DOM node. Run chrome_snapshot again.`);
  }
  if (enable) await call('DOM.enable', {});
  try {
    const payload = await call('DOM.resolveNode', { backendNodeId: entry.backendDOMNodeId });
    const objectId = payload?.object?.objectId;
    if (!objectId) throw new Error('no objectId');
    return { objectId, entry };
  } catch (error) {
    if (FATAL_PROBE_ERRORS.has(error?.code) || ['TIMEOUT', 'PAUSED'].includes(error?.code)) throw error;
    throw new ChromeBridgeError('STALE_REF', `Ref ${ref} no longer resolves to a page element. Run chrome_snapshot again and use the new refs.`);
  }
}

async function callOn(call, objectId, functionDeclaration, ...args) {
  const payload = await call('Runtime.callFunctionOn', {
    objectId,
    functionDeclaration,
    arguments: args.map((value) => ({ value })),
    returnByValue: true,
    awaitPromise: true,
  });
  if (payload?.exceptionDetails) {
    throw new ChromeBridgeError('ACTION_FAILED', 'Page function failed. Check the page before another action.');
  }
  return payload?.result?.value;
}

// The write-capable CDP request has already fenced refs. Only a trusted
// pre-mutation branch in the select function can rule out a write.
export class SelectRefusal extends ChromeBridgeError {}

export async function uploadToRef(options) {
  const { refs, ref, files, timeouts } = options;
  const { refCall } = await attachPage(options);
  // Bind the write to the resolved object in the original execution context.
  const { objectId } = await resolveRefObject(refCall, refs, ref);
  await refCall('DOM.setFileInputFiles', { files, objectId }, timeouts.actionMs, options.onDispatch);
}

/** Read an anchor href for a click target (used for same-origin/cross-origin gating). */
export async function inspectClickDestination(options) {
  const { ref, refs } = options;
  if (typeof ref !== 'string' || ref.length === 0) return null;
  const { refCall } = await attachPage(options);
  const { objectId } = await resolveRefObject(refCall, refs, ref);
  const result = await callOn(
    refCall,
    objectId,
    'function () { const anchor = this && typeof this.closest === "function" ? this.closest("a[href]") : null; return anchor ? { href: anchor.href || null } : null; }',
  );
  return result && typeof result.href === 'string' && result.href.length > 0 ? result.href : null;
}

async function clickQuad(refCall, objectId) {
  try {
    const box = await refCall('DOM.getBoxModel', { objectId });
    const quad = box?.model?.border || box?.model?.content;
    if (Array.isArray(quad) && quad.length === 8 && quad.every(Number.isFinite)) return quad;
  } catch (error) {
    if (error?.code && error.code !== 'ACTION_FAILED' && error.code !== 'CDP_ERROR') throw error;
  }
  const rect = await callOn(refCall, objectId, 'function () { const r = this.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }');
  if (!rect || !(rect.width > 0 && rect.height > 0)) throw new ChromeBridgeError('ACTION_FAILED', 'No visible box to click.');
  const { x, y, width, height } = rect;
  return [x, y, x + width, y, x + width, y + height, x, y + height];
}

async function stablePoint(refCall, objectId, signal) {
  // Sample across frames without relying on requestAnimationFrame, which
  // Chrome may suspend in a background tab. Never repeat the scroll.
  let previous;
  for (let sample = 0; sample < 12; sample++) {
    await delay(40, signal);
    const quad = await clickQuad(refCall, objectId);
    if (previous && quad.every((coordinate, i) => Math.abs(coordinate - previous[i]) <= 1)) {
      return {
        x: (quad[0] + quad[2] + quad[4] + quad[6]) / 4,
        y: (quad[1] + quad[3] + quad[5] + quad[7]) / 4,
      };
    }
    previous = quad;
  }
  throw new ChromeBridgeError('OBSCURED', 'Target did not settle after scrolling. No press was sent.');
}

// A pointer event acts on a coordinate, not a ref. Revalidate the exact
// target before moving there and again after hover and between clicks.
async function clickElement({ refCall, release, signal, onDispatch }, objectId, {
  button = 'left', clickCount = 1, mask = 0, verify,
} = {}) {
  await callOn(refCall, objectId, 'function () { if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" }); }');
  const point = await stablePoint(refCall, objectId, signal);
  let pressed = 0;
  let bounds;
  async function checkHit() {
    await verify?.();
    const result = await callOn(refCall, objectId, String(hitTest), point.x, point.y);
    if (result?.stale) throw new ChromeBridgeError('STALE_REF', 'Target detached or in a different frame.');
    if (result?.disabled) throw new ChromeBridgeError('INVALID_ACTION', 'Target is disabled.');
    if (result?.ok !== true) {
      const role = /^[a-z-]{1,24}$/.test(result?.role ?? '') ? result.role : 'another element';
      throw new ChromeBridgeError('OBSCURED', `Target is covered by ${role}. Presses sent: ${pressed}. Inspect the page before acting.`);
    }
    if (bounds && bounds.some((value, i) => Math.abs(value - result.bounds[i]) > 1)) {
      throw new ChromeBridgeError('OBSCURED', `Target moved after scrolling. Presses sent: ${pressed}. Check the current layout.`);
    }
    bounds = result.bounds;
  }
  const buttonsBit = button === 'left' ? 1 : button === 'right' ? 2 : 4;
  await checkHit();
  await refCall('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point, modifiers: mask });
  await delay(34, signal);
  for (let count = 1; count <= clickCount; count += 1) {
    await checkHit();
    const base = { ...point, button, clickCount: count, modifiers: mask };
    await inputPair(refCall, release, 'Input.dispatchMouseEvent',
      { type: 'mousePressed', ...base, buttons: buttonsBit },
      { type: 'mouseReleased', ...base, buttons: 0 }, onDispatch);
    pressed++;
  }
}

function canType(pressEnter, afterInput, text, clear) {
  // Chrome's segmented native editors do not accept Input.insertText.
  // Reject before focus or clear, even when no Enter was requested.
  if (this.localName === 'input' && ['date', 'time', 'datetime-local', 'month', 'week'].includes(this.type)) return 'native-date';
  if (this.localName === 'input' && !['text','search','email','password','number','url','tel'].includes(this.type)) return 'non-text';
  if (!pressEnter) return true;
  if (window !== window.top || !this.isConnected || this.ownerDocument !== document || this.form
    || this.localName !== 'input' || !['text', 'search'].includes(this.type)
    || this.closest('[role=form],[role=combobox]') || this.matches(':disabled,[readonly],[aria-disabled=true],[aria-expanded=true],[aria-activedescendant],[list]')) return false;
  return !afterInput || (document.activeElement === this && (clear ? this.value === text : this.value.endsWith(text)));
}

async function sendKey(call, release, descriptor, onDispatch) {
  const base = {
    modifiers: descriptor.mask,
    key: descriptor.key,
    code: descriptor.code,
    windowsVirtualKeyCode: descriptor.vk,
    nativeVirtualKeyCode: descriptor.vk,
  };
  const down = descriptor.text !== undefined
    ? { type: 'keyDown', ...base, text: descriptor.text, unmodifiedText: descriptor.text }
    : { type: 'rawKeyDown', ...base };
  await inputPair(call, release, 'Input.dispatchKeyEvent', down, { type: 'keyUp', ...base }, onDispatch);
}

/**
 * Run one chrome_act action. The Host binds options.request to the approved
 * connection and tab. options.checkRef rechecks options.refs against the
 * current document before each ref-dependent dispatch.
 */
export async function runChromeAct(options, page) {
  const { action, args, refs, timeouts, signal, isUrlAuthorized, checkRef, checkPage, checkTarget } = options;
  const { onDispatch } = options;
  validateFormArgs({ ...args, action });
  page ??= await attachPage(options);
  if (action === 'batch' && args.steps) return runPlan(options, page);
  const { call, refCall, release, releaseGroup } = page;
  const writeRef = (method, params, timeout) => refCall(method, params, timeout, onDispatch);
  const currentPage = checkPage ?? (() => rootFrame(call));
  if (args.waitFor?.selector) {
    if (!checkRef) await checkPage?.();
    await validateSelector(refCall, args.waitFor.selector);
  }

  const pointer = { refCall, release, signal, onDispatch };
  const finish = async (result, before) => {
    if (args.waitFor) {
      const deadline = Date.now() + (args.waitFor.timeoutMs ?? 5000);
      await waitForCondition({ call, currentPage, before, waitFor: args.waitFor, deadline, signal, isUrlAuthorized });
      return { ok: true, action, ...result, settled: true };
    }
    return { ok: true, action, ...result };
  };

  if (action === 'navigate') {
    const url = typeof args.url === 'string' ? args.url.trim() : '';
    if (!url) throw new ChromeBridgeError('INVALID_ARGS', 'navigate requires a non-empty url');
    if (url !== 'about:blank') {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('scheme');
      } catch {
        throw new ChromeBridgeError('TAB_RESTRICTED', 'navigate only supports http(s) URLs or about:blank');
      }
    }
    const before = await rootFrame(call);
    checkTarget?.(url);
    const result = await call('Page.navigate', { url }, undefined, onDispatch);
    if (result?.errorText) throw new ChromeBridgeError('NAVIGATION_FAILED', `Navigation failed: ${result.errorText}`);
    const after = await waitForNavigation(call, before, url, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, url: after.url, title: after.title };
  }

  if (action === 'back' || action === 'forward') {
    await checkPage?.();
    const history = await call('Page.getNavigationHistory', {});
    const destination = historyEntry(history, action);
    if (!destination) throw new ChromeBridgeError('INVALID_ACTION', `No ${action} history entry is available.`);
    const before = await currentPage();
    if (options.history && (destination.id !== options.history.id || destination.url !== options.history.url)) {
      throw new ChromeBridgeError('STALE_STATE', 'History destination changed.');
    }
    checkTarget?.(destination.url);
    await call('Page.navigateToHistoryEntry', { entryId: destination.id }, undefined, onDispatch);
    const after = await waitForNavigation(call, before, destination.url, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, url: after.url, title: after.title };
  }

  if (action === 'reload') {
    const before = await currentPage();
    await call('Page.reload', { ignoreCache: false }, undefined, onDispatch);
    const after = await waitForNavigation(call, before, null, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, url: after.url, title: after.title };
  }

  if (action === 'click') {
    const ref = typeof args.ref === 'string' ? args.ref : '';
    const { objectId } = await resolveRefObject(refCall, refs, ref);
    const button = typeof args.button === 'string' ? args.button.toLowerCase() : 'left';
    if (!['left', 'middle', 'right'].includes(button)) throw new ChromeBridgeError('INVALID_ARGS', 'button must be left, middle or right');
    const clickCount = args.clickCount === undefined ? 1 : Number(args.clickCount);
    if (!Number.isInteger(clickCount) || clickCount < 1 || clickCount > 3) throw new ChromeBridgeError('INVALID_ARGS', 'clickCount must be an integer from 1 to 3');
    const mask = modifierMask(normalizeModifiers(args.modifiers));
    const before = await rootFrame(call);
    await clickElement(pointer, objectId, { button, clickCount, mask, verify: options.verifyStep });
    if (args.waitFor) return finish({ button, clickCount }, before);
    const state = await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, button, clickCount, url: state?.url, title: state?.title };
  }

  if (action === 'choose' || action === 'fill' || action === 'batch') {
    const before = await currentPage();
    const objectGroup = 'form-' + randomUUID();
    const grouped = (method, params, timeout, onSent) => refCall(method,
      method === 'DOM.resolveNode' || method === 'Runtime.callFunctionOn' ? { ...params, objectGroup } : params, timeout, onSent);
    await refCall('DOM.enable', {});
    const resolve = (ref, bound = grouped) => resolveRefObject(bound, refs, ref, false);
    let result;
    try {
      if (action === 'batch') {
        result = await checkTargets({
          call: grouped, resolve, targets: args.targets, signal, deadline: options.batchDeadline,
          onDispatch, onProgress: options.onBatchProgress,
          click: (target, verify, onPress, boundedCall) =>
            clickElement({ ...pointer, refCall: boundedCall, onDispatch: onPress }, target, { verify }),
        });
      } else if (action === 'fill') {
        result = await fillFields({ call: grouped, resolve, fields: args.fields, signal,
          deadline: Date.now() + timeouts.navigationMs, onDispatch, verifyField: options.verifyField });
      } else {
        const { objectId } = await resolve(args.ref);
        result = await chooseOption({ call: grouped, objectId, option: args.option, signal,
          click: (target, verify) => clickElement({ ...pointer, refCall: grouped }, target, {
            verify: async () => { await options.verifyStep?.(); await verify(); },
          }) });
      }
    } finally {
      await releaseGroup(objectGroup).catch(() => {});
    }
    try {
      if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled.');
      return await finish(result, before);
    } catch (error) {
      if (result.fields) throw fillFailure(error, result.fields);
      if (result.batch) throw batchFailure(error, result.batch);
      throw error;
    }
  }

  if (action === 'type') {
    const ref = typeof args.ref === 'string' ? args.ref : '';
    const text = typeof args.text === 'string' ? args.text : '';
    const { objectId } = await resolveRefObject(refCall, refs, ref);
    const before = await rootFrame(call);
    if (args.clear === true && !args.pressEnter) {
      if (typeof args.text !== 'string') throw new ChromeBridgeError('INVALID_ARGS', 'No write sent. Provide replacement text.');
      const replaced = await replaceEditor({ refCall, writeRef, objectId, text, releaseGroup, settle: async result => {
        if (!args.waitFor) await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
        return finish(result, before);
      } });
      if (replaced) return replaced;
    }
    const safe = await callOn(refCall, objectId, String(canType), !!args.pressEnter, false);
    if (safe === 'non-text') throw new ChromeBridgeError('INVALID_ACTION', 'No write sent. Use a text field for type.');
    if (safe !== true) throw new ChromeBridgeError('INVALID_ACTION', safe === 'native-date'
      ? 'No write sent. Native date/time controls do not support type. Inspect the widget with chrome_snapshot.'
      : 'No write sent. pressEnter requires a standalone text/search input without form or option selection. Refresh refs with chrome_snapshot. For text entry alone omit pressEnter.');
    const focused = await callOn(writeRef, objectId, `
      function (clear) {
        if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" });
        if (typeof this.focus === "function") this.focus();
        if (document.activeElement !== this || !this.isConnected) return { focused: false };
        if (clear) {
          const tag = (this.tagName || "").toLowerCase();
          if (tag === "input" || tag === "textarea") {
            const proto = Object.getPrototypeOf(this);
            const setter = proto && Object.getOwnPropertyDescriptor(proto, "value") && Object.getOwnPropertyDescriptor(proto, "value").set;
            if (setter) setter.call(this, ""); else this.value = "";
            this.dispatchEvent(new Event("input", { bubbles: true }));
            this.dispatchEvent(new Event("change", { bubbles: true }));
          } else if (this.isContentEditable) {
            this.textContent = "";
            this.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
        try {
          if (typeof this.setSelectionRange === "function" && typeof this.value === "string") {
            this.setSelectionRange(this.value.length, this.value.length);
          } else if (this.isContentEditable) {
            const range = document.createRange();
            range.selectNodeContents(this);
            range.collapse(false);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
        } catch (error) {}
        return { focused: document.activeElement === this, tag: (this.tagName || "").toLowerCase() };
      }
    `, args.clear === true);
    if (focused?.focused !== true) throw new ChromeBridgeError('STALE_REF', 'Input lost focus.');
    if (text.length > 0) {
      // Focus and change handlers may have navigated before text insertion.
      await writeRef('Input.insertText', { text });
    }
    if (args.pressEnter) {
      const safe = await callOn(refCall, objectId, String(canType), true, true, text, args.clear === true);
      if (safe !== true) throw new ChromeBridgeError('INVALID_ACTION', 'Text may have changed. Enter was not sent. Read back the field before any further action.');
      await sendKey(refCall, release, keyDescriptor('Enter'), onDispatch);
    }
    if (!args.waitFor) await settleAfterAction(call, before, 3000, signal, isUrlAuthorized);
    return finish({ typed: text.length, cleared: args.clear === true, ...(args.pressEnter && { pressedEnter: true }) }, before);
  }

  if (action === 'select') {
    const ref = typeof args.ref === 'string' ? args.ref : '';
    const values = Array.isArray(args.values) ? args.values.map((value) => String(value)) : [];
    if (values.length === 0) throw new ChromeBridgeError('INVALID_ARGS', 'No write sent. Native select requires a non-empty values array.');
    const { objectId } = await resolveRefObject(refCall, refs, ref);
    const before = args.waitFor ? await currentPage() : null;
    await options.verifyStep?.();
    const result = await callOn(writeRef, objectId, `
      function (values) {
        if (!(this instanceof HTMLSelectElement)) return { error: "NOT_A_SELECT" };
        const wanted = new Set(values);
        const options = Array.from(this.options);
        const matched = options.filter((opt) => wanted.has(opt.value) || wanted.has((opt.textContent || "").trim()));
        for (const value of values) {
          if (!matched.some((opt) => opt.value === value || (opt.textContent || "").trim() === value)) {
            return { error: "OPTION_NOT_FOUND" };
          }
        }
        for (const opt of options) opt.selected = false;
        for (const opt of matched) opt.selected = true;
        this.dispatchEvent(new Event("input", { bubbles: true }));
        this.dispatchEvent(new Event("change", { bubbles: true }));
        return { selected: Array.from(this.selectedOptions || []).map((opt) => opt.value) };
      }
    `, values);
    if (result?.error === 'NOT_A_SELECT') {
      throw new SelectRefusal('ACTION_FAILED', 'No write sent. Expected a native select. Use chrome_snapshot to check for an associated ARIA list before considering choose.');
    }
    if (result?.error === 'OPTION_NOT_FOUND') {
      throw new SelectRefusal('ACTION_FAILED', 'No write sent. Option not found. Check the available options with chrome_snapshot.');
    }
    if (!Array.isArray(result?.selected) || result.error) {
      throw new ChromeBridgeError('ACTION_FAILED', 'Could not verify the control. Check the page before another action.');
    }
    return finish({ selected: result.selected }, before);
  }

  if (action === 'scroll') {
    const dx = Number.isFinite(args.deltaX) ? Math.max(-10000, Math.min(10000, args.deltaX)) : 0;
    const dy = Number.isFinite(args.deltaY) ? Math.max(-10000, Math.min(10000, args.deltaY)) : 0;
    if (typeof args.ref === 'string' && args.ref.length > 0) {
      const { objectId } = await resolveRefObject(refCall, refs, args.ref);
      await callOn(options.verifyStep ? writeRef : refCall, objectId, 'function () { if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" }); return true; }');
    }
    if (dx !== 0 || dy !== 0 || typeof args.ref !== 'string' || args.ref.length === 0) {
      const scrollY = dx === 0 && dy === 0 ? 600 : dy;
      if (!checkRef) await checkPage?.();
      const payload = await (options.verifyStep ? writeRef : refCall)('Runtime.evaluate', {
        expression: `(() => { const before = { x: window.scrollX, y: window.scrollY }; window.scrollBy(${dx}, ${scrollY}); return { before, after: { x: window.scrollX, y: window.scrollY } }; })()`,
        returnByValue: true,
      });
      if (payload?.exceptionDetails) throw new ChromeBridgeError('ACTION_FAILED', 'Window scroll failed');
    }
    return { ok: true, action, deltaX: dx, deltaY: dy };
  }

  if (action === 'key') {
    const descriptor = keyDescriptor(args.key, args.modifiers);
    const before = await currentPage();
    await options.verifyStep?.();
    await sendKey(options.verifyStep ? refCall : call, release, descriptor, onDispatch);
    if (args.waitFor) return finish({ key: descriptor.key }, before);
    const state = await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, key: descriptor.key, url: state?.url, title: state?.title };
  }

  if (action === 'wait') {
    const requestedMs = args.ms === undefined ? undefined : Number(args.ms);
    if (requestedMs !== undefined && (!Number.isFinite(requestedMs) || requestedMs < 0 || requestedMs > 60000)) {
      throw new ChromeBridgeError('INVALID_ARGS', 'wait.ms must be between 0 and 60000');
    }
    const needle = typeof args.for === 'string' && args.for.length > 0 ? args.for : null;
    if (!needle) {
      const ms = requestedMs === undefined ? 500 : Math.round(requestedMs);
      await delay(ms, signal);
      return { ok: true, action, waitedMs: ms };
    }
    const started = Date.now();
    const timeout = requestedMs === undefined ? 5000 : Math.round(requestedMs);
    while (Date.now() - started <= timeout) {
      const frame = await checkPage?.();
      const href = await documentHref(call);
      if (href && isUrlAuthorized && !isUrlAuthorized(href)) {
        throw new ChromeBridgeError('SITE_NOT_AUTHORIZED', 'wait.for stopped because the page navigated to an origin without authorization.');
      }
      const samePage = !frame || frame.url + (frame.urlFragment ?? '') === href;
      if (href && samePage && await pageContains(call, href, needle)) {
        return { ok: true, action, matched: true, waitedMs: Date.now() - started };
      }
      await delay(200, signal);
    }
    throw new ChromeBridgeError('TIMEOUT', `wait.for text did not appear within ${timeout}ms`, { retryable: true });
  }

  throw new ChromeBridgeError('INVALID_ARGS', `Unsupported chrome_act action: ${String(action)}`);
}


// One attachment and queue slot. All refs are resolved before the first input.
// No step is retried, including on an uncertain transport failure.
async function runPlan(options, page) {
  const { args: { steps }, refs, batchDeadline, checkRef, checkTarget } = options;
  const objectGroup = 'steps-' + randomUUID();
  const deadline = AbortSignal.timeout(Math.max(0, batchDeadline - Date.now()));
  const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline;
  const call = (method, params, ...rest) => page.refCall(method,
    method === 'DOM.resolveNode' || method === 'Runtime.callFunctionOn' ? { ...params, objectGroup } : params, ...rest);
  const items = steps.map(() => ({ status: 'unattempted', dispatched: false }));
  const receipt = () => ({ items: items.map(item => ({ ...item })) });
  const refuse = () => { throw new ChromeBridgeError('INVALID_ACTION', 'Unsafe or unsupported plan target.'); };
  const changed = () => { throw new ChromeBridgeError('STALE_REF', 'Plan target changed.'); };
  async function remote(objectId, fn, args, sent) {
    const response = await call('Runtime.callFunctionOn', {
      objectId, functionDeclaration: String(fn), arguments: args,
    }, undefined, sent);
    if (!response?.result?.objectId || response.exceptionDetails) refuse();
    return response.result.objectId;
  }
  const bound = new Map();
  async function resolve(ref) {
    if (!bound.has(ref)) bound.set(ref, (await resolveRefObject(call, refs, ref, false)).objectId);
    return bound.get(ref);
  }
  async function prepare(step) {
    const { action, ref, checked, values, fields } = step;
    if (step.waitFor?.selector) await validateSelector(call, step.waitFor.selector);
    if (action === 'back' || action === 'forward') {
      const entry = historyEntry(await call('Page.getNavigationHistory', {}), action);
      if (!entry) refuse();
      checkTarget(entry.url);
      return { history: entry };
    }
    if (action === 'type' && step.clear) {
      const node = await resolve(ref);
      const editor = await probeEditor({ refCall: call, objectId: node, objectGroup });
      if (editor) return { node, editor };
    }
    const pins = [];
    for (const id of fields?.map(f => f.ref) ?? (ref ? [ref] : [])) {
      const node = await resolve(id);
      pins.push(await remote(node, pinTarget, [action, checked, values].map(value => ({ value: value ?? null }))));
    }
    const node = bound.get(ref);
    const read = async index => {
      let state;
      for (const pin of index === undefined ? pins : [pins[index]]) {
        state = await callOn(call, pin, 'function () { return this.read(); }');
        if (!state) changed();
      }
      if (action === 'key' && !state.focused) changed();
      return state;
    };
    if (fields) await remote(bound.get(fields[0].ref), prepareFields, fields.slice(1).map(f => ({ objectId: bound.get(f.ref) })));
    if (action === 'type' && !await callOn(call, node, String(editField), 'probe', step.text, !!step.clear)) refuse();
    if (action === 'choose' && !['closed','open','listbox'].includes(
      await callOn(call, node, String(findOption), 'open', step.option.trim()))) refuse();
    return { node, read };
  }
  let active;
  try {
    await call('DOM.enable', {});
    const prepared = [];
    for (const step of steps) prepared.push(await prepare(step));
    for (const [i, step] of steps.entries()) {
      const { action } = step;
      const { read, node, history } = prepared[i];
      const item = active = items[i];
      const onDispatch = () => {
        item.status = 'unknown';
        item.dispatched = true;
        options.onDispatch?.();
      };
      await checkRef();
      const state = await read?.();
      const verifyStep = async () => {
        const current = await read();
        if (action === 'check' && current.matched) changed();
      };
      if (action === 'check') {
        if (!state.matched) {
          await clickElement({ refCall: call, release: page.release, signal, onDispatch }, node, { verify: verifyStep });
          if (!(await read()).matched) changed();
        }
      } else if (prepared[i].editor) {
        const before = step.waitFor && await options.checkPage();
        await replaceEditor({ refCall: call, writeRef: (m,p) => call(m,p,undefined,onDispatch),
          objectId: node, text: step.text, editor: prepared[i].editor, settle: async result => {
            if (before) await waitForCondition({ call, currentPage: options.checkPage, before,
              waitFor: step.waitFor, deadline: Date.now() + (step.waitFor.timeoutMs ?? 5000), signal,
              isUrlAuthorized: options.isUrlAuthorized });
            else await settleAfterAction(call, await rootFrame(call), options.timeouts.navigationMs, signal, options.isUrlAuthorized);
            return result;
          } });
      } else if (action === 'type') {
        const before = step.waitFor && await options.checkPage();
        const input = [step.text, !!step.clear];
        const kind = await callOn(call, node, String(editField), 'probe', ...input);
        if (!kind) changed();
        const editor = await remote(node, editField, ['prepare', ...input].map(value => ({ value })), onDispatch);
        if (kind === 'insert' && step.text) {
          if (!await callOn(call, editor, 'function () { return this.ready(); }')) changed();
          await call('Input.insertText', { text: step.text }, undefined, onDispatch);
        }
        if (before) await waitForCondition({ call, currentPage: options.checkPage, before,
          waitFor: step.waitFor, deadline: Date.now() + (step.waitFor.timeoutMs ?? 5000), signal,
          isUrlAuthorized: options.isUrlAuthorized });
        if (!await callOn(call, editor, 'function () { return this.verify(); }')) changed();
      } else {
        // Recheck the old document directly before navigation. Its replacement
        // is expected during the subsequent read-only load wait.
        const navigate = (method, ...args) => ['Page.navigate','Page.navigateToHistoryEntry','Page.reload'].includes(method)
          ? call(method, ...args) : page.call(method, ...args);
        await runChromeAct({ ...options, action, args: step, onDispatch, verifyStep, verifyField: read, signal, history },
          { ...page, call: navigate, refCall: call });
        if (action === 'select' && !(await read()).matched) changed();
      }
      if (!['navigate','back','forward','reload'].includes(action)) await checkRef();
      if (signal.aborted) throw new ChromeBridgeError('CANCELLED', 'Batch stopped.');
      item.status = ['check','type','choose','fill','select'].includes(action)
        ? (item.dispatched ? 'verified' : 'skipped') : 'completed';
      await options.onBatchProgress(receipt());
    }
    return { plan: true, batch: receipt(), ...(prepared.some(step => step.editor) && { editorVerified: true }) };
  } catch (error) {
    if (active?.status === 'unattempted') active.status = 'failed';
    if (active && ['failed', 'unknown'].includes(active.status)) await options.onBatchProgress(receipt()).catch(() => {});
    if (deadline.aborted && !options.signal?.aborted) throw new ChromeBridgeError('TIMEOUT', 'Batch deadline expired.');
    throw error;
  } finally {
    await page.releaseGroup(objectGroup).catch(() => {});
  }
}

async function documentHref(call) {
  try {
    const payload = await call('Runtime.evaluate', {
      expression: 'location.href',
      returnByValue: true,
    });
    const value = payload?.result?.value;
    return typeof value === 'string' ? value : null;
  } catch (error) {
    if (FATAL_PROBE_ERRORS.has(error?.code)) throw error;
    return null;
  }
}

// Compare the URL and search in the same page evaluation. No page text
// crosses the bridge and a navigation between the probes fails closed.
async function pageContains(call, href, needle) {
  try {
    const payload = await call('Runtime.evaluate', {
      expression: `location.href === ${JSON.stringify(href)} && (() => {
        const needle = ${JSON.stringify(needle)};
        return document.title.includes(needle) || Boolean(document.body?.innerText.includes(needle));
      })()`,
      returnByValue: true,
    });
    return payload?.result?.value === true;
  } catch (error) {
    if (FATAL_PROBE_ERRORS.has(error?.code)) throw error;
    return false;
  }
}
