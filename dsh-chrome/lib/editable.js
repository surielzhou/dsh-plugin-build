// Fixed function for Runtime.callFunctionOn. Nothing outside this function
// (including old field contents) is needed by the page or sent back to Host.
export function editField(mode, text, clear) {
  if (!(this instanceof Element)) return false;
  const { localName, type } = this;
  const input = localName === 'input';
  const area = localName === 'textarea';
  const editable = !input && !area;
  const date = input && ['date', 'time', 'datetime-local', 'month', 'week'].includes(type);
  const native = date || (input && ['number', 'email'].includes(type));
  const kind = native ? 'native' : 'insert';
  if (typeof text !== 'string' || (date && !clear) || (input && !native && !['text', 'search', 'tel', 'url'].includes(type))) return false;
  // Only edit a whole, plain editing host. Nested markup can represent a
  // virtual document, tokens or formatting that a selection would destroy.
  const plain = () => this.isContentEditable && ['true', 'plaintext-only'].includes(this.contentEditable)
    && !this.parentElement?.isContentEditable && !this.shadowRoot && !this.editContext
    && (!this.childElementCount || (this.childNodes.length === 1 && this.firstChild.localName === 'br'));
  const usable = () => {
    if (window !== window.top || this.ownerDocument !== document || !this.isConnected || this.type !== type
      || this.readOnly || this.closest(':disabled,[inert],[hidden],[aria-hidden=true],[aria-disabled=true],[aria-readonly=true]')
      || !this.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      || (editable && !plain())) return false;
    const { width, height } = this.getBoundingClientRect();
    return width > 2 && height > 2;
  };
  if (!usable() || /\r/.test(text) || ((input || (editable && this.contentEditable !== 'plaintext-only')) && /\n/.test(text))) return false;
  const value = () => editable ? this.textContent : this.value;
  const previous = value();
  const length = clear ? 0 : previous.length;
  const expected = clear ? text : previous + text;
  if (native) {
    // Segmented date/time widgets do not accept Input.insertText. Let Chrome
    // validate syntax, normalization, step and range before touching the field.
    const copy = this.cloneNode(false);
    copy.value = expected;
    if (copy.value !== expected || !copy.validity.valid) return false;
  }
  if (!editable && this.maxLength >= 0 && expected.length > this.maxLength) return false;
  if (mode === 'probe') return kind;
  if (mode !== 'prepare') return false;
  this.scrollIntoView({ block: 'center', inline: 'center' });
  if (!usable()) return false;
  this.focus();
  const focused = () => usable() && document.activeElement === this;
  if (!focused() || value() !== previous) return false;
  const rect = this.getBoundingClientRect();
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  if (!this.contains(hit)) return false;

  if (native || (clear && !text)) {
    if (editable) this.textContent = '';
    else {
      const proto = area ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(this, expected);
    }
    this.dispatchEvent(new Event('input', { bubbles: true }));
    if (!focused() || value() !== expected) return false;
    if (!editable) this.dispatchEvent(new Event('change', { bubbles: true }));
    if (!focused() || value() !== expected) return false;
  } else {
    // Replace in one trusted input event. Do not empty the old value before
    // an insertion which the control or a beforeinput handler might reject.
    if (editable) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(this);
      if (!clear) range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      if (!selection.rangeCount || !this.contains(selection.anchorNode) || !this.contains(selection.focusNode)) return false;
    } else {
      this.setSelectionRange(length, previous.length);
      if (this.selectionStart !== length || this.selectionEnd !== previous.length) return false;
    }
    if (!focused() || value() !== previous) return false;
  }
  return {
    ready: () => focused() && value() === previous && (editable
      ? this.contains(window.getSelection()?.anchorNode) && this.contains(window.getSelection()?.focusNode)
      : this.selectionStart === length && this.selectionEnd === previous.length),
    verify: () => usable() && value() === expected,
  };
}
