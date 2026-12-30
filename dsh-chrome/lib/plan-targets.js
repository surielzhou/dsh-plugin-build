// Kept in a CDP object group. Bind the original node and its meaning, not
// an id/label lookup that could silently resolve to a replacement control.
export function pinTarget(action, checked, values) {
  if (window !== window.top || !(this instanceof Element)) return false;
  const owner = () => this.form || this.closest('form,[role=form]');
  const group = () => this.closest('fieldset,[role=group],[role=radiogroup]');
  const control = () => this.closest('button,input') || this.closest('label')?.control;
  const root = this.getRootNode(), form = owner(), parent = group(), target = control();
  // A virtual row may retain its id and recycle its caption or the node
  // referenced by aria-labelledby. Keep both the nodes and their text local.
  const labels = () => [...(this.labels || []), ...(this.ariaLabelledByElements ??
    (this.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => root.getElementById(id)))];
  const captions = labels();
  const ownText = !this.isContentEditable && (action === 'click'
    || (action === 'check' && !captions.length && !this.getAttribute('aria-label')));
  const identity = () => JSON.stringify([this.id, this.name, this.type, this.getAttribute('role'),
    this.getAttribute('aria-label'), this.getAttribute('aria-labelledby'), this.title, this.getAttribute('placeholder'),
    ...captions.map(label => [label?.textContent, label?.getAttribute('aria-label')]),
    action === 'check' ? this.value : null,
    ownText ? this.textContent : null]);
  const initial = identity();
  const choices = [];
  const read = () => {
    const current = labels();
    if (!this.isConnected || this.ownerDocument !== document || this.getRootNode() !== root
      || current.length !== captions.length || current.some((label, i) => label !== captions[i])
      || owner() !== form || group() !== parent
      || control() !== target || identity() !== initial || !this.getClientRects().length
      || !this.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      || this.closest(':disabled,[aria-disabled=true],[inert],[hidden],[aria-hidden=true]')) return false;
    if (action !== 'scroll' && (this.closest('a[href],[role=link]') || target?.type === 'file'
      || (target?.form && ['submit','image','reset'].includes(target.type)))) return false;
    if (action === 'check') {
      const native = this.localName === 'input' && ['checkbox','radio'].includes(this.type);
      if ((!native && this.matches('input,textarea,select')) || (target && target !== this)) return false;
      const role = native ? this.type : this.getAttribute('role');
      const state = native ? String(this.checked) : this.getAttribute('aria-checked');
      if (!['checkbox','switch','radio','menuitemcheckbox','menuitemradio'].includes(role)
        || !['true','false'].includes(state) || this.indeterminate || this.closest('[aria-readonly=true]')
        || (role.endsWith('radio') && !checked && state === 'true')) return false;
      return { matched: state === String(checked) };
    }
    if (action === 'select') {
      if (!(this instanceof HTMLSelectElement) || (!this.multiple && values.length !== 1)) return false;
      const all = Array.from(this.options);
      const wanted = new Set();
      for (const [i, value] of values.entries()) {
        const matches = all.filter(o => o.value === value || o.textContent.trim() === value);
        if (matches.length !== 1 || matches[0].closest(':disabled,[aria-disabled=true]')) return false;
        const option = matches[0];
        // A reused option value can now describe an entirely different item.
        const meaning = JSON.stringify([option.value, option.label, option.textContent, option.parentElement.label]);
        const pin = choices[i] ??= { option, parent: option.parentElement, meaning };
        if (pin.option !== option || pin.parent !== option.parentElement || pin.meaning !== meaning) return false;
        wanted.add(option);
      }
      if (wanted.size !== values.length) return false;
      return { matched: all.every(o => o.selected === wanted.has(o)) };
    }
    return { focused: document.activeElement === this };
  };
  return read() && { read };
}
