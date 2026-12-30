// Independent browser fixture for public editor contracts. No vendor runtime:
// the rendered line, input proxy and backing document deliberately disagree.
import assert from 'node:assert/strict';

export function fixture(mode) {
  const main = document.querySelector('main');
  main.innerHTML = `<input type="checkbox" aria-label="Start">
    <section><pre>one visible line</pre><textarea aria-label="Source" style="opacity:0;width:1px;height:1px">fragment</textarea></section>
    <section><textarea aria-label="Other">untouched</textarea></section>`;
  const [root, other] = main.querySelectorAll('section');
  let input = root.querySelector('textarea');
  let value = 'original start\n' + 'offscreen\n'.repeat(80) + 'original end';
  let writes = 0, proxyEvents = 0;
  const write = text => {
    writes++;
    value = mode === 'mismatch' ? text.slice(0, -1) + '!' : text;
    if (mode === 'rollback') setTimeout(() => { value = 'restored'; }, 20);
  };
  let model = {
    getValue: () => value,
    getFullModelRange: () => ({ startLineNumber: 1, startColumn: 1, endLineNumber: 82, endColumn: 13 }),
  };
  const view = {
    getDomNode: () => root, getModel: () => model,
    getOption: key => key === 17 && mode === 'readonly',
    hasTextFocus: () => document.activeElement === input,
    executeEdits(source, edits) {
      const { range, text } = edits[0];
      if (edits.length !== 1 || range.startLineNumber !== 1 || range.endLineNumber !== 82) return false;
      write(text);
      return true;
    },
  };
  const decoy = { getDomNode: () => other, getModel: () => mode === 'shared' ? model : {} };
  const editors = mode === 'ambiguous' ? [view, { ...view }] : mode === 'unbound' ? [decoy] : [decoy, view];
  window.monaco = { editor: { getEditors: () => editors, EditorOption: { readOnly: 17 } } };
  delete window.EditorView;
  if (mode.startsWith('cm')) {
    delete window.monaco;
    if (mode.startsWith('cm5')) {
      Object.assign(model, {
        firstLine: () => 0, lastLine: () => 81, getLine: i => value.split('\n')[i], getAllMarks: () => [],
        iterLinkedDocs(fn) { if (mode === 'cm5-linked') fn({}); },
        replaceRange(text, from, to) {
          if (from.line === 0 && from.ch === 0 && to.line === 81 && to.ch === 12) write(text);
        },
      });
      root.CodeMirror = {
        getDoc: () => model, getInputField: () => input, getWrapperElement: () => root, getOption: () => false,
      };
    } else {
      root.innerHTML = '<div role="textbox" aria-label="Source" contenteditable="true"><div>one visible line</div></div>';
      input = root.firstChild;
      const view6 = {
        dom: root, contentDOM: input, state: { readOnly: false, doc: { length: value.length }, sliceDoc: () => value },
        dispatch({ changes }) {
          if (changes.from !== 0 || changes.to !== value.length) return;
          write(changes.insert);
          this.state.doc = { length: value.length };
        },
      };
      if (mode === 'cm6') window.EditorView = { findFromDOM: node => node === input ? view6 : null };
    }
  }
  if (mode === 'focus') input.onfocus = () => other.firstChild.focus();
  main.querySelector('input').onchange = () => {
    if (mode === 'renamed') input.setAttribute('aria-label', 'Different file');
    else model = { ...model };
  };
  input.oninput = () => proxyEvents++;
  window.editorEvidence = () => [value, writes, other.firstChild.value, proxyEvents];
  return value;
}

export async function verifyEditor({ host, cdp, evaluate, ref }) {
  const page = expression => evaluate(cdp, expression);
  const text = 'change "quotes"\n\t😀 全文\n' + 'a long line\n'.repeat(100) + 'last';
  const evidence = () => page('editorEvidence()');
  const mount = async mode => {
    const old = await page(`(${fixture})(${JSON.stringify(mode)})`);
    const snapshot = await host.snapshot({ interactiveOnly: true });
    const type = { action: 'type', ref: ref(snapshot, 'Source', 'textbox'), clear: true, text };
    const start = { action: 'check', ref: ref(snapshot, 'Start', 'checkbox'), checked: true };
    return { old, type, start };
  };
  for (const mode of ['monaco', 'cm5', 'cm6']) {
    const { type } = await mount(mode);
    const result = await host.act(type);
    assert.equal(result.editor, mode === 'monaco' ? 'monaco' : 'codemirror');
    assert.equal(result.typed, text.length);
    assert.equal(result.verified, true);
    assert.doesNotMatch(JSON.stringify(result), /offscreen|a long line/);
    assert.deepEqual(await evidence(), [text, 1, 'untouched', 0]);
  }
  for (const mode of ['readonly', 'unbound', 'ambiguous', 'shared', 'cm5-linked', 'cm6-unbound', 'focus']) {
    const { type, old } = await mount(mode);
    await assert.rejects(host.act(type), { code: mode === 'focus' ? 'ACTION_FAILED' : 'INVALID_ACTION' });
    assert.deepEqual(await evidence(), [old, 0, 'untouched', 0], mode);
  }
  for (const mode of ['mismatch', 'rollback']) {
    const { type } = await mount(mode);
    await assert.rejects(host.act(type), { code: 'ACTION_FAILED' });
    const [actual, ...stats] = await evidence();
    assert.notEqual(actual, text);
    assert.deepEqual(stats, [1, 'untouched', 0]);
  }
  for (const mode of ['rebound', 'renamed']) {
    const { type, start, old } = await mount(mode);
    await assert.rejects(host.act({ action: 'batch', steps: [start, type] }), { code: 'STALE_REF' });
    assert.equal(await page("document.querySelector('main input').checked"), true);
    assert.deepEqual(await evidence(), [old, 0, 'untouched', 0]);
  }
  const batch = await host.act({ action: 'batch', steps: [(await mount('monaco')).type] });
  assert.equal(batch.batch.items[0].status, 'verified');
  assert.deepEqual(await evidence(), [text, 1, 'untouched', 0]);

  // fill must reject the whole form before writing its first ordinary field,
  // even if the editor proxy has a normal-sized, visible rectangle.
  for (const [mode, style] of [
    ['unbound', 'opacity:0'], ['unbound', 'width:1px;height:1px'], ['monaco', ''], ['cm5', ''],
  ]) {
    const old = await page(`(${fixture})(${JSON.stringify(mode)})`);
    await page(`(() => {
      const main = document.querySelector('main');
      const form = document.createElement('form');
      form.innerHTML = '<input aria-label="First"><textarea aria-label="Notes">ordinary</textarea>';
      main.querySelector('textarea').style.cssText = '${style}';
      form.append(main.querySelector('section'));
      main.append(form);
    })()`);
    const view = () => host.snapshot({ interactiveOnly: true });
    const fill = (state, name) => ({ action: 'fill', fields: ['First', name].map(label =>
      ({ ref: ref(state, label, 'textbox'), text: 'new' })) });
    await assert.rejects(host.act(fill(await view(), 'Source')), { code: 'INVALID_ACTION' });
    const state = await view();
    const start = { action: 'check', ref: ref(state, 'Start', 'checkbox'), checked: true };
    await assert.rejects(host.act({ action: 'batch', steps: [start, fill(state, 'Source')] }), { code: 'INVALID_ACTION' });
    assert.deepEqual(await page(`[document.querySelector('main input').checked, document.querySelector('form input').value,
      document.querySelector('form section textarea').value]`), [false, '', 'fragment']);
    assert.deepEqual(await evidence(), [old, 0, 'untouched', 0]);
    await host.act(fill(await view(), 'Notes'));
    assert.equal(await page("document.querySelector('form textarea').value"), 'new');
  }
  const {start} = await mount('monaco');
  await assert.rejects(host.act({action:'type',ref:start.ref,text:'bad',clear:true}), {code:'INVALID_ACTION'});
  assert.equal(await page("document.querySelector('main input').value"),'on');
  console.log('BLIND_EDITOR_OK');
}
