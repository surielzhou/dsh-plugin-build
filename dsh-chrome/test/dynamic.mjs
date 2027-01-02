import assert from 'node:assert/strict';

export async function verifyDynamic({host, cdp, evaluate, ref}) {
  const page = expression => evaluate(cdp, expression);
  const open = async (html, script = '', delay = 320) => {
    await page(`document.body.innerHTML = '<button id="launch">Open</button><main></main>';
      window.log = [];
      window.panel = document.querySelector("main");
      launch.onclick = () => {
        log.push("open");
        setTimeout(() => {panel.innerHTML = ${JSON.stringify(html)}; ${script}}, ${delay});
      };
      panel.addEventListener('mousedown', e => log.push(e.target.textContent || 'pressed'));
      true`);
    return ref(await host.snapshot({interactiveOnly:true}), 'Open', 'button');
  };
  const next = { action: 'click', locator:{role:'button',name:'Preview'} };
  const plan = (id, step = next) => host.act({action:'batch', steps:[{action:'click',ref:id}, step]});
  const button = '<button>Preview</button>';
  // A matching background button must neither veto a scoped target nor substitute for it.
  for (const mode of ['linked','toggle','missing','duplicate','swapped','unlinked','unproven','renamed']) {
    await page(`document.body.innerHTML='<button id="launch" aria-expanded="false" aria-controls="panel">Open</button><button id="outside">Preview</button><div id="panel" hidden></div>';
      window.panel = document.querySelector('#panel');window.log=[];
      outside.onclick=()=>log.push('outside');
      launch.onclick=()=>{
        log.push('open');panel.hidden=false;launch.setAttribute('aria-expanded','true');
        panel.innerHTML=${JSON.stringify(button.repeat(mode==='missing'?0:mode==='duplicate'?2:1))};
        panel.onclick=()=>log.push('inside');
        if (${['toggle','swapped','unproven','renamed'].includes(mode)}) {
          launch.textContent='Close';launch.setAttribute('aria-label','Hide options');
          if (${mode==='unproven'}) launch.removeAttribute('aria-expanded');
          if (${mode==='renamed'}) launch.id='different';
        }
        if (${mode==='swapped'}) launch.setAttribute('aria-controls','outside');
      };
      if (${mode==='unlinked'}) launch.removeAttribute('aria-controls');true`);
    const id=ref(await host.snapshot({interactiveOnly:true}),'Open','button');
    const action=plan(id,{...next,locator:{...next.locator,openedBy:1}});
    const allowed = mode==='linked' || mode==='toggle';
    if (allowed) await action;
    else await assert.rejects(action);
    assert.deepEqual(await page('log'),allowed?['open','inside']:mode==='unlinked'?[]:['open'],mode);
  }
  const first = await open(button);
  const reply = await plan(first);
  assert.deepEqual(reply.batch.items.map(i=>i.status),['completed','completed']);
  assert.ok(reply.observation.snapshotId);
  assert.deepEqual(await page('log'),['open','Preview']);
  await assert.rejects(host.act({action:'click',ref:first}),{code:'STALE_REF'});

  const keyboard = await open(button,'',60);
  await page('launch.focus(); true');
  const keyed = await host.act({action:'batch', steps:[
    {action:'key',ref:keyboard,key:'Space'},next,
  ]});
  assert.ok(keyed.observation.snapshotId);
  assert.deepEqual(await page('log'),['open','Preview']);

  const waiting = await open(button, `setTimeout(() => {
    log.push("ready");
    panel.insertAdjacentHTML('afterend','<p>Finished loading</p>');
  }, 260)`, 30);
  const afterReady = await host.act({action:'batch', steps:[
    {action:'click',ref:waiting,waitFor:{text:'Finished loading'}}, next,
  ]});
  assert.deepEqual(await page('log'),['open','ready','Preview']);
  assert.ok(afterReady.observation.snapshotId);

  const check = await open('<input aria-label="Flag" type="checkbox">');
  const checked = await plan(check,{action:'check',locator:{role:'checkbox',name:'Flag'},checked:true});
  assert.equal(checked.batch.items[1].status,'verified');
  assert.equal(await page('panel.firstChild.checked'),true);

  // A late match must be new, unique and non-submitting. A replacement
  // on hover must not inherit the previously pinned node's authorization.
  for (const [html, script] of [
    [button+button], ['<form>'+button+'</form>'],
    [button, 'panel.firstChild.onmouseenter = e => e.target.replaceWith(e.target.cloneNode(true))'],
    [button, 'panel.firstChild.onmouseenter = () => panel.insertAdjacentHTML("beforeend", "<button>Preview</button>")'],
    ['<button disabled>Preview</button>'], ['<button>Previous</button>'],
  ]) {
    await assert.rejects(plan(await open(html,script)), error => {
      assert.deepEqual(error.batch?.items.map(i=>[i.status,i.dispatched]),[['completed',true],['failed',false]]);
      assert.ok(['STALE_REF','INVALID_ACTION','TIMEOUT'].includes(error.code),error.code);
      return true;
    });
    assert.deepEqual(await page('log'),['open']);
  }
  const id = await open(button);
  await page(`panel.innerHTML = '${button}'`);
  await assert.rejects(plan(id), {code:'INVALID_ACTION'});
  assert.deepEqual(await page('log'), []);

  // A new route must not inherit a pending target, even if its
  // accessible name and role are identical to the planned ones.
  const navigating = await open(button, "history.pushState({},'', '/wizard.html?new-route')", 60);
  await assert.rejects(plan(navigating), error => {
    assert.ok(['STALE_REF','STALE_STATE'].includes(error.code),error.code);
    assert.equal(error.batch.items[1].dispatched,false);
    return true;
  });
  assert.deepEqual(await page('log'),['open']);

  // Initial occlusion may allow another point on the same target. A new
  // overlay after hover must stop that press even with other points free.
  // The preceding plan leaves the pointer over the old Open button.
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:600,y:300});
  const covered = await open('');
  await page(`launch.style='width:240px;position:relative';
    const block=document.createElement("span");
    block.style='position:fixed;left:110px;top:0;width:45px;height:60px;background:black';
    document.body.append(block);
    launch.onmouseenter=()=>{ block.style.left="0";block.style.width="240px" };
    document.addEventListener("mousedown",()=>log.push("pressed"),{once:true});true`);
  await assert.rejects(host.act({action:'click',ref:covered}),{code:'OBSCURED'});
  assert.deepEqual(await page('log'),[]);
  console.log('DYNAMIC_OK');
}
