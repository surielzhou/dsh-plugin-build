/** Host-side implementation of the single-action `chrome_act` tool. */

import { ChromeBridgeError } from './errors.js';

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

const MUTATING_ACTIONS = new Set(['navigate', 'back', 'forward', 'reload', 'click', 'type', 'select', 'key']);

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
    if (!MODIFIER_BITS[lower]) throw new ChromeBridgeError('INVALID_ARGS', `Unknown modifier: ${raw}`);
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
  if (NAMED_KEYS[lower]) {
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
    if (frame) return { loaderId: frame.loaderId, url: frame.url };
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
  const cdp = send => async (method, params = {}, timeoutMs = timeouts.toolDefaultMs) => {
    const response = await send('cdp', { tabId, method, params }, { timeoutMs, signal });
    return response?.result;
  };
  const call = cdp(request);
  async function refCall(...args) {
    await checkRef();
    return call(...args);
  }
  return { call, refCall: checkRef ? refCall : call, release: cdp(releaseInput) };
}

async function resolveRefObject(call, refs, ref) {
  if (typeof ref !== 'string' || !refs || !refs.has(ref)) {
    throw new ChromeBridgeError('STALE_REF', `Ref ${String(ref)} is not from the current snapshot. Run chrome_snapshot again and use the new refs.`);
  }
  const entry = refs.get(ref);
  if (typeof entry.backendDOMNodeId !== 'number') {
    throw new ChromeBridgeError('STALE_REF', `Ref ${ref} has no resolvable DOM node. Run chrome_snapshot again.`);
  }
  await call('DOM.enable', {});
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
    const description = payload.exceptionDetails.exception?.description || payload.exceptionDetails.text || 'Page function failed';
    throw new ChromeBridgeError('ACTION_FAILED', description);
  }
  return payload?.result?.value;
}

async function actionErrorFromFunction(call, objectId, functionDeclaration, ...args) {
  const result = await callOn(call, objectId, functionDeclaration, ...args);
  if (result && typeof result === 'object' && typeof result.error === 'string') {
    throw new ChromeBridgeError(result.code || 'ACTION_FAILED', result.message || result.error);
  }
  return result;
}

export async function uploadToRef(options) {
  const { refs, ref, files, timeouts } = options;
  const { refCall } = await attachPage(options);
  // Bind the write to the resolved object in the original execution context.
  const { objectId } = await resolveRefObject(refCall, refs, ref);
  await refCall('DOM.setFileInputFiles', { files, objectId }, timeouts.actionMs);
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

/**
 * Run one chrome_act action. The Host binds options.request to the approved
 * connection and tab. options.checkRef rechecks options.refs against the
 * current document before each ref-dependent dispatch.
 */
export async function runChromeAct(options) {
  const { action, args, refs, timeouts, signal, isUrlAuthorized, checkRef, checkPage, checkTarget } = options;
  const { call, refCall, release } = await attachPage(options);
  const currentPage = checkPage ?? (() => rootFrame(call));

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
    const result = await call('Page.navigate', { url });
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
    checkTarget?.(destination.url);
    await call('Page.navigateToHistoryEntry', { entryId: destination.id });
    const after = await waitForNavigation(call, before, destination.url, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, url: after.url, title: after.title };
  }

  if (action === 'reload') {
    const before = await currentPage();
    await call('Page.reload', { ignoreCache: false });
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
    const modifiers = normalizeModifiers(args.modifiers);
    const mask = modifierMask(modifiers);
    const before = await rootFrame(call);
    await callOn(refCall, objectId, 'function () { if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" }); return true; }');
    await delay(120, signal);
    // The page can reload at the same URL while scrolling. Keep identity
    // checks outside the box-model catch so they never trigger a fallback.
    if (checkRef) await checkRef();
    let point = null;
    try {
      const box = await call('DOM.getBoxModel', { backendNodeId: refs.get(ref).backendDOMNodeId });
      const quad = box?.model?.border || box?.model?.content;
      if (Array.isArray(quad) && quad.length >= 8) {
        point = {
          x: Math.round((quad[0] + quad[2] + quad[4] + quad[6]) / 4),
          y: Math.round((quad[1] + quad[3] + quad[5] + quad[7]) / 4),
        };
      }
    } catch {
      point = null;
    }
    if (!point) {
      const rect = await callOn(refCall, objectId, 'function () { const r = this.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }');
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        throw new ChromeBridgeError('ACTION_FAILED', `Ref ${ref} has no visible box to click.`);
      }
      point = { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    }
    const buttonsBit = button === 'left' ? 1 : button === 'right' ? 2 : 4;
    await refCall('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y, modifiers: mask });
    for (let count = 1; count <= clickCount; count += 1) {
      // A hover or a previous click may navigate. Keep press/release paired.
      await refCall('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button, buttons: buttonsBit, clickCount: count, modifiers: mask });
      await release('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button, buttons: 0, clickCount: count, modifiers: mask });
    }
    const state = await settleAfterAction(call, before, timeouts.navigationMs, signal, isUrlAuthorized);
    return { ok: true, action, button, clickCount, url: state?.url, title: state?.title };
  }

  if (action === 'type') {
    const ref = typeof args.ref === 'string' ? args.ref : '';
    const text = typeof args.text === 'string' ? args.text : '';
    const { objectId } = await resolveRefObject(refCall, refs, ref);
    const before = await rootFrame(call);
    await actionErrorFromFunction(refCall, objectId, `
      function (clear) {
        if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" });
        if (typeof this.focus === "function") this.focus();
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
    if (text.length > 0) {
      // Focus and change handlers may have navigated before text insertion.
      await refCall('Input.insertText', { text });
    }
    await settleAfterAction(call, before, 3000, signal, isUrlAuthorized);
    return { ok: true, action, typed: text.length, cleared: args.clear === true };
  }

  if (action === 'select') {
    const ref = typeof args.ref === 'string' ? args.ref : '';
    const values = Array.isArray(args.values) ? args.values.map((value) => String(value)) : [];
    if (values.length === 0) throw new ChromeBridgeError('INVALID_ARGS', 'select requires a non-empty values array');
    const { objectId } = await resolveRefObject(refCall, refs, ref);
    const result = await actionErrorFromFunction(refCall, objectId, `
      function (values) {
        if (!(this instanceof HTMLSelectElement)) return { error: "NOT_A_SELECT", message: "The referenced element is not a <select>" };
        const wanted = new Set(values);
        const options = Array.from(this.options);
        const matched = options.filter((opt) => wanted.has(opt.value) || wanted.has((opt.textContent || "").trim()));
        for (const value of values) {
          if (!matched.some((opt) => opt.value === value || (opt.textContent || "").trim() === value)) {
            return { error: "OPTION_NOT_FOUND", message: "Select option not found: " + value };
          }
        }
        for (const opt of options) opt.selected = false;
        for (const opt of matched) opt.selected = true;
        this.dispatchEvent(new Event("input", { bubbles: true }));
        this.dispatchEvent(new Event("change", { bubbles: true }));
        return { selected: Array.from(this.selectedOptions || []).map((opt) => opt.value) };
      }
    `, values);
    return { ok: true, action, selected: result.selected || [] };
  }

  if (action === 'scroll') {
    const dx = Number.isFinite(args.deltaX) ? Math.max(-10000, Math.min(10000, args.deltaX)) : 0;
    const dy = Number.isFinite(args.deltaY) ? Math.max(-10000, Math.min(10000, args.deltaY)) : 0;
    if (typeof args.ref === 'string' && args.ref.length > 0) {
      const { objectId } = await resolveRefObject(refCall, refs, args.ref);
      await callOn(refCall, objectId, 'function () { if (typeof this.scrollIntoView === "function") this.scrollIntoView({ block: "center", inline: "center" }); return true; }');
    }
    if (dx !== 0 || dy !== 0 || typeof args.ref !== 'string' || args.ref.length === 0) {
      const scrollY = dx === 0 && dy === 0 ? 600 : dy;
      if (!checkRef) await checkPage?.();
      const payload = await refCall('Runtime.evaluate', {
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
    const base = {
      modifiers: descriptor.mask,
      key: descriptor.key,
      code: descriptor.code,
      windowsVirtualKeyCode: descriptor.vk,
      nativeVirtualKeyCode: descriptor.vk,
    };
    if (descriptor.text !== undefined) {
      await call('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: descriptor.text, unmodifiedText: descriptor.text });
    } else {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    }
    await release('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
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
