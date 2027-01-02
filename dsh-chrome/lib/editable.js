import { ChromeBridgeError } from './errors.js';

export const textActions = new Set(['type', 'setValue', 'replaceText', 'focus', 'selectText', 'paste']);

export function editOptions({ action, text = '', oldText, newText, clear, prefix, suffix, selectionType, expectedSelection }, single = false) {
  return { action, text: action === 'replaceText' ? newText : text, oldText,
    clear: action === 'setValue' || clear === true, prefix, suffix, selectionType, expectedSelection,
    password: single && action === 'type' };
}

// Runs on the pinned node. The old document, selection and expected result
// stay in one short-lived CDP object group and never cross the bridge.
export function editField(mode, { action, text, oldText, clear, prefix = '', suffix = '', selectionType = 'select', expectedSelection, password }, prior, ...requirements) {
  if (!(this instanceof Element)) return false;
  const { localName, type } = this;
  const input = localName === 'input';
  const area = localName === 'textarea';
  const editable = !input && !area;
  const date = input && ['date', 'time', 'datetime-local', 'month', 'week'].includes(type);
  const native = date || (input && ['number', 'email'].includes(type));
  const replace = action === 'replaceText';
  const select = action === 'selectText', paste = action === 'paste', focus = action === 'focus';
  if (typeof text !== 'string' || (date && !clear) || (replace && (typeof oldText !== 'string' || !oldText))
    || ((select || paste || replace) && (native || !text))
    || (input && !native && !['text', 'search', 'tel', 'url'].includes(type) && !(password && type === 'password'))) return false;
  // Never replace a rich document or infer its contents from visible lines.
  const plain = () => this.isContentEditable && ['true', 'plaintext-only'].includes(this.contentEditable)
    && !this.parentElement?.isContentEditable && !this.shadowRoot && !this.editContext
    && (!this.childElementCount || (this.childNodes.length === 1 && this.firstChild.localName === 'br'));
  // A focus or paste handler can recycle a mounted field for a different row.
  const form = this.form || this.closest('form,[role=form]');
  const name = () => JSON.stringify([this.id, this.name, this.getAttribute('aria-label'), this.getAttribute('aria-labelledby'),
    ...Array.from(this.labels ?? [], label => label.textContent),
    ...Array.from(this.ariaLabelledByElements ?? [], label => label.textContent)]);
  const original = name();
  const usable = () => {
    if (window !== window.top || this.ownerDocument !== document || !this.isConnected || this.type !== type
      || (this.form || this.closest('form,[role=form]')) !== form || name() !== original
      || this.readOnly || this.closest(':disabled,[inert],[hidden],[aria-hidden=true],[aria-disabled=true],[aria-readonly=true]')
      || !this.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      || (editable && !plain())) return false;
    const { width, height } = this.getBoundingClientRect();
    return width > 2 && height > 2;
  };
  if (!usable() || /\r/.test(text) || ((input || (editable && this.contentEditable !== 'plaintext-only')) && /\n/.test(text))) return false;
  const value = () => editable ? this.textContent : this.value;
  const projected = mode === 'plan' && prior;
  const previous = projected ? prior.expected : value();
  const focused = () => usable() && document.activeElement === this;
  const range = () => {
    if (!editable) return [this.selectionStart, this.selectionEnd];
    const selection = window.getSelection();
    if (selection?.rangeCount !== 1 || !this.contains(selection.anchorNode) || !this.contains(selection.focusNode)) return [];
    const current = selection.getRangeAt(0);
    const leading = current.cloneRange();
    leading.selectNodeContents(this);
    leading.setEnd(current.startContainer, current.startOffset);
    const start = leading.toString().length;
    return [start, start + current.toString().length];
  };
  let start = clear ? 0 : previous.length, end = previous.length;
  if (paste) {
    if (projected) {
      if (!prior.selection) return false;
      [start, end] = prior.selection;
    } else {
      if (!focused() || (prior && !prior.verify(this))) return false;
      [start, end] = range();
    }
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > previous.length) return false;
    if (expectedSelection !== undefined && (previous.slice(start, end) !== expectedSelection ||
      (!prior && expectedSelection && previous.indexOf(expectedSelection) !== previous.lastIndexOf(expectedSelection)))) return false;
  }
  if (replace || select) {
    const needle = replace ? oldText : text;
    const match = prefix + needle + suffix;
    const i = previous.indexOf(match);
    if (i < 0 || previous.indexOf(match, i + 1) !== -1) return false;
    start = i + prefix.length;
    end = start + needle.length;
    if (selectionType === 'before') end = start;
    if (selectionType === 'after') start = end;
  }
  const expected = select || focus ? previous : previous.slice(0, start) + text + previous.slice(end);
  if (native && !focus) {
    const copy = this.cloneNode(false);
    copy.value = expected;
    if (copy.value !== expected || !copy.validity.valid) return false;
  }
  if (!editable && this.maxLength >= 0 && expected.length > this.maxLength) return false;
  if (mode === 'plan') return {
    expected, selection: select ? [start,end] : undefined,
    ready: () => usable() && (clear || value() === previous),
    verify: () => usable() && value() === expected && (!focus || focused()) &&
      (!select || (focused() && range()[0] === start && range()[1] === end)),
  };
  if (mode === 'probe') return true;
  if (mode !== 'prepare') return false;
  // Scroll, focus and input handlers can invalidate a dependency inside the same CDP request.
  const allowed = () => requirements.every(p => p.verify() === true);
  if (!allowed()) return false;
  this.scrollIntoView({ block: 'center', inline: 'center' });
  if (!usable() || !allowed()) return false;
  if (!paste) this.focus();
  if (!focused() || value() !== previous || !allowed()) return false;
  const rect = this.getBoundingClientRect();
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  if (!this.contains(hit)) return false;
  const ready = () => {
    if (!focused() || value() !== previous) return false;
    const [a, b] = range();
    return a === start && b === end;
  };
  if (focus) return { verify: () => focused() && value() === previous };
  const verify = () => usable() && value() === expected;
  if (paste) {
    // A synthetic paste has no native insertion. A handler may take over
    // or veto it. Never insert again if it handled the event or changed state.
    if (!ready()) return false;
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    const accepted = this.dispatchEvent(new ClipboardEvent('paste', {
      clipboardData, cancelable: true, bubbles: true, composed: true,
    }));
    if (!accepted || value() !== previous) return expected !== previous && verify() && { verify };
  } else if (native || (clear && !text)) {
    // These edits do not use Chrome's insertText. Respect a page veto before
    // touching the value, including when the requested replacement is empty.
    const accepted = this.dispatchEvent(new InputEvent('beforeinput', {
      inputType: text ? 'insertReplacementText' : 'deleteContentBackward',
      data: text || null, cancelable: true, bubbles: true, composed: true,
    }));
    if (!accepted || !focused() || value() !== previous || !allowed()) return false;
    if (editable) this.textContent = '';
    else {
      const proto = area ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(this, expected);
    }
    this.dispatchEvent(new Event('input', { bubbles: true }));
    if (!focused() || !verify()) return false;
    if (!editable) this.dispatchEvent(new Event('change', { bubbles: true }));
    return focused() && verify() && { verify };
  } else if (editable) {
    const selection = window.getSelection();
    const position = offset => {
      for (const node of this.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        if (offset <= node.length) return [node, offset];
        offset -= node.length;
      }
      return [this, 0];
    };
    selection.setBaseAndExtent(...position(start), ...position(end));
  } else {
    this.setSelectionRange(start, end);
  }
  if (!ready()) return false;
  if (select) return { verify: (target = this) => target === this && ready() };
  return { ready: () => ready() && allowed(), verify, insert: !!text };
}

export async function dispatchEdit({ call, objectId, objectGroup, input, onDispatch, prior, onPrepared, requirements=[] }) {
  const fail = () => new ChromeBridgeError('ACTION_FAILED', 'Could not confirm the edit or selection. Check the current state before continuing. Do not repeat the write.');
  const execute = mode => call('Runtime.callFunctionOn', {
    objectId, objectGroup, functionDeclaration: String(editField), returnByValue: mode === 'probe',
    arguments: [{ value: mode }, { value: input }, prior ? {objectId:prior} : {value:null},
      ...requirements.map(objectId=>({objectId}))],
  }, undefined, mode === 'prepare' ? onDispatch : undefined);
  // Do not mark a known mismatch as dispatched. Check again in the same
  // page invocation that will actually focus or send the paste.
  const check = await execute('probe');
  if (check?.exceptionDetails || check?.result?.value !== true) {
    throw new ChromeBridgeError('INVALID_ACTION', 'No edit sent. Check the field, focus and unique selection before another action.');
  }
  const response = await execute('prepare');
  const handle = response?.result?.objectId;
  if (!handle || response.exceptionDetails) throw fail();
  async function read(fn) {
    const result = await call('Runtime.callFunctionOn', {
      objectId: handle, functionDeclaration: String(fn), arguments: [], returnByValue: true,
    });
    if (result?.exceptionDetails) throw fail();
    return result?.result?.value;
  }
  async function verify() {
    if (await read(function () { return this.verify(); }) !== true) throw fail();
  }
  onPrepared?.(verify);
  if (input.text && !['focus', 'selectText'].includes(input.action)) {
    const insert = await read(function () { return !this.insert ? false : this.ready() ? true : null; });
    if (insert === true) await call('Input.insertText', { text: input.text }, undefined, onDispatch);
    else if (insert !== false) throw fail();
  }
  return { handle, verify };
}
