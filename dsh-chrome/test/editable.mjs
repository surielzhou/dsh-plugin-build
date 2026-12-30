// Exercise the actual Chrome controls. Assert DOM values and events independently
// of the plan's success flag and returned observation.
import assert from 'node:assert/strict';

export async function verifyEditor({ host, cdp, evaluate, ref }) {
  const page = expression => evaluate(cdp, expression);
  const plan = steps => host.act({ action: 'batch', steps });
  const view = () => host.snapshot({ interactiveOnly: true });
  const type = (snapshot, name, text, clear = true) => ({ action: 'type', ref: ref(snapshot, name), text, clear });
  const dates = { date: '2027-09-12', time: '11:42', 'datetime-local': '2027-09-12T11:42', month: '2027-09', week: '2027-W35' };
  const inputs = Object.keys(dates).map(t => `<input aria-label="Native ${t}" type="${t}">`).join('');
  await page(`document.querySelector('main').innerHTML = '${inputs}<textarea aria-label="Notes">old</textarea><div role="textbox" contenteditable="plaintext-only" aria-label="Plain">old</div><input aria-label="Path" value="prefix-">';
    window.editEvents = [];
    document.querySelector('main').addEventListener('input', e => editEvents.push(e.target.getAttribute('aria-label')));
    true`);
  const snapshot = await view();
  await plan([
    ...Object.entries(dates).map(([t, value]) => type(snapshot, 'Native ' + t, value)),
    type(snapshot, 'Notes', 'first\nsecond'),
    type(snapshot, 'Plain', '新内容'),
    type(snapshot, 'Path', 'next', false),
  ]);
  assert.deepEqual(await page(`Array.from(document.querySelectorAll('main [aria-label]'), node => node.value ?? node.textContent)`),
    [...Object.values(dates), 'first\nsecond', '新内容', 'prefix-next']);
  // Chrome emits separate input events for each line of an inserted textarea.
  assert.deepEqual(await page('editEvents.filter((name,i) => name !== "Notes" || editEvents[i-1] !== name)'), [...Object.keys(dates).map(t => 'Native ' + t), 'Notes', 'Plain', 'Path']);

  for (const [markup, text, clear] of [
    ['<input type="date" value="2027-01-01">', '2027-02-29', true],
    ['<input type="date" value="2027-01-01" max="2027-01-31">', '2027-02-01', true],
    ['<input type="time" value="12:00">', '17:43', false],
    ['<textarea style="opacity:0">proxy</textarea>', 'replace', true],
    ['<textarea style="width:1px;height:1px;padding:0;border:0">proxy</textarea>', 'replace', true],
    ['<div contenteditable="true" role="textbox"><b>formatted</b></div>', 'replace', true],
    ['<input value="old" readonly>', 'replace', true],
    ['<input value="old" maxlength="4">', 'too long', true],
  ]) {
    await page(`document.querySelector('main').innerHTML = '${markup}<input aria-label="Other">';
      window.editor = document.querySelector('main').firstElementChild;
      editor.setAttribute('aria-label', 'Editor');
      editEvents.length = 0; true`);
    const previous = await page('editor.value ?? editor.innerHTML');
    const state = await view();
    await assert.rejects(plan([type(state, 'Other', 'unexpected'), type(state, 'Editor', text, clear)]));
    assert.equal(await page('editor.value ?? editor.innerHTML'), previous);
    assert.deepEqual(await page('editEvents'), [], markup);
  }
  // Synchronous focus redirection and value rollback must stop the plan.
  for (const hook of ['onfocus = () => other.focus()', 'oninput = () => editor.value = "reset"']) {
    await page(`document.querySelector('main').innerHTML = '<input aria-label="Editor" value="old"><input aria-label="Other">';
      window.editor = document.querySelector('main').firstElementChild;
      window.other = editor.nextElementSibling;
      editor.${hook}; true`);
    const state = await view();
    await assert.rejects(plan([type(state, 'Editor', 'next'), type(state, 'Other', 'unexpected')]));
    assert.equal(await page('other.value'), '');
    assert.equal(await page('editor.value'), hook.startsWith('onfocus') ? 'old' : 'reset');
  }
  console.log('PLAN_EDITORS_OK');
}
