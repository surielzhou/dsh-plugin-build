/** Host-side implementation of the `chrome_act` tool. */

import { randomUUID } from 'node:crypto';
import { ChromeBridgeError } from './errors.js';
import { checkTargets, batchFailure } from './check-targets.js';
import { probeEditor, replaceEditor } from './editor.js';
import { dispatchEdit, editField, editOptions, textActions } from './editable.js';
import { pinPanel, pinTarget } from './plan-targets.js';
import { findOption, prepareFields, chooseOption, fillFailure, fillFields, hitTest, poll, validateFormArgs, validateSelector, waitForCondition } from './form-actions.js';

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

const MUTATING_ACTIONS = new Set(['navigate', 'back', 'forward', 'reload', 'click', ...textActions, 'select', 'key', 'choose', 'fill', 'batch', 'point', 'drag']);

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
  const release = async (method, params, interrupted = false) => {
    // A release over the pressed button can submit a form. Pointer capture can still deliver it.
    if ((interrupted || signal?.aborted) && params.type === 'mouseReleased') params = { ...params, x: -1, y: -1 };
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
    if (sent && ['TIMEOUT','CANCELLED'].includes(error?.code)) await release(method, up, true).catch(() => {});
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
async function clickElement({ refCall, release, signal, onDispatch, onReadyWait }, objectId, {
  button = 'left', clickCount = 1, mask = 0, verify,
} = {}) {
  await callOn(refCall, objectId, 'function () { if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" }); }');
  const point = await stablePoint(refCall, objectId, signal);
  let pressed = 0;
  let bounds;
  let pin, waiting;
  async function checkHit() {
    await verify?.();
    if (pin && !await callOn(refCall,pin,'function () { return this.verify(); }')) {
      throw new ChromeBridgeError('STALE_REF','Control changed during readiness check.');
    }
    const result = await callOn(refCall, objectId, String(hitTest), point.x, point.y, !bounds);
    if (result?.stale) throw new ChromeBridgeError('STALE_REF', 'Target detached or in a different frame.');
    if (result?.disabled) throw new ChromeBridgeError('INVALID_ACTION', 'Target is disabled.');
    if (waiting && (result?.point || result?.bounds?.some((v,i) => Math.abs(v - waiting[i]) > 1))) {
      throw new ChromeBridgeError('OBSCURED','Target moved while covered. No press was sent.');
    }
    if (!bounds && result?.waiting) {
      waiting = result.bounds;
      return false;
    }
    if (result?.ok !== true) {
      const role = /^[a-z-]{1,24}$/.test(result?.role ?? '') ? result.role : 'another element';
      throw new ChromeBridgeError('OBSCURED', `Target is covered by ${role}. Presses sent: ${pressed}. Inspect the page before acting.`);
    }
    if (bounds && bounds.some((value, i) => Math.abs(value - result.bounds[i]) > 1)) {
      throw new ChromeBridgeError('OBSCURED', `Target moved after scrolling. Presses sent: ${pressed}. Check the current layout.`);
    }
    if (!bounds && result.point) Object.assign(point, result.point);
    bounds = result.bounds;
    return true;
  }
  const buttonsBit = button === 'left' ? 1 : button === 'right' ? 2 : 4;
  try {
    if (!await checkHit()) {
      const start = Date.now();
      const response = await refCall('Runtime.callFunctionOn', {
        objectId, functionDeclaration:String(pinTarget), arguments:[{value:'click'}],
      });
      pin = response?.result?.objectId;
      if (!pin || response.exceptionDetails) throw new ChromeBridgeError('OBSCURED','Cannot verify covered target. No press was sent.');
      try {
        await poll(checkHit, start + 500, signal);
      } catch (error) {
        if (error.code !== 'TIMEOUT' || Date.now() < start + 500) throw error;
        throw new ChromeBridgeError('OBSCURED','Loading mask still present or readiness unknown. No press was sent.');
      } finally {
        onReadyWait?.(Date.now()-start);
      }
    }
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
  } finally {
    if (pin) await refCall('Runtime.releaseObject',{objectId:pin}).catch(()=>{});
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

  const pointer = { refCall, release, signal, onDispatch, onReadyWait:options.onReadyWait };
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
    if (args.waitFor || options.nextLocator) return finish({ button, clickCount }, before);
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
          deadline: Date.now() + timeouts.navigationMs, onDispatch, onReadback: options.onReadback, verifyField: options.verifyField, requirements:options.requirements, onPart:options.onPart });
      } else {
        const { objectId } = await resolve(args.ref);
        result = await chooseOption({ call: grouped, objectId, option: args.option, signal, onReadback: options.onReadback,
          retainProof: options.retainProof, onPart:options.onPart,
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

  if (textActions.has(action)) {
    if (action !== 'focus' && action !== 'replaceText' && typeof args.text !== 'string') {
      throw new ChromeBridgeError('INVALID_ARGS', 'No write sent. Provide text explicitly.');
    }
    const {prepared, selections} = options;
    const input = editOptions(args, !prepared);
    const { text, clear } = input;
    const objectGroup = options.objectGroup ?? 'edit-' + randomUUID();
    let verify;
    try {
      const resolve = (method, params) => refCall(method, method === 'DOM.resolveNode' ? { ...params, objectGroup } : params);
      const objectId = prepared?.node ?? (await resolveRefObject(resolve, refs, args.ref)).objectId;
      const before = !prepared || args.waitFor || prepared.editor ? await rootFrame(call) : null;
      if (!prepared) {
        const safe = await callOn(refCall, objectId, String(canType), !!args.pressEnter, false);
        if (safe === 'non-text') throw new ChromeBridgeError('INVALID_ACTION', 'No write sent. Use a text field for type.');
        if (safe !== true && !(action === 'setValue' && safe === 'native-date')) {
          throw new ChromeBridgeError('INVALID_ACTION', safe === 'native-date'
            ? 'No write sent. Use setValue for a complete native date/time value.'
            : 'No write sent. pressEnter requires a standalone text/search input without form or option selection. Refresh refs with chrome_snapshot. For text entry alone omit pressEnter.');
        }
      }
      const editor = prepared ? prepared.editor : await probeEditor({ refCall, objectId, objectGroup, action });
      if (editor) {
        if (!clear) throw new ChromeBridgeError('INVALID_ACTION', 'No write sent. Use setValue for a complete editor document.');
        return await replaceEditor({ refCall, writeRef, text, editor, requirements: options.requirements, settle: async result => {
          if (!args.waitFor) await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
          return finish(result, before);
        } });
      }
      const edit = await dispatchEdit({ call: refCall, objectId, objectGroup, input, onDispatch, requirements:options.requirements,
        prior:action === 'paste' && selections?.get(objectId), onPrepared: read => { verify = read; } });
      if (action === 'selectText') selections?.set(objectId,edit.handle);
      else selections?.delete(objectId);
      if (args.pressEnter) {
        await edit.verify();
        const safe = await callOn(refCall, objectId, String(canType), true, true, text, clear);
        if (safe !== true) throw new ChromeBridgeError('INVALID_ACTION', 'Text may have changed. Enter was not sent. Read back the field before another action.');
        await options.onPart?.('edit',1);
        await sendKey(refCall, release, keyDescriptor('Enter'), onDispatch);
      }
      options.onReadback?.();
      if (!prepared && !args.waitFor && action !== 'focus' && action !== 'selectText') {
        await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
      }
      const result = action === 'focus' ? { focused: true }
        : action === 'selectText' ? { selectionLength: args.selectionType && args.selectionType !== 'select' ? 0 : text.length }
        : { typed: text.length, cleared: clear, ...(args.pressEnter && { pressedEnter: true }) };
      const settled = await finish(result, before);
      if (!args.pressEnter) await edit.verify();
      return { ...settled, verified: true, ...(edit.range && {localRange:true}) };
    } catch (error) {
      // A readback confirms the value only. It cannot attribute a write or confirm Enter.
      if (verify && error.code === 'TIMEOUT' && !signal?.aborted && !['focus','selectText'].includes(action)) {
        try { await verify(); error.valueMatched = true; } catch {}
      }
      throw error;
    } finally {
      if (!prepared) await releaseGroup(objectGroup).catch(() => {});
    }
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
        const expected = matched.map(opt => opt.value);
        for (const opt of options) opt.selected = false;
        for (const opt of matched) opt.selected = true;
        this.dispatchEvent(new Event("input", { bubbles: true }));
        this.dispatchEvent(new Event("change", { bubbles: true }));
        const selected = Array.from(this.selectedOptions);
        if (!this.isConnected || selected.length !== matched.length || selected.some((opt, i) => opt !== matched[i] || opt.value !== expected[i])) {
          return { error: "SELECTION_CHANGED" };
        }
        return { selected: selected.map(opt => opt.value) };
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
    return finish({ selected: result.selected, verified: true }, before);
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
    options.onReadback?.();
    if (args.waitFor || options.nextLocator) return finish({ key: descriptor.key }, before);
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


// One attachment and queue slot. All supplied refs are pinned before input.
// No step is retried, including on an uncertain transport failure.
async function runPlan(options, page) {
  const { args: { steps }, batchDeadline, checkRef, checkTarget } = options;
  const refs = new Map(options.refs);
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
  // A locator only describes a control an earlier action will expose. Never
  // substitute another element for an existing ref or publish a synthetic ref.
  let root;
  const panels = new Map();
  async function locate({role, name, openedBy}, prerequisites) {
    const wait = !!prerequisites;
    const until = Math.min(batchDeadline, Date.now() + 2500);
    do {
      if (wait) await joint(prerequisites);
      let scope = {nodeId:root};
      if (openedBy) {
        const result = await call('Runtime.callFunctionOn', {
          objectId:panels.get(openedBy), functionDeclaration:'function () { return this.region(true); }',
        });
        if (result?.exceptionDetails || result?.result?.value === false) changed();
        if (!result?.result?.objectId) {
          if (!wait) changed();
          await delay(100,signal);
          continue;
        }
        scope = {objectId:result.result.objectId};
      }
      const { nodes } = await call('Accessibility.queryAXTree', {
        ...scope, accessibleName: name, role,
      }, Math.max(1, until - Date.now()));
      if (!Array.isArray(nodes)) refuse();
      const choices = nodes.filter(n => !n.ignored && n.role?.value === role && n.name?.value === name);
      if (choices.length > 1) refuse();
      if (choices.length) {
        const node = choices[0];
        if (!Number.isInteger(node.backendDOMNodeId) ||
          node.properties?.some(p => p.name === 'disabled' && p.value?.value)) refuse();
        return node.backendDOMNodeId;
      }
      if (!wait) return;
      await delay(100, signal);
    } while (Date.now() < until);
    throw new ChromeBridgeError('TIMEOUT', 'The planned control did not appear. Inspect the page and earlier steps.');
  }
  async function resolve(ref) {
    if (!bound.has(ref)) bound.set(ref, (await resolveRefObject(call, refs, ref, false)).objectId);
    return bound.get(ref);
  }
  // Keep projections and checks on their original document. No field value leaves Chrome.
  const projected = new Map(), producers = new Map();
  const proof = objectId => ({objectId});
  const family = ref => refs.get(ref)?.backendDOMNodeId;
  async function project(node, id, input) {
    const prior = projected.get(family(id));
    const handle = await remote(node, editField, [{value:'plan'},{value:input},...(prior ? [proof(prior)] : [])]);
    if (input.action !== 'focus') projected.set(family(id),handle);
    return handle;
  }
  async function joint(handles) {
    if (!handles.length) return;
    const result = await call('Runtime.callFunctionOn',{
      objectId:handles[0],arguments:handles.slice(1).map(proof),returnByValue:true,
      functionDeclaration:'function (...others) { return [this,...others].every(p => p.verify() === true); }',
    });
    if (result?.exceptionDetails || result?.result?.value !== true) changed();
  }
  async function prepare(step) {
    const { action, ref, checked, values, fields } = step;
    if (action === 'back' || action === 'forward') {
      const entry = historyEntry(await call('Page.getNavigationHistory', {}), action);
      if (!entry) refuse();
      checkTarget(entry.url);
      return { history: entry };
    }
    if (textActions.has(action)) {
      const node = await resolve(ref);
      const editor = await probeEditor({ refCall: call, objectId: node, objectGroup, action });
      if (editor && !editOptions(step).clear) refuse();
      if (editor) return { node, editor, goals:new Map([[family(ref),[editor]]]) };
    }
    const pins = [];
    for (const id of fields?.map(f => f.ref) ?? (ref ? [ref] : [])) {
      const node = await resolve(id);
      pins.push(await remote(node, pinTarget, [action, checked, values].map(value => ({ value: value ?? null }))));
    }
    const node = bound.get(ref);
    const goals = new Map();
    const edits = [];
    if (textActions.has(action) || fields) {
      for (const [i, field] of (fields ?? [step]).entries()) {
        const input = fields ? editOptions({...field,action:'type',clear:field.clear !== false}) : editOptions(step);
        const projection = await project(bound.get(field.ref),field.ref,input);
        edits.push(projection);
        if (!['focus','selectText'].includes(action)) goals.set(family(field.ref),[pins[i],projection]);
      }
    } else if (['check','select','choose'].includes(action)) {
      goals.set(family(ref),pins);
      producers.set(family(ref),{checked,pin:pins[0]});
    }
    const read = async (index, afterOpen = false) => {
      if (step.locator && await locate(step.locator) !== refs.get(ref).backendDOMNodeId) changed();
      if (step.locator?.openedBy) {
        const opener = step.locator.openedBy;
        if (!await callOnPanel(panels.get(opener),node)) changed();
        await prepared[opener-1].read(undefined, true);
      }
      let state;
      for (const pin of index === undefined ? pins : [pins[index]]) {
        state = await callOn(call, pin, 'function (afterOpen) { return this.read(afterOpen); }', afterOpen);
        if (!state) changed();
      }
      if (action === 'key' && !state.focused) changed();
      return state;
    };
    if (fields) await remote(bound.get(fields[0].ref), prepareFields, fields.slice(1).map(f => ({ objectId: bound.get(f.ref) })));
    if (action === 'key' && !projected.has(family(ref)) && !steps.slice(0,steps.indexOf(step)).some(s=>s.ref===ref && ['focus','click'].includes(s.action))
        && !(await callOn(call,pins[0],'function () { return this.read(); }'))?.focused) refuse();
    if (action === 'choose' && !['closed','open','listbox'].includes(
      await callOn(call, node, String(findOption), 'open', step.option.trim()))) refuse();
    return { node, read, goals, edits };
  }
  async function callOnPanel(panel,node) {
    const result = await call('Runtime.callFunctionOn',{objectId:panel,arguments:[proof(node)],returnByValue:true,
      functionDeclaration:'function (target) { return this.region(true,target); }'});
    return result?.result?.value === true;
  }
  async function conditionPin(condition) {
    const {ref,checked,values,value} = condition;
    const node = await resolve(ref);
    if (value !== undefined && await probeEditor({refCall:call,objectId:node,objectGroup})) refuse();
    const kind = values ? 'select' : value !== undefined ? 'value' : 'check';
    const pin = await remote(node,pinTarget,[kind,checked,values,condition].map(v=>({value:v??null})));
    const previous = projected.get(family(ref));
    if (previous && value !== undefined) {
      if (!await callOn(call,previous,'function (v) { return this.expected === v; }',value)) refuse();
    } else {
      const prior = producers.get(family(ref));
      if (!prior) await joint([pin]);
      else if (kind === 'check' ? prior.checked !== checked : kind !== 'select' ||
        !await callOn(call,prior.pin,'function (v) { return this.matches(v); }',values)) refuse();
    }
    return pin;
  }
  const selections = new Map();
  const prepared = [], conditions = [], final = new Map(), metConditions = [];
  let active;
  try {
    await call('DOM.enable', {});
    for (const step of steps) {
      if (step.waitFor?.selector) await validateSelector(call, step.waitFor.selector);
      const checks = [];
      for (const condition of step.requires ?? []) {
        checks.push(typeof condition === 'number' ? condition-1 : await conditionPin(condition));
      }
      conditions.push(checks);
      if (step.locator) {
        const opener = step.locator.openedBy;
        if (opener) {
          if (!panels.has(opener)) panels.set(opener,await remote(prepared[opener-1].node,pinPanel,[]));
        } else {
          root ??= (await call('DOM.getDocument', { depth: 0 })).root?.nodeId;
          if (!root || await locate(step.locator)) refuse();
        }
      }
      prepared.push(step.locator ? null : await prepare(step));
    }
    for (const [i, requested] of steps.entries()) {
      const item = active = items[i];
      let step = requested;
      const requirements = conditions[i].flatMap(c => typeof c === 'number' ? [...prepared[c].goals.values()].flat() : [c]);
      if (step.locator) {
        const backendDOMNodeId = await locate(step.locator, requirements);
        step = { ...step, ref: '@' + i };
        refs.set(step.ref, { backendDOMNodeId });
        prepared[i] = await prepare(step);
      }
      const { action } = step;
      const { read, node, history, goals, edits } = prepared[i];
      const checkInputs = async index => {
        await joint(requirements);
        if (edits?.[index] && !await callOn(call,edits[index],'function () { return this.ready(); }')) changed();
      };
      const onDispatch = () => {
        item.status = 'unknown';
        item.dispatched = true;
        options.onDispatch?.();
      };
      await checkRef();
      const state = await read?.();
      await checkInputs(0);
      const navigating = ['navigate','back','forward','reload'].includes(action);
      if (navigating) await joint([...final.values()].flat());
      const verifyStep = async () => {
        const current = await read();
        if (panels.has(i+1) && !await callOn(call,panels.get(i+1),'function () { return this.region(false); }')) changed();
        await joint(requirements);
        if (action === 'check' && current.matched) changed();
      };
      if (action === 'check') {
        if (!state.matched) {
          await clickElement({ refCall: call, release: page.release, signal, onDispatch, onReadyWait:options.onReadyWait }, node, { verify: verifyStep });
          if (!(await read()).matched) changed();
        }
      } else {
        // Recheck the old document directly before navigation. Its replacement
        // is expected during the subsequent read-only load wait.
        const navigate = (method, ...args) => ['Page.navigate','Page.navigateToHistoryEntry','Page.reload'].includes(method)
          ? call(method, ...args) : page.call(method, ...args);
        // The next locator already polls in the pinned document. Do not
        // sleep for navigation before looking for that explicit condition.
        const {requires, ...args} = step;
        const result = await runChromeAct({ ...options, refs, action, args, onDispatch, verifyStep, requirements,
          verifyField: async index => { await read(index); await checkInputs(index); },
          retainProof: handle => { if (!handle) changed(); goals.get(family(step.ref)).push(handle); },
          onPart:(kind,index) => options.onPart?.(kind,index,i+1),
          prepared:prepared[i], objectGroup, selections, signal, history, nextLocator: steps[i + 1]?.locator },
          { ...page, call: navigate, refCall: call });
        if (result.localRange) prepared[i].localRange = true;
        if (result.settled || result.matched) metConditions.push(i+1);
        if (action === 'select' && !(await read()).matched) changed();
      }
      if (!navigating) await checkRef();
      for (const [id,handles] of goals ?? []) final.set(id,handles);
      if (i === steps.length-1 && !navigating) {
        const temporary = ['focus','selectText'].includes(action) ? edits : [];
        await joint([...final.values()].flat().concat(temporary));
      }
      if (signal.aborted) throw new ChromeBridgeError('CANCELLED', 'Batch stopped.');
      item.status = textActions.has(action) || ['check','choose','fill','select'].includes(action)
        ? (item.dispatched ? 'verified' : 'skipped') : 'completed';
      await options.onBatchProgress(receipt());
    }
    // A completed final check may have no persistent assertions. Report
    // only proofs still in the final set, with original 1-based indices.
    const verifiedGoals = [];
    for (const [i, preparedStep] of prepared.entries()) {
      const {action,fields} = steps[i];
      let field = 0;
      for (const [id,handles] of preparedStep.goals ?? []) {
        field++;
        if (final.get(id) !== handles) continue;
        const scope = preparedStep.editor ? 'document' : preparedStep.localRange ? 'range' :
          action === 'check' ? 'checked' : ['choose','select'].includes(action) ? 'selection' : 'value';
        verifiedGoals.push({step:i+1, ...(fields && {field}), scope});
      }
    }
    const last = steps.at(-1).action;
    if (['focus','selectText'].includes(last)) verifiedGoals.push({step:steps.length,scope:last});
    return { plan:true, finalVerified:true, verifiedGoals, metConditions, batch:receipt(),
      ...(prepared.some(step => step.editor) && {editorVerified:true}) };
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
