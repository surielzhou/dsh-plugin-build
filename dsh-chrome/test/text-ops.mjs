import assert from 'node:assert/strict';

// Real DOM oracle. The plug-in has no component name, selector or fixture helper.
export async function verifyTextOps({ host, cdp, evaluate, ref }) {
  const page = expression => evaluate(cdp, expression);
  const plan = steps => host.act({ action: 'batch', steps });
  const snapshot = () => host.snapshot({ interactiveOnly: true });
  const target = async () => ref(await snapshot(), 'Draft');
  const act = async (action, args = {}) => host.act({ action, ref: await target(), ...args });
  async function mount(markup = '<textarea>red blue red</textarea>', hook = '') {
    await page(`(() => {
      const main = document.querySelector('main');
      main.innerHTML = ${JSON.stringify(markup)} + '<input aria-label="Guard" value="untouched">';
      const field = window.field = main.firstChild;
      const guard = window.guard = field.nextElementSibling;
      field.setAttribute('aria-label', 'Draft');
      window.effects = [];
      field.addEventListener('input', () => effects.push('input'));
      field.addEventListener('paste', e => effects.push(e.clipboardData.getData('text/plain')));
      ${hook}
    })()`);
  }
  const state = () => page('[field.value ?? field.textContent, guard.value, effects]');

  for (const action of ['setValue','type','replaceText']) {
    await mount('<input value="alpha">');
    const id = await target();
    const first = action === 'replaceText' ? {action,ref:id,oldText:'alpha',newText:'blue test blue'}
      : {action,ref:id,text:'blue test blue',...(action==='type' && {clear:true})};
    await plan([first,{action:'replaceText',ref:id,prefix:'test ',oldText:'blue',newText:'violet'}]);
    assert.equal((await state())[0],'blue test violet');
  }
  for (const oldText of ['missing','blue']) {
    await mount('<input value="alpha">','field.onfocus=()=>effects.push("focus")');
    const id = await target();
    await assert.rejects(plan([{action:'setValue',ref:id,text:'blue test blue'},
      {action:'replaceText',ref:id,oldText,newText:'wrong'}]),{code:'INVALID_ACTION'});
    assert.deepEqual(await state(),['alpha','untouched',[]]);
  }
  const local = {oldText:'red',newText:'新🙂',prefix:'blue '};
  const rich = body => '<div contenteditable="true" role="textbox">' + body + '</div>';
  const inline = rich('<span>red</span> blue <strong>red</strong>');
  for (const batch of [false,true]) {
    await mount(inline);
    const step = {action:'replaceText',ref:await target(),...local};
    const result = batch ? await plan([step]) : await host.act(step);
    if (!batch) assert.equal(result.localRange,true);
    assert.deepEqual(await state(), ['red blue 新🙂','untouched',['input']]);
    assert.equal(await page('field.innerHTML'), '<span>red</span> blue <strong>新🙂</strong>');
  }
  await mount(inline);
  const richRef = await target();
  await plan([{action:'selectText',ref:richRef,text:'red',prefix:'blue '},
    {action:'paste',ref:richRef,text:'green',expectedSelection:'red'}]);
  assert.equal(await page('field.innerHTML'), '<span>red</span> blue <strong>green</strong>');
  for (const [markup,action,args] of [
    [inline,'replaceText',{...local,prefix:''}], [inline,'setValue',{text:'overwrite'}],
    [rich('<span>red</span> blue <span contenteditable="false">red</span>'),'replaceText',local],
    [rich('<span>red</span> blue <span>r</span>ed'),'replaceText',local],
    [rich('<span hidden>red</span> blue <span>red</span>'),'replaceText',local],
  ]) {
    await mount(markup);
    const original = await page('field.innerHTML');
    await assert.rejects(act(action,args),{code:'INVALID_ACTION'});
    assert.equal(await page('field.innerHTML'),original);
    assert.deepEqual(await page('effects'),[]);
  }
  for (const markup of [undefined, '<input value="red blue red">', '<div contenteditable="plaintext-only" role="textbox">red blue red</div>']) {
    await mount(markup);
    for (const prefix of ['', 'missing']) {
      await assert.rejects(act('replaceText', {...local,prefix}), {code:'INVALID_ACTION'});
    }
    assert.equal((await act('replaceText',local)).verified, true);
    assert.deepEqual(await state(), ['red blue 新🙂', 'untouched', ['input']]);
    const replaced = await plan([{action:'replaceText',ref:await target(),oldText:'新🙂',newText:'violet'}]);
    assert.equal(replaced.batch.items[0].status, 'verified');
    assert.deepEqual(await state(), ['red blue violet', 'untouched', ['input','input']]);
  }
  for (const hook of ['field.readOnly = true', 'field.onbeforeinput = e => e.preventDefault()', 'field.oninput = () => field.value = "red blue red"']) {
    await mount(undefined, hook);
    await assert.rejects(act('replaceText',local));
    const [value, guard, effects] = await state();
    assert.deepEqual([value,guard], ['red blue red','untouched']);
    assert.ok(effects.length <= 1);
  }
  await mount();
  const same = await target();
  const selectLast = {action:'selectText',ref:same,text:'red',prefix:'blue '};
  await assert.rejects(plan([selectLast,{action:'type',ref:same,text:'skip'}]), {code:'INVALID_ARGS'});
  assert.deepEqual(await state(), ['red blue red','untouched',[]]);
  await plan([selectLast,{action:'paste',ref:same,text:'green',expectedSelection:'red'}]);
  assert.deepEqual(await state(), ['red blue green','untouched',['green','input']]);

  await mount('<input value="">');
  const single = await target();
  await assert.rejects(host.act({action:'fill',fields:[{ref:single,text:'wrong'}]}), {code:'INVALID_ACTION'});
  assert.ok((await host.act({action:'type',ref:single,text:'ok',pressEnter:true})).verified);
  assert.deepEqual(await state(),['ok','untouched',['input']]);
  await assert.rejects(host.act({action:'type',ref:single,text:'wrong'}),{code:'STALE_REF'});

  // A quiet field still returns a fresh view. Never trim the value check
  // or the feedback window when the page advertises asynchronous updates.
  await mount('<input value="old">');
  const changed = await act('setValue', {text:'new'});
  assert.ok(changed.autoObserved && changed.verified && changed.observation.snapshotId);
  assert.equal(changed.observation.settleState, 'quiet');
  ref(changed.observation, 'Draft', 'textbox');
  assert.deepEqual(await state(), ['new','untouched',['input']]);
  await mount(undefined, 'field.oninput = () => setTimeout(() => field.value = "reset", 150)');
  await assert.rejects(act('setValue', {text:'new'}), {code:'ACTION_FAILED'});
  assert.deepEqual(await state(), ['reset','untouched',['input']]);
  await mount(undefined, 'field.oninput = () => setTimeout(() => field.value = "reset", 150)');
  await assert.rejects(act('replaceText',local), {code:'ACTION_FAILED'});
  assert.deepEqual(await state(), ['reset','untouched',['input']]);
  await mount(undefined, `const feedback = document.createElement('p');
    feedback.role = 'status';
    main.append(feedback);
    field.oninput = () => setTimeout(() => feedback.textContent = 'Draft accepted', 280);`);
  const late = await act('setValue', {text:'new'});
  assert.ok(late.autoObserved && late.verified);
  assert.match(late.observation.text,/Draft accepted/);
  await mount(undefined, `field.oninput = () => setTimeout(() => {
    main.insertAdjacentHTML('beforeend','<button>Review draft</button>');
  }, 370);`);
  const explicit = await act('setValue',{text:'new', waitFor:{text:'Review draft'}});
  assert.ok(explicit.settled && explicit.verified && explicit.observation.snapshotId);
  assert.equal(explicit.observation.settleState,undefined);
  await mount();
  await assert.rejects(act('paste', { text: 'do not write' }), { code: 'INVALID_ACTION' });
  await assert.rejects(act('selectText', { text: 'red' }), { code: 'INVALID_ACTION' });
  const noDispatch = i => error => {
    assert.equal(error.code, 'INVALID_ACTION');
    if (i === 2) assert.deepEqual(error.batch.items[i], { status: 'failed', dispatched: false });
    else assert.ok(error.batch.items.every(item=>item.status==='unattempted' && !item.dispatched));
    return true;
  };
  await assert.rejects(plan([{ action: 'selectText', ref: await target(), text: 'red' }]), noDispatch(0));
  await assert.rejects(plan([{ action: 'paste', ref: await target(), text: 'skip' }]), noDispatch(0));
  assert.deepEqual(await state(), ['red blue red', 'untouched', []]);
  assert.equal((await act('focus')).focused, true);
  assert.equal(await page('document.activeElement===field'), true);
  const selection = await act('selectText', { text: 'red', prefix: 'blue ' });
  assert.equal(selection.verified, true);
  assert.deepEqual(await page('[field.selectionStart,field.selectionEnd]'), [9,12]);
  await assert.rejects(act('paste', { text: 'skip', expectedSelection: 'red' }), { code: 'INVALID_ACTION' });
  await assert.rejects(act('paste', { text: 'skip', expectedSelection: '' }), { code: 'INVALID_ACTION' });
  assert.equal((await act('paste', { text: '新🙂' })).verified, true);
  assert.deepEqual(await state(), ['red blue 新🙂', 'untouched', ['新🙂', 'input']]);
  await act('selectText', { text: 'blue' });
  await page('field.setSelectionRange(0,3)');
  await assert.rejects(act('paste', { text: 'skip', expectedSelection: 'blue' }), { code: 'INVALID_ACTION' });
  await act('paste', { text: 'orange', expectedSelection: 'red' });
  assert.deepEqual(await state(), ['orange blue 新🙂', 'untouched', ['新🙂', 'input', 'orange', 'input']]);

  for (const [selectionType, expected] of [['before','!red blue red'], ['after','red! blue red'], ['select','! blue red']]) {
    await mount('<div contenteditable="plaintext-only" role="textbox">red blue red</div>');
    const id = await target();
    const batch = await plan([
      { action: 'selectText', ref: id, text: 'red', suffix: ' blue', selectionType },
      { action: 'paste', ref: id, text: '!', expectedSelection: selectionType === 'select' ? 'red' : '' },
    ]);
    assert.deepEqual(batch.batch.items.map(item => item.status), ['verified','verified']);
    assert.deepEqual(await state(), [expected, 'untouched', ['!', 'input']]);
  }
  await mount('<input value="old">');
  assert.equal((await act('setValue', { text: 'new' })).verified, true);
  assert.deepEqual(await state(), ['new', 'untouched', ['input']]);
  assert.equal((await act('setValue', { text: '' })).verified, true);
  assert.deepEqual(await state(), ['', 'untouched', ['input','input']]);
  await mount('<input value="old">', 'field.onbeforeinput = event => event.preventDefault()');
  await assert.rejects(act('setValue', { text: '' }));
  await assert.rejects(act('type', { clear: true }));
  assert.deepEqual(await state(), ['old', 'untouched', []]);
  await mount('<input type="date" value="2027-02-03">');
  await assert.rejects(act('setValue', { text: '2027-02-29' }), { code: 'INVALID_ACTION' });
  assert.deepEqual(await state(), ['2027-02-03', 'untouched', []]);
  assert.equal((await act('setValue', { text: '2028-02-29' })).verified, true);
  assert.deepEqual(await state(), ['2028-02-29', 'untouched', ['input']]);

  await mount('<input value="old">', `field.onkeydown = event => {
    if (event.key === 'Enter') { effects.push(field.value); field.value = ''; }
  }`);
  const sent = await act('type', { text: 'next', clear: true, pressEnter: true });
  assert.ok(sent.verified && sent.pressedEnter);
  assert.deepEqual(await state(), ['', 'untouched', ['input', 'next']]);

  for (const hook of ['event.preventDefault()', 'guard.focus()', 'field.setSelectionRange(0, 0)',
    'field.setAttribute("aria-label", "Different row")']) {
    await mount(undefined, 'field.onpaste = event => { ' + hook + ' }');
    const id = await target();
    await assert.rejects(plan([{ action: 'selectText', ref: id, text: 'blue' }, { action: 'paste', ref: id, text: 'green' }]));
    assert.deepEqual(await state(), ['red blue red', 'untouched', ['green']]);
  }
  await mount(undefined, `field.onpaste = event => {
    event.preventDefault();
    field.setRangeText(event.clipboardData.getData('text/plain'));
  }`);
  await act('selectText', { text: 'blue' });
  await act('paste', { text: 'handled' });
  assert.deepEqual(await state(), ['red handled red', 'untouched', ['handled']]);
  await mount(undefined, `field.onselect = () => setTimeout(() => {
    if (field.selectionStart !== 0) field.setSelectionRange(0, 1);
  }, 20)`);
  const id = await target();
  await assert.rejects(plan([
    { action: 'selectText', ref: id, text: 'blue' }, { action: 'wait', ms: 100 },
    { action: 'paste', ref: id, text: 'changed' },
  ]), noDispatch(2));
  assert.deepEqual(await state(), ['red blue red', 'untouched', []]);
  await mount();
  const draft = await target();
  await assert.rejects(plan([
    { action: 'selectText', ref: draft, text: 'blue' },
    { action: 'paste', ref: draft, text: 'changed', expectedSelection: 'wrong' },
  ]), noDispatch(1));
  assert.deepEqual(await state(), ['red blue red', 'untouched', []]);

  // Rolling back a controlled input must not be reported as successful.
  for (const action of ['type', 'setValue']) {
    await mount('<input value="old">', 'field.oninput = () => field.value = "old"');
    await assert.rejects(act(action, { text: 'new' }), { code: 'ACTION_FAILED' });
    const id = await target();
    await assert.rejects(plan([{ action, ref: id, text: 'new' }]));
    assert.deepEqual(await state(), ['old', 'untouched', ['input','input']]);
  }
  await mount('<div contenteditable="true" role="textbox"><b>rich</b></div>');
  await assert.rejects(act('setValue', { text: 'erase' }));
  assert.equal(await page('field.innerHTML'), '<b>rich</b>');
  console.log('TEXT_OPS_OK');
}
