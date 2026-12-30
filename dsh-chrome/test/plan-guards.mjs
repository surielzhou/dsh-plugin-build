import assert from 'node:assert/strict';

// Force changes without navigating or replacing the ref's own DOM node.
export async function verifyGuards({ host, cdp, evaluate, ref }) {
  const page = expression => evaluate(cdp, expression);
  const plan = steps => host.act({ action: 'batch', steps });
  const mount = async (html, setup) => {
    await page(`(() => {
      const root = document.querySelector('main');
      root.innerHTML = ${JSON.stringify(html)};
      const byId = id => root.querySelector('#' + id);
      ${setup}
      return true;
    })()`);
    const view = await host.snapshot({ interactiveOnly: true });
    return (name, role) => ref(view, name, role);
  };
  const check = ref => ({ action: 'check', ref, checked: true });
  const field = (ref, text) => ({ ref, text });
  const find = await mount(`
    <button type="button" role="switch" aria-checked="false" id="toggle">Alerts</button>
    <div role="radiogroup" aria-label="Method">
      <button type="button" role="radio" aria-checked="false" id="method">Email</button>
    </div>
    <select multiple aria-label="Colors" id="colors">
      <option value="r">Red</option><option value="g" selected>Green</option><option value="b">Blue</option>
    </select>`, `
    for (const id of ['toggle', 'method']) byId(id).onclick = e => e.target.setAttribute('aria-checked','true');`);
  const result = await plan([
    check(find('Alerts', 'switch')), check(find('Email', 'radio')),
    { action: 'select', ref: find('Colors', 'listbox'), values: ['Red', 'b'] },
  ]);
  assert.deepEqual(result.batch.items.map(i => i.status), ['verified', 'verified', 'verified']);
  assert.deepEqual(await page(`[...document.querySelectorAll('main [aria-checked]')].map(n => n.getAttribute('aria-checked'))
    .concat(Array.from(document.querySelector('#colors').selectedOptions, o => o.value))`), ['true','true','r','b']);

  const markup = `
    <input type="checkbox" aria-label="Start" id="trigger">
    <span id="caption">First</span><input aria-labelledby="caption" id="target">
    <select aria-label="Region" id="region"><option>North</option><option value="s">South</option></select>`;
  for (const [target, mutation] of [
    ['caption', 'caption.textContent = "Last"'],
    ['caption', 'caption.replaceWith(caption.cloneNode(true))'],
    ['select', 'option.textContent = "Other"'],
    ['select', 'option.replaceWith(option.cloneNode(true))'],
  ]) {
    const find = await mount(markup, `
      const caption = byId('caption'), option = byId('region').options[1];
      byId('trigger').onchange = () => { ${mutation} };`);
    const second = target === 'select'
      ? { action: 'select', ref: find('Region', 'combobox'), values: ['s'] }
      : { action: 'type', ref: find('First', 'textbox'), text: 'unexpected' };
    await assert.rejects(plan([check(find('Start', 'checkbox')), second]), { code: 'STALE_REF' });
    assert.deepEqual(await page(`[document.querySelector('#trigger').checked, document.querySelector('#target').value,
      document.querySelector('#region').value]`), [true, '', 'North'], mutation);
  }
  const names = await mount(`<form><input aria-label="First" id="given"><input aria-label="Last" id="family"></form>`,
    `byId('given').onchange = () => byId('family').setAttribute('aria-label', 'Other');`);
  await assert.rejects(plan([{ action: 'fill', fields: [
    field(names('First', 'textbox'), 'Lin'), field(names('Last', 'textbox'), 'unexpected'),
  ] }]), { code: 'STALE_REF' });
  assert.deepEqual(await page(`Array.from(document.querySelectorAll('main input'), n => n.value)`), ['Lin', '']);
  console.log('PLAN_GUARDS_OK');
}
