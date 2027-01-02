import { ChromeBridgeError } from './errors.js';

// Runs on the resolved ref. Keep the model, its original contents and all
// identity checks inside one CDP object group. Neither viewport text nor a
// proxy textarea's value is evidence of the document's contents.
function bindEditor(localEdit) {
  const available = node => node?.isConnected && node.ownerDocument === document
    && !node.closest(':disabled,[readonly],[aria-disabled=true],[aria-readonly=true],[inert],[hidden],[aria-hidden=true]');
  const visible = node => {
    if (!available(node) || !node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const rect = node.getClientRects()[0];
    return rect && rect.width > 2 && rect.height > 2;
  };
  if (window !== window.top || !available(this)) return false;
  if (this.localName === 'input') return this.type === 'hidden' || (this.checkVisibility && !visible(this)) ? false : null;

  function locate(node) {
    const candidates = [];
    const api = window.monaco?.editor;
    const editors = api?.getEditors?.() ?? [];
    for (const view of editors) {
      const root = view.getDomNode();
      if (!root?.contains(node)) continue;
      const model = view.getModel();
      if (!model || (node !== root && node.localName !== 'textarea' && !node.editContext)
        || view.getOption(api.EditorOption.readOnly) !== false
        || editors.some(other => other !== view && other.getModel() === model)) return false;
      candidates.push({
        kind: 'monaco', root, view, model, read: () => model.getValue(),
        focus: () => {
          if (node === root) view.focus();
          else node.focus();
          const active = node.ownerDocument.activeElement;
          return view.hasTextFocus() && root.contains(active) && (node === root || active === node);
        },
        write: text => view.executeEdits('dsh-chrome', [{ range: model.getFullModelRange(), text }]) === true,
      });
    }
    // CodeMirror 5 exposes its instance on the wrapper. Accept only that
    // exact wrapper or the input returned by its public getInputField().
    for (let root = node; root; root = root.parentElement) {
      const view = root.CodeMirror;
      if (!view) continue;
      if (view.getWrapperElement() !== root || (node !== root && view.getInputField() !== node)
        || view.getOption('readOnly') !== false) return false;
      const model = view.getDoc();
      let linked = false;
      model.iterLinkedDocs(() => { linked = true; });
      if (linked || model.firstLine() !== 0 || model.getAllMarks().length) return false;
      candidates.push({
        kind: 'codemirror', root, view, model, read: () => model.getValue(),
        write: text => {
          const line = model.lastLine();
          model.replaceRange(text, { line: 0, ch: 0 }, { line, ch: model.getLine(line).length }, '+input');
          return true;
        },
      });
    }
    // CM6 is often module-scoped. Without an exposed public lookup, never
    // reach into view internals or infer the model from its rendered lines.
    const EditorView = window.CodeMirror?.EditorView ?? window.EditorView;
    const view = EditorView?.findFromDOM?.(node);
    if (view) {
      if ((node !== view.dom && node !== view.contentDOM) || !view.dom.contains(node)
        || view.state.readOnly !== false || !view.contentDOM.isContentEditable) return false;
      candidates.push({
        kind: 'codemirror', root: view.dom, view, model: view.state.doc,
        read: () => view.state.sliceDoc(),
        write: text => {
          view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
          return true;
        },
        // The transaction replaces the immutable document on the same view.
        documentAfterWrite: () => view.state.doc,
      });
    }
    if (!candidates.length) return null;
    if (candidates.length !== 1 || !visible(candidates[0].root)) return false;
    return candidates[0];
  }

  const bound = locate(this);
  if (bound === null) {
    const plain = this.isContentEditable && !this.parentElement?.isContentEditable && !this.editContext
      && (!this.childElementCount || (this.childNodes.length === 1 && this.firstChild.localName === 'br'));
    // Local editing has its own structural probe in editField. A rich
    // subtree never acquires whole-document authority through this path.
    return (this.localName === 'textarea' || plain || (localEdit && this.isContentEditable)) && visible(this) ? null : false;
  }
  if (!bound) return false;
  const previous = bound.read();
  if (typeof previous !== 'string') return false;
  // A plan may have changed the active form without replacing the editor.
  const owner = () => this.form || this.closest('form,[role=form]');
  const form = owner();
  const names = () => JSON.stringify([this, bound.root].map(node => [
    node.id, node.getAttribute('role'), node.getAttribute('name'), node.getAttribute('aria-label'),
    node.getAttribute('aria-labelledby'),
    ...Array.from(node.labels || [], label => label.textContent),
    ...Array.from(node.ariaLabelledByElements || [], label => label.textContent),
  ]));
  const identity = names();
  let model = bound.model;
  let expected;
  const same = () => {
    if (!available(this) || owner() !== form) return false;
    const current = locate(this);
    return current && current.view === bound.view && current.root === bound.root && current.model === model;
  };
  const ready = () => same() && names() === identity && bound.read() === previous;
  const verify = () => same() && typeof expected === 'string' && bound.read() === expected;
  return {
    ready, verify,
    replace(text, ...requirements) {
      const allowed = () => requirements.every(p => p.verify() === true);
      if (!ready()) return false;
      if (!allowed()) return 'stale';
      if (bound.focus && (!bound.focus() || !ready())) return false;
      if (bound.focus && !allowed()) return 'stale';
      expected = text;
      if (!bound.write(text)) return false;
      if (bound.documentAfterWrite) model = bound.documentAfterWrite();
      return verify() && bound.kind;
    },
  };
}

export async function probeEditor({ refCall, objectId, objectGroup, action }) {
  const reply = await refCall('Runtime.callFunctionOn', {
    objectId, objectGroup, functionDeclaration: String(bindEditor),
    arguments: [{value:['replaceText','selectText','paste'].includes(action)}], returnByValue: false,
  });
  if (!reply?.exceptionDetails) {
    if (reply?.result?.value === null) return null;
    if (reply?.result?.objectId) return reply.result.objectId;
  }
  throw new ChromeBridgeError('INVALID_ACTION', 'Cannot confirm a writable full document for this ref. Inspect the editor before replacing text.');
}

export async function replaceEditor({ refCall, writeRef, text, editor, settle, requirements = [] }) {
  async function invoke(call, fn, ...args) {
    const result = await call('Runtime.callFunctionOn', {
      objectId: editor, functionDeclaration: String(fn), arguments: args, returnByValue: true,
    });
    return !result?.exceptionDetails && result?.result?.value;
  }
  if (await invoke(refCall, function () { return this.ready(); }) !== true) {
    throw new ChromeBridgeError('STALE_REF', 'The editor or its document changed before replacement.');
  }
  const kind = await invoke(writeRef, function (...args) { return this.replace(...args); },
    { value: text }, ...requirements.map(objectId => ({ objectId })));
  if (kind === 'stale') throw new ChromeBridgeError('STALE_REF', 'Editor or prerequisite changed before replacement.');
  const uncertain = () => new ChromeBridgeError('ACTION_FAILED', 'Could not verify the full document. Do not repeat the write.');
  if (!['monaco', 'codemirror'].includes(kind)) throw uncertain();
  const result = await settle({ typed: text.length, cleared: true, editor: kind, verified: true });
  if (await invoke(refCall, function () { return this.verify(); }) !== true) throw uncertain();
  return result;
}
