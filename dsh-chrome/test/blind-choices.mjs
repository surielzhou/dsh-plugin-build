import assert from 'node:assert/strict';

// Isolated page only. Event evidence is recorded outside the plugin.
export function mount(mode) {
  const root = document.querySelector('main');
  root.innerHTML = `
    <div id="box" role="combobox" aria-controls="portal" aria-expanded="false"
         aria-label="Colors" style="display:grid;width:260px;min-height:44px;position:relative"></div>
    <div id="popup" style="position:relative;width:200px"></div>
    <section aria-label="Checks">
      <div style="display:inline-block;position:relative"><input id="first" aria-label="A" type="checkbox"></div>
      <div style="display:inline-block;position:relative"><input id="second" aria-label="B" type="checkbox"></div>
    </section>
    <div style="display:inline-block;position:relative"><button id="twice">Twice</button></div>
    <button id="other">Other</button>`;
  const byId = id => document.getElementById(id);
  const box = byId('box'), popup = byId('popup');
  const cover = parent => parent.insertAdjacentHTML('beforeend',
    '<button id="block" type="button" style="position:absolute;inset:0;z-index:1;margin:0;padding:0">X</button>');
  window.presses = [];
  root.onmousedown = e => presses.push(e.target.id);
  if (mode === 'twice') byId('twice').onclick = e => cover(e.target.parentNode);
  if (mode === 'first' || mode === 'second') cover(byId(mode).parentNode);
  const multi = ['tags', 'list', 'removed', 'lost'].includes(mode);
  const tag = name => mode === 'list'
    ? '<li><span>' + name + '</span><button type="button">Remove</button></li>'
    : '<span>' + name + '<span role="button" tabindex="0">×</span></span>';
  if (multi) {
    box.innerHTML = mode === 'list' ? '<ul id="tags"></ul>' : '<div><div id="tags"></div></div>';
    byId('tags').style.cssText = 'display:flex;margin:0;padding:0';
    byId('tags').innerHTML = tag('Red');
  }
  box.insertAdjacentHTML('beforeend', '<input type="hidden"><input id="editor" style="height:72px">');
  if (mode === 'blocked') cover(box);
  box.onclick = () => {
    box.setAttribute('aria-expanded', 'true');
    popup.innerHTML = '<div id="portal" role="listbox"><div id="opt" role="option">Blue</div></div>';
    if (multi) byId('portal').setAttribute('aria-multiselectable', 'true');
    if (mode === 'option') cover(popup);
    byId('opt').onclick = () => {
      if (multi) {
        if (mode === 'lost') {
          byId('tags').replaceChildren();
          // A live announcement of the deleted value is not a retained tag.
          box.insertAdjacentHTML('beforeend', '<span aria-live="polite">Red</span>');
        }
        byId('tags').insertAdjacentHTML('beforeend', tag('Blue'));
      } else byId('editor').value = 'Blue';
      if (mode === 'removed') box.removeAttribute('aria-expanded');
      else box.setAttribute('aria-expanded', 'false');
      popup.replaceChildren();
    };
  };
}

export async function verifyChoices({ host, cdp, evaluate, ref }) {
  const page = expression => evaluate(cdp, expression);
  async function setup(mode) {
    await page(`(${mount})("${mode}")`);
    const view = await host.snapshot({ interactiveOnly: true });
    return (name, role) => ref(view, name, role);
  }
  const choose = find => ({ action: 'choose', ref: find('Colors', 'combobox'), option: 'Blue' });
  for (const mode of ['tags', 'list', 'removed', 'lost', 'echo']) {
    const find = await setup(mode);
    const result = host.act(choose(find));
    if (mode === 'lost' || mode === 'echo') {
      await assert.rejects(result, { code: 'TIMEOUT', message: /not confirmed/ });
    } else {
      assert.equal((await result).selected, 'Blue');
      assert.deepEqual(await page('[...document.querySelector("#tags").children].map(el => el.firstChild.textContent)'),
        ['Red', 'Blue']);
    }
    assert.deepEqual(await page('presses'), ['editor', 'opt'], mode);
  }

  // A refusal before the first press preserves unrelated refs. After opening
  // a choice, pressing once in a double click, or writing A, they must expire.
  for (const [mode, kind, expected] of [
    ['blocked', 'choose', []], ['option', 'choose', ['editor']], ['twice', 'click', ['twice']],
    ['first', 'steps', []], ['second', 'steps', ['first']],
    ['first', 'targets', []], ['second', 'targets', ['first']],
  ]) {
    const find = await setup(mode);
    const targets = ['A', 'B'].map(name => ({ ref: find(name, 'checkbox'), checked: true }));
    const action = kind === 'click' ? { action: 'click', ref: find('Twice', 'button'), clickCount: 2 }
      : kind === 'choose' ? choose(find)
      : kind === 'steps' ? { action: 'batch', steps: targets.map(t => ({ action: 'check', ...t })) }
      : { action: 'batch', targets };
    await assert.rejects(host.act(action), { code: 'OBSCURED' });
    assert.deepEqual(await page('presses'), expected, mode + '/' + kind);
    const other = host.act({ action: 'click', ref: find('Other', 'button') });
    if (expected.length) await assert.rejects(other, { code: 'STALE_REF' });
    else await other;
    assert.deepEqual(await page('presses'), expected.length ? expected : ['other']);
  }
  console.log('BLIND_CHOICES_OK');
}
