import assert from 'node:assert/strict';

// Fixture setup and independent checks use the harness. The agent-facing
// path only takes AX snapshots, clicks, types and follows a frozen cursor.
export async function verifySpa({host,cdp,evaluate,ref}) {
  const page = expression => evaluate(cdp, expression);
  await page(`(() => {
    const main = document.querySelector('main');
    main.innerHTML = '<form aria-label="Archive"></form><form aria-label="Current step"><button type="button">Validate</button><input aria-label="Filter"></form>';
    main.firstChild.innerHTML = Array.from({length:480},(_,i)=>'<input aria-label="Archived field '+i+'">').join('');
    const trigger = main.querySelector('button');
    trigger.focus();
    window.presses = 0;
    trigger.onclick = () => {
      window.presses++;
      main.setAttribute('aria-busy','true');
      setTimeout(() => {
        const panel = document.createElement('section');
        panel.style.cssText='position:fixed;top:1em;right:0;width:22em;background:white;z-index:5';
        panel.setAttribute('role','dialog');
        panel.setAttribute('aria-label','Validation details');
        document.body.append(panel);
        setTimeout(() => {
          panel.innerHTML = '<h2>Validation finished</h2><input aria-label="Query name"><p role="status">Ready</p><button>Save result</button>';
          const input = panel.querySelector('input'), status = panel.querySelector('p');
          input.oninput = () => setTimeout(() => status.textContent = 'Name accepted', 280);
          panel.querySelector('button').onclick = () => setTimeout(() => status.textContent = 'Saved locally', 280);
          main.removeAttribute('aria-busy');
        },320);
      },60);
    };
    return true;
  })()`);
  const start = await host.snapshot({maxChars:500});
  assert.ok(start.cursor);
  const trigger = ref(start,'Validate','button');
  const drawer = (await host.act({action:'click',ref:trigger,observe:'diff'})).observation;
  assert.equal(drawer.settleState,'widen');
  assert.equal(drawer.reads.full,1);
  assert.match(drawer.text,/Validation finished/);
  ref(drawer,'Query name','textbox');
  const scope = await host.snapshot({within:ref(drawer,'Validation details','dialog')});
  assert.equal(scope.truncated,false);
  assert.match(scope.text,/Validation finished/);
  assert.doesNotMatch(scope.text,/Archived field/);
  const typed = (await host.act({action:'type',ref:ref(scope,'Query name','textbox'),
    text:'Example',observe:'diff'})).observation;
  assert.equal(typed.settleState,'widen');
  assert.match(typed.text,/Name accepted/);
  const saved = (await host.act({action:'click',ref:ref(typed,'Save result','button'),observe:'full'})).observation;
  assert.match(saved.text,/Saved locally/);
  assert.equal(await page('window.presses'),1);
  const first = await host.snapshot({maxChars:500});
  assert.ok(first.cursor);
  ref(first,'Validation details','dialog');
  await page(`document.querySelector('main form').replaceChildren(); true`);
  const second = await host.snapshot({cursor:first.cursor,maxChars:500});
  assert.match(second.text,/Archived field/);
  assert.deepEqual(second.reads,{full:0,partial:0,text:0});
  await assert.rejects(host.snapshot({cursor:first.cursor}),{code:'STALE_STATE',message:/already used/});
  await host.snapshot();
  await assert.rejects(host.snapshot({cursor:second.cursor}),{code:'STALE_STATE',message:/newer snapshot/});
  await page(`document.title = 'Repository description';
    document.querySelector('main form').innerHTML = '<input aria-label="Archived">'.repeat(480);
    const panel = document.querySelector('section[role=dialog]');
    panel.removeAttribute('role'); panel.removeAttribute('aria-label');
    document.activeElement.blur(); true`);
  const ordinary = await host.snapshot({maxChars:500});
  assert.match(ordinary.text,/Repository description/);
  assert.match(ordinary.text,/Validation finished/);
  ref(ordinary,'Save result','button');
  console.log('BLIND_SPA_OK', {archivedFields:480, explicitWaits:0, validationClicks:1});
}
