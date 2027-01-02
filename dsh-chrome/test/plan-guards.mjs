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
  const fields = '<form><input id="a" aria-label="One"><input id="b" aria-label="Two">'+
    '<input type="checkbox" aria-label="A" id="ca" checked><input type="checkbox" aria-label="B" id="cb">'+
    '<button type="button" id="preview">Preview</button></form>';
  for (const prior of [false,true]) {
    const f=await mount(fields,"window.writes=0;byId('a').form.oninput=()=>writes++;");
    const one=f('One','textbox');
    const fill={action:'fill',fields:[field(one,'x'),field(f('Two','textbox'),'y')],
      requires:prior?[1]:[{ref:one,value:''}]};
    await assert.rejects(plan(prior?[{action:'type',ref:one,text:'first',clear:true},fill]:[fill]), {code:'INVALID_ARGS'});
    assert.deepEqual(await page("[writes,document.getElementById('a').value,document.getElementById('b').value]"),[0,'','']);
  }
  // The focus handler can invalidate a freshly checked cross-field condition.
  for (const action of ['setValue','fill']) {
    const f=await mount(fields, "byId('a').onfocus=()=>byId('ca').checked=false;");
    const one=f('One','textbox');
    const step=action==='fill' ? {action,fields:[field(one,'x'),field(f('Two','textbox'),'y')]}
      : {action,ref:one,text:'x'};
    await assert.rejects(plan([{...step,requires:[{ref:f('A','checkbox'),checked:true}]}]));
    assert.deepEqual(await page('[ca.checked,a.value,b.value]'),[false,'',''],action);
  }
  for (const mode of ['conflict','final','ok','changed','overwrite','subset']) {
    const f=await mount(fields,`
      window.previews=0;byId('preview').onclick=()=>previews++;
      if (${['conflict','final'].includes(mode)}) byId('cb').onchange=()=>byId('ca').checked=false;
      if (${mode==='changed'}) byId('a').oninput=()=>{if(byId('a').value==='z') byId('b').value='tampered'};`);
    const first=f('One','textbox'), second=f('Two','textbox');
    const preview={action:'click',ref:f('Preview','button')};
    const checks = [check(f('A','checkbox')),check(f('B','checkbox'))];
    const changes=[{action:'fill',fields:[field(first,'x'),field(second,'y')]},{action:'setValue',ref:first,text:'z'}];
    const run = mode==='final' ? checks : mode==='overwrite' ? [...changes,{...preview,requires:[1]}]
      : ['subset','changed'].includes(mode) ? changes
      : [...checks,{...preview,requires:[1,2,{ref:checks[1].ref,checked:true}]}];
    if (['ok','subset'].includes(mode)) assert.equal((await plan(run)).finalVerified,true);
    else await assert.rejects(plan(run));
    assert.equal(await page('previews'),Number(mode==='ok'),mode);
    if (mode==='subset') assert.deepEqual(await page('[a.value,b.value]'),['z','y']);
    if (mode==='overwrite') assert.deepEqual(await page('[a.value,b.value]'),['','']);
  }
  for (const mode of ['ok','missing','partial','sensitive','mixed','duplicate']) {
    const f=await mount(fields+'<select multiple aria-label="Pick" id="pick"><option selected value="s">Shanghai</option>'+
      '<option selected value="b">Beijing</option></select>',`
      window.previews=0;byId('preview').onclick=()=>previews++;byId('a').value='abc';
      if (${mode==='mixed'}) byId('ca').indeterminate=true;
      if (${mode==='duplicate'}) byId('pick').add(new Option('other','s'));
      if (${mode==='sensitive'}) byId('a').autocomplete='one-time-code';`);
    const requires=[{ref:f('A','checkbox'),checked:true},{ref:f('One','textbox'),value:mode==='partial'?'ab':'abc'},
      {ref:f('Pick','listbox'),values:mode==='missing'?['s']:['b','s']}];
    const run=plan([{action:'click',ref:f('Preview','button'),requires}]);
    if (mode==='ok') await run;
    else await assert.rejects(run);
    assert.equal(await page('previews'),Number(mode==='ok'),mode);
  }
  console.log('PLAN_GUARDS_OK');
}
