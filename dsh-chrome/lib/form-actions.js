/** Bounded form actions. DOM helpers below run on the resolved element via CDP. */
import { setTimeout as sleep } from 'node:timers/promises';
import { ChromeBridgeError } from './errors.js';

function invalid(message) {
  throw new ChromeBridgeError('INVALID_ARGS', message);
}

function checkKeys(value, allowed, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) {
    invalid(`No write sent. Invalid ${label}. Allowed keys are ${allowed.join(', ')}.`);
  }
}

export function validateFormArgs(args) {
  const { action, waitFor, pressEnter, option, fields, text, ref, prefix, suffix, selectionType } = args;
  if (args.expectedSelection !== undefined && (action !== 'paste' ||
    typeof args.expectedSelection !== 'string' || args.expectedSelection.length > 2048)) {
    invalid('Only paste accepts expectedSelection, at most 2048 characters.');
  }
  const replace = action === 'replaceText';
  if (!replace && (args.oldText !== undefined || args.newText !== undefined)) invalid('Only replaceText accepts oldText and newText.');
  if (replace || ['focus', 'setValue', 'selectText', 'paste'].includes(action)) {
    const allowed = ['action', 'ref', 'tabId', 'observe'];
    if (replace) {
      allowed.push('oldText', 'newText', 'waitFor');
      if ([args.oldText, args.newText].some(s => typeof s !== 'string' || !s.length || s.length > 2048)) {
        invalid('For replaceText provide oldText and newText of 1–2048 characters each.');
      }
    } else if (action !== 'focus') {
      allowed.push('text');
      if (typeof text !== 'string' || (action !== 'setValue' && !text.length)) invalid('Supply text for this editing action.');
    }
    if (action === 'paste' || action === 'setValue') allowed.push('waitFor');
    if (action === 'paste') allowed.push('expectedSelection');
    if (replace || action === 'selectText') {
      allowed.push('prefix', 'suffix');
      if (!replace) allowed.push('selectionType');
      if ([prefix, suffix].some(s => s !== undefined && (typeof s !== 'string' || s.length > 2048))
        || (selectionType !== undefined && !['select', 'before', 'after'].includes(selectionType))) invalid('Invalid selection context or mode.');
    }
    checkKeys(args, allowed, action);
  } else if (prefix !== undefined || suffix !== undefined || selectionType !== undefined) {
    invalid('Use selectText for selections or replaceText with prefix/suffix for a unique match.');
  }
  if (waitFor !== undefined) {
    if (!['click', 'type', 'setValue', 'replaceText', 'paste', 'key', 'select', 'choose', 'fill'].includes(action)) invalid('This action does not support waitFor.');
    checkKeys(waitFor, ['text', 'selector', 'quiet', 'timeoutMs'], 'waitFor');
    if (['text', 'selector', 'quiet'].filter(k => waitFor[k] !== undefined).length !== 1) {
      invalid('waitFor requires exactly one of text, selector or quiet.');
    }
    for (const key of ['text', 'selector']) {
      if (waitFor[key] !== undefined && (typeof waitFor[key] !== 'string' || !waitFor[key].trim() || waitFor[key].length > 2048)) {
        invalid(`waitFor.${key} requires a non-empty string of at most 2048 characters.`);
      }
    }
    for (const [key, max] of [['quiet', 5000], ['timeoutMs', 60000]]) {
      const ms = waitFor[key];
      if (ms !== undefined && (!Number.isInteger(ms) || ms < 1 || ms > max)) invalid(`waitFor.${key} must be 1–${max} ms.`);
    }
    if (waitFor.quiet >= (waitFor.timeoutMs ?? 5000)) invalid('quiet must be shorter than timeoutMs.');
  }
  if (pressEnter !== undefined && (action !== 'type' || typeof pressEnter !== 'boolean' || typeof text !== 'string')) {
    invalid('No write sent. Only type with text supports boolean pressEnter. Omit pressEnter unless a standalone text/search input is confirmed.');
  }
  if (action === 'choose') {
    if (typeof option !== 'string' || !option.trim() || option.length > 512) invalid('No write sent. For an associated ARIA list use choose with exact option text (1–512 characters). For a native select use select with values.');
  } else if (option !== undefined) invalid('No write sent. Only choose accepts option. Use values for native select.');
  if (action === 'fill') {
    if (ref !== undefined || !Array.isArray(fields) || fields.length < 1 || fields.length > 10) {
      invalid('No write sent. For one input use type with ref and text. For fill pass 1–10 text fields of one form with fields[].ref and fields[].text, no top-level ref.');
    }
    const seen = new Set();
    for (const field of fields) {
      checkKeys(field, ['ref', 'text', 'clear'], 'field');
      if (typeof field.ref !== 'string' || !/^e\d+$/.test(field.ref) || seen.has(field.ref)
        || typeof field.text !== 'string' || (field.clear !== undefined && typeof field.clear !== 'boolean')) {
        invalid('No write sent. Each field requires a unique ref, text and an optional clear boolean.');
      }
      seen.add(field.ref);
    }
  } else if (fields !== undefined) invalid('No write sent. Only fill accepts fields. For one input use type with ref and text.');
}

function timeoutError() {
  return new ChromeBridgeError('TIMEOUT', 'Condition not confirmed. Recheck the page with a read.', { retryable: true });
}

function remaining(deadline, signal) {
  if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled.');
  const left = deadline - Date.now();
  if (left <= 0) throw timeoutError();
  return left;
}

// Only race read-only probes. The document/authorization checks may use a
// longer bridge timeout than the caller's condition budget. A late probe
// cannot trigger another press or a follow-up read.
function readWithin(read, deadline, signal) {
  const left = remaining(deadline, signal);
  let timer;
  let aborted;
  const stopped = new Promise((_, reject) => {
    timer = setTimeout(() => reject(timeoutError()), left);
    aborted = () => reject(new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled.'));
    signal?.addEventListener('abort', aborted, { once: true });
  });
  return Promise.race([stopped, Promise.resolve().then(read)]).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', aborted);
  });
}

export async function poll(read, deadline, signal) {
  for (;;) {
    const result = await readWithin(read, deadline, signal);
    const left = remaining(deadline, signal);
    if (result) return result;
    try {
      await sleep(Math.min(100, left), null, { signal });
    } catch (error) {
      if (!signal?.aborted) throw error;
      throw new ChromeBridgeError('CANCELLED', 'Chrome action was cancelled.');
    }
  }
}

// Reject malformed selectors before the first mutation. Parse against an
// empty fragment so the check doesn't read page content.
export async function validateSelector(call, selector) {
  const result = await call('Runtime.evaluate', {
    expression: `(() => { try { document.createDocumentFragment().querySelector(${JSON.stringify(selector)}); return true; } catch { return false; } })()`,
    returnByValue: true,
  });
  if (result?.result?.value !== true || result.exceptionDetails) invalid('Invalid waitFor selector.');
}

// Return a boolean only. Never transfer sampled page text to Host or compare it
// on a replacement URL. The observer disconnects even after a bridge timeout.
function testCondition(href, { text, selector, quiet }, timeout) {
  if (location.href !== href) return 'changed';
  if (text !== undefined) return Boolean(document.body?.innerText.includes(text));
  if (selector !== undefined) {
    try {
      return Array.from(document.querySelectorAll(selector)).some(node => node.getClientRects().length
        && getComputedStyle(node).visibility === 'visible');
    } catch {
      return 'invalid';
    }
  }
  return new Promise(resolve => {
    let timer;
    function finish(ok) {
      observer.disconnect();
      clearTimeout(timer);
      clearTimeout(limit);
      resolve(ok && location.href === href);
    }
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(() => finish(true), quiet);
    }
    const observer = new MutationObserver(reset);
    // A cancellation can stop the bridge before the page promise resolves.
    // Bound each observer independently, including on continuously busy pages.
    const limit = setTimeout(() => finish(false), Math.min(timeout, quiet + 250));
    observer.observe(document, { childList: true, attributes: true, characterData: true, subtree: true });
    reset();
  });
}

export async function waitForCondition({ call, currentPage, before, waitFor, deadline, signal, isUrlAuthorized }) {
  const href = before.url + (before.urlFragment ?? '');
  const verify = async () => {
    const frame = await currentPage();
    if (!frame.loaderId || frame.loaderId !== before.loaderId || frame.url + (frame.urlFragment ?? '') !== href) {
      throw new ChromeBridgeError('STALE_STATE', 'Document changed during waitFor. Check the new page.');
    }
    if (isUrlAuthorized && !isUrlAuthorized(href)) {
      throw new ChromeBridgeError('SITE_NOT_AUTHORIZED', 'Access changed during waitFor.');
    }
  };
  await poll(async () => {
    await verify();
    const left = remaining(deadline, signal);
    const response = await call('Runtime.evaluate', {
      expression: `(${testCondition})(${JSON.stringify(href)},${JSON.stringify(waitFor)},${left})`,
      awaitPromise: true, returnByValue: true,
    }, left);
    remaining(deadline, signal);
    if (response?.exceptionDetails) throw new ChromeBridgeError('ACTION_FAILED', 'waitFor condition failed.');
    const value = response?.result?.value;
    if (value === 'changed') throw new ChromeBridgeError('STALE_STATE', 'Document changed during waitFor.');
    if (value === 'invalid') invalid('Invalid waitFor selector. Recheck the page before another action.');
    if (value === true) await verify();
    return value === true;
  }, deadline, signal);
}

// Called on the actual resolved DOM node before hover and before every press.
export function hitTest(x, y, findVisiblePoint = false) {
  const target = this.nodeType === 3 ? this.parentElement : this;
  if (!target?.isConnected || target.ownerDocument !== document || window !== window.top) return { stale: true };
  if (target.closest(':disabled,[aria-disabled="true"],[inert],[hidden],[aria-hidden=true]')) return { disabled: true };
  let hit = document.elementFromPoint(x, y);
  while (hit?.shadowRoot?.elementFromPoint) {
    const child = hit.shadowRoot.elementFromPoint(x, y);
    if (!child || child === hit) break;
    hit = child;
  }
  const role = hit?.getAttribute('role') || hit?.localName;
  const independent = 'a[href],button,input,select,textarea,summary,[contenteditable]:not([contenteditable=false]),[role=button],[role=link],[role=option],[role=checkbox],[role=radio],[role=combobox],[role=switch],[role=menuitem]';
  // Follow the composed path through slots and open shadow roots. Stop at
  // an independent control before accepting an enclosing host as the hit.
  for (let node = hit; node; node = node.assignedSlot || node.parentElement || node.getRootNode?.().host) {
    if (node === target || (node.localName === 'label' && node.control === target)
      || (target.localName === 'label' && target.control === node)) {
      const rect = target.getBoundingClientRect();
      return { ok: true, bounds: [rect.left, rect.top, rect.width, rect.height] };
    }
    // Only the sole editing surface of a linked picker can receive its press.
    // Still walk the composed path so a button, link or slot can block it.
    if (node === hit && node.localName === 'input' && target.getAttribute('role') === 'combobox'
      && (target.getAttribute('aria-controls')?.trim() || target.getAttribute('aria-owns')?.trim()) && target.contains(node)
      && ['text', 'search'].includes(node.type) && !node.readOnly
      && [null, 'textbox', 'searchbox'].includes(node.getAttribute('role'))
      && !node.closest(':disabled,[aria-disabled=true],[aria-hidden=true],[inert],a[href],button,[list]')
      && !node.matches('[aria-controls],[aria-owns],[form]')
      && target.querySelectorAll('input:not([type=hidden]),textarea,[contenteditable]:not([contenteditable=false])').length === 1) continue;
    if (node.matches(independent) || (node.localName === 'label' && node.control)) break;
  }
  // A badge can cover the centre without covering the whole control.
  // Never move to another point after hover or bypass a nested control.
  if (findVisiblePoint && hit && !target.contains(hit) && !hit.closest(independent + ',iframe,[aria-modal=true],dialog,[role=dialog],[role=alertdialog]')
      && !document.querySelector('dialog[open],[aria-modal=true]')) {
    const rect = target.getBoundingClientRect();
    // Do not click around a loading mask. Recheck the original point.
    const busy = hit.closest('[aria-busy=true],[role=progressbar],progress');
    if (busy && !busy.contains(target) && !busy.querySelector(independent + ',iframe,[tabindex]') &&
        !busy.matches('[tabindex]') && hit.getRootNode() === document) {
      return { role, waiting:true, bounds:[rect.left, rect.top, rect.width, rect.height] };
    }
    if (busy) return { role };
    const left = Math.max(rect.left, 0), top = Math.max(rect.top, 0);
    const w = Math.min(innerWidth, rect.right) - left, h = Math.min(innerHeight, rect.bottom) - top;
    if (w >= 6 && h >= 6) {
      for (const [u,v] of [[.25,.5],[.75,.5],[.5,.25],[.5,.75],[.25,.25],[.75,.75],[.75,.25],[.25,.75]]) {
        const point = { x: left + u*w, y: top + v*h };
        const candidate = hitTest.call(this, point.x, point.y);
        if (candidate.ok) return { ...candidate, point };
      }
    }
  }
  return { role };
}

// Remote arguments are either fixed JSON values or previously resolved nodes.
// Never run code supplied by the caller or accept a page-provided error string.
async function invoke(call, objectId, fn, args, timeout, { remote = false, onSent } = {}) {
  const payload = await call('Runtime.callFunctionOn', {
    objectId, functionDeclaration: String(fn), arguments: args, returnByValue: !remote,
  }, timeout, onSent);
  if (!payload?.result || payload.exceptionDetails) throw new ChromeBridgeError('ACTION_FAILED', 'Could not verify form control.');
  return payload.result;
}

// Pin the exact option node. Re-evaluate ownership, visibility and uniqueness
// against the same combobox before sending a press, including after hover.
export function findOption(mode, wanted, expectedRole, pinned, before) {
  if (!this.isConnected || this.ownerDocument !== document || window !== window.top) return 'stale';
  const unsafe = node => {
    if (node.closest('a[href],:disabled,[aria-disabled=true],[inert]')) return true;
    // The DOM type property includes implicit submit on <button> with no
    // type attribute. A label or nested span can activate that button too.
    const control = node.closest('button,input') || node.closest('label')?.control;
    return control?.form && ['submit', 'image', 'reset'].includes(control.type);
  };
  const role = this.getAttribute('role');
  if (expectedRole && role !== expectedRole) return 'stale';
  const direct = role === 'listbox';
  if (this.localName === 'select') return 'native-select';
  if ((!direct && role !== 'combobox') || unsafe(this)) return 'unsupported';
  const label = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const visible = node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible'
    && !node.closest('[aria-hidden=true],[inert]');
  const lists = new Set();
  if (direct) {
    // A standalone listbox is already the scope. Never click its surface
    // to open it or follow a reference to a different list.
    lists.add(this);
  } else {
    for (const key of ['aria-controls', 'aria-owns']) {
      for (const id of (this.getAttribute(key) || '').split(/\s+/).filter(Boolean)) {
        const list = document.getElementById(id);
        if (list?.getAttribute('role') === 'listbox') lists.add(list);
      }
    }
  }
  const matches = [];
  for (const list of lists) {
    for (const item of list.querySelectorAll('[role=option]')) {
      if (item.closest('[role=listbox]') !== list || !visible(item)) continue;
      if (label(item.innerText || item.getAttribute('aria-label')) === wanted) matches.push(item);
    }
  }
  if (matches.length > 1) return 'ambiguous';
  const option = matches[0];
  const wrapped = !direct && this.localName !== 'input';
  const editors = wrapped ? this.querySelectorAll('input:not([type=hidden]),textarea,[contenteditable]:not([contenteditable=false])') : [];
  const editor = wrapped ? editors[0] : direct ? null : this;
  const search = editor && (editor.type === 'search' || editor.getAttribute('role') === 'searchbox'
    || [editor, this].some(node => ['list', 'both', 'inline'].includes(node.getAttribute('aria-autocomplete'))));
  const displayed = editor ? editors.length <= 1 && editor.localName === 'input' && ['text', 'search'].includes(editor.type)
    && visible(editor) && label(editor.value) === wanted : !direct && label(this.innerText) === wanted;
  // Read only labels inside passive wrappers. Do not include a chip's remove
  // button, a live status message, the filter input or an inline popup.
  const tags = () => {
    const labels = [];
    const walk = (node, depth) => {
      if (depth > 12) return false;
      for (const child of node.childNodes) {
        if (child.nodeType === 3 && depth) {
          const text = label(child.textContent);
          if (text) labels.push(text);
        } else if (child.nodeType === 1 && child.matches('span,div,ul,ol,li') && !child.hasAttribute('aria-live')
          && [null, 'list', 'listitem', 'group', 'presentation', 'none'].includes(child.getAttribute('role'))
          && !child.isContentEditable && visible(child) && child.checkVisibility({ checkOpacity: true })) {
          if (!walk(child, depth + 1)) return false;
        }
      }
      return true;
    };
    return walk(this, 0) ? labels : null;
  };
  if (mode === 'proof') return {verify: () => pinned
    ? findOption.call(this,'verify',wanted,expectedRole,pinned,before) === true
    : findOption.call(this,'find',wanted,expectedRole) === 'selected'};
  if (mode === 'verify') {
    // The search text may already equal the requested label. It cannot
    // prove that this option was actually selected. A virtual list can
    // also recycle the pinned DOM node for a different item after a click.
    if (pinned.isConnected && lists.has(pinned.closest('[role=listbox]'))
      && pinned.getAttribute('aria-selected') === 'true') {
      return label(pinned.innerText || pinned.getAttribute('aria-label')) === wanted ? true : 'stale';
    }
    if (before?.tags) {
      if (pinned.isConnected || ![null,'false'].includes(this.getAttribute('aria-expanded')) || option) return false;
      const after = tags();
      const expected = new Set([...before.tags, wanted]);
      return expected.size === before.tags.length + 1 && after?.length === expected.size
        && after.every(tag => expected.delete(tag));
    }
    if (before?.editor) {
      // A search field may merely echo the suggestion while the list closes.
      // A nested input needs a newly rendered display, or selection evidence
      // from the original option above. A true input combobox owns its value.
      if (before.search || search || before.displayed || !displayed) return false;
      return !wrapped || (!before.editor.isConnected && !pinned.isConnected && this.getAttribute('aria-expanded') === 'false');
    }
    return !before && !editor && displayed;
  }
  if (mode === 'open') {
    if (direct) return 'listbox';
    return this.getAttribute('aria-expanded') === 'true' || option ? 'open' : 'closed';
  }
  if (!option) return 'pending';
  if (unsafe(option)) return 'disabled';
  if (mode === 'check') {
    if (option !== pinned || option.getAttribute('aria-selected') === 'true') return 'stale';
    // Keep the pre-click labels inside this CDP object group, never in the response.
    if (!direct && option.closest('[role=listbox]').getAttribute('aria-multiselectable') === 'true') return { tags: tags() };
    if (editor) return { editor, search, displayed };
    return displayed ? 'same-label' : 'match';
  }
  if (option.getAttribute('aria-selected') === 'true') return 'selected';
  return option;
}

export async function chooseOption({ call, click, objectId, option, signal, onReadback, retainProof, onPart }) {
  const deadline = Date.now() + 5000;
  const wanted = option.trim().replace(/\s+/g, ' ');
  let pinned;
  let before;
  let expectedRole = null;
  async function inspect(mode) {
    const args = [{ value: mode }, { value: wanted }, { value: expectedRole }];
    if (pinned) args.push({ objectId: pinned }, before ?? { value: false });
    const result = await invoke(call, objectId, findOption, args, remaining(deadline, signal), { remote: true });
    switch (result.value) {
      case 'native-select': throw new ChromeBridgeError('INVALID_ACTION', 'No press sent. Native dropdown detected. Refresh refs with chrome_snapshot and use select with values.');
      case 'unsupported': throw new ChromeBridgeError('INVALID_ACTION',
        (mode === 'open' ? 'No press sent. ' : '') + 'choose requires an enabled ARIA combobox with an associated list or a listbox without a submit or navigation action. Inspect a fresh snapshot.');
      case 'disabled': throw new ChromeBridgeError('INVALID_ACTION', 'The matching option is disabled.');
      case 'ambiguous': throw new ChromeBridgeError('AMBIGUOUS_OPTION', 'More than one visible option matches. Inspect the list.');
      case 'stale': throw new ChromeBridgeError('STALE_REF', 'The combobox or option changed.');
      default: return result;
    }
  }
  async function wait(mode) {
    try {
      return await poll(async () => {
        const result = await inspect(mode);
        if (mode === 'verify') return result.value === true;
        return result.objectId || result.value === 'selected' ? result : null;
      }, deadline, signal);
    } catch (error) {
      if (error?.code !== 'TIMEOUT') throw error;
      throw new ChromeBridgeError('TIMEOUT', mode === 'verify'
        ? 'Option pressed but selection not confirmed. Read the current value before another action.'
        : 'No option pressed. Inspect the linked list for a visible matching option.', { cause: error });
    }
  }
  const initial = (await inspect('open')).value;
  expectedRole = initial === 'listbox' ? 'listbox' : 'combobox';
  if (initial === 'closed') {
    await click(objectId, async () => {
      if ((await inspect('open')).value !== 'closed') throw new ChromeBridgeError('STALE_REF', 'Combobox changed before opening.');
    });
    await onPart?.('open',1);
  }
  const match = await wait('find');
  if (match.objectId) {
    pinned = match.objectId;
    await click(pinned, async () => {
      const status = await inspect('check');
      if (status.objectId) before = { objectId: status.objectId };
      else if (status.value === 'match' || status.value === 'same-label') before = { value: status.value === 'same-label' };
      else throw new ChromeBridgeError('STALE_REF', 'Option no longer available.');
    });
    await onPart?.('option',2);
    onReadback?.();
    await wait('verify');
  }
  if (retainProof) retainProof((await inspect('proof')).objectId);
  return { selected: wanted, verified: true };
}

// The plan stays in the original execution context. No previous field value
// crosses the bridge. Reject unsupported controls before the first write.
export function prepareFields(...nodes) {
  const fields = [this, ...nodes];
  const formOf = node => node.form || node.closest('[role=form]');
  const form = formOf(this);
  if (window !== window.top || new Set(fields).size !== fields.length) return false;
  if (!form || fields.some(node => formOf(node) !== form)) return 'no-shared-form';
  const plan = fields.map(node => ({ node, type: node.type, name: node.name, id: node.id }));
  // An input proxy can accept a value without changing its editor's document.
  // Recheck on focus and between fields, including an editor mounted mid-fill.
  function plain(node) {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    if (node.editContext || style.visibility !== 'visible' || rect.width <= 2 || rect.height <= 2
      || parseFloat(style.width) <= 2 || parseFloat(style.height) <= 2
      || node.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) return false;
    if (node.localName !== 'textarea') return true;
    for (let root = node.parentElement; root; root = root.parentElement) {
      if (root.CodeMirror?.getInputField?.() === node) return false;
    }
    const views = window.monaco?.editor?.getEditors?.();
    if (Array.isArray(views) && views.some(view => view.getDomNode()?.contains(node))) return false;
    const EditorView = window.CodeMirror?.EditorView ?? window.EditorView;
    return !EditorView?.findFromDOM?.(node)?.contentDOM?.contains(node);
  }
  function current(field) {
    const node = field.node;
    return form.isConnected && node.isConnected && node.ownerDocument === document && formOf(node) === form
      && (node.localName === 'textarea' || (node.localName === 'input' && ['text', 'email', 'search', 'url', 'tel'].includes(node.type)))
      && node.type === field.type && node.name === field.name && node.id === field.id && !node.readOnly
      && !node.closest(':disabled,[aria-disabled=true],[aria-readonly=true],[hidden],[aria-hidden=true],[inert],[role=combobox],[list]')
      && node.getClientRects().length && plain(node);
  }
  return plan.every(current) && { plan, current };
}

function fillOne(index, text, clear, ...requirements) {
  const field = this.plan[index];
  const { node } = field;
  const ready = () => this.current(field) && document.activeElement === node;
  const allowed = () => requirements.every(p=>p.verify() === true);
  if (!this.current(field) || !allowed()) return false;
  node.focus();
  if (!ready() || !allowed()) return false;
  const expected = (clear ? '' : node.value) + text;
  const proto = node.localName === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(node, expected);
  node.dispatchEvent(new Event('input', { bubbles: true }));
  if (!ready() || node.value !== expected) return false;
  node.dispatchEvent(new Event('change', { bubbles: true }));
  field.expected = expected;
  return ready() && node.value === expected;
}

function verifyFields() {
  return this.plan.map(field => this.current(field) && field.node.value === field.expected);
}

export function fillFailure(error, results, refusal) {
  const summary = results.map(({ ref, status }) => ref + '=' + status).join(', ');
  // Describe only our local preflight decisions. Never interpolate a remote
  // exception or suggest another input after any write may have been sent.
  let next = 'Check the form before another write. Do not replay the fill.';
  if (results.every(item => item.status === 'unattempted')) {
    next = refusal === 'no-shared-form'
      ? 'No write sent. fill requires one shared form. Use type for a single editable input. Take a new chrome_snapshot if the page changed.'
      : refusal === 'unsupported'
        ? 'No write sent. fill requires distinct visible editable plain text fields in one form. Check the controls with chrome_snapshot.'
        : 'No write sent. Could not prepare the form. Refresh refs with chrome_snapshot and check the fields.';
  }
  const failure = new ChromeBridgeError(error.code ?? 'ACTION_FAILED',
    `fill stopped. ${summary}. ${next}`,
    { cause: error, hint: error.hint, retryable: error.retryable });
  failure.fields = results;
  return failure;
}

export async function fillFields({ call, resolve, fields, signal, deadline, onDispatch, onReadback, verifyField, onPart, requirements=[] }) {
  const results = fields.map(({ ref }) => ({ ref, status: 'unattempted' }));
  let refusal;
  try {
    const nodes = [];
    for (const field of fields) {
      remaining(deadline, signal);
      nodes.push({ objectId: (await resolve(field.ref)).objectId });
    }
    const prepared = await invoke(call, nodes[0].objectId, prepareFields, nodes.slice(1), remaining(deadline, signal), { remote: true });
    const plan = prepared.objectId;
    if (!plan) {
      refusal = prepared.value === 'no-shared-form' ? prepared.value : 'unsupported';
      throw new ChromeBridgeError('INVALID_ACTION', 'fill requires distinct visible editable text fields in the same form.');
    }
    for (const [i, field] of fields.entries()) {
      await verifyField?.(i);
      const left = remaining(deadline, signal);
      const args = [i, field.text, field.clear !== false].map(value => ({ value }));
      args.push(...requirements.map(objectId=>({objectId})));
      const result = await invoke(call, plan, fillOne, args, left, {
        onSent() {
          // The final document/ref check can still refuse this field.
          // Only a write sent to the bridge may have changed the page.
          results[i].status = 'failed';
          onDispatch?.();
        },
      });
      if (result.value !== true) throw new ChromeBridgeError('STALE_REF', 'Field changed, lost focus or did not accept the value.');
      results[i].status = 'completed';
      await onPart?.('field',i+1);
    }
    onReadback?.();
    const verified = (await invoke(call, plan, verifyFields, [], remaining(deadline, signal))).value;
    for (const [i, result] of results.entries()) if (verified?.[i] !== true) result.status = 'failed';
    if (results.some(result => result.status === 'failed')) throw new ChromeBridgeError('STALE_REF', 'One or more fields changed after input.');
    return { fields: results };
  } catch (error) {
    throw fillFailure(error, results, refusal);
  }
}
