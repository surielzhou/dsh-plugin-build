import assert from 'node:assert/strict';

export async function verifyDynamic({host, cdp, evaluate, ref}) {
  const page = expression => evaluate(cdp, expression);
  const open = async (html, script = '') => {
    await page(`document.body.innerHTML = '<button id="launch">Open</button><main></main>';
      window.log = [];
      window.panel = document.querySelector("main");
      launch.onclick = () => {
        log.push("open");
        setTimeout(() => {panel.innerHTML = ${JSON.stringify(html)}; ${script}}, 320);
      };
      panel.addEventListener('mousedown', e => log.push(e.target.textContent || 'pressed'));
      true`);
    return ref(await host.snapshot({interactiveOnly:true}), 'Open', 'button');
  };
  const next = { action: 'click', locator:{role:'button',name:'Preview'} };
  const plan = (id, step = next) => host.act({action:'batch', steps:[{action:'click',ref:id}, step]});
  const button = '<button>Preview</button>';
  const first = await open(button);
  const reply = await plan(first);
  assert.deepEqual(reply.batch.items.map(i=>i.status),['completed','completed']);
  assert.ok(reply.observation.snapshotId);
  assert.deepEqual(await page('log'),['open','Preview']);
  await assert.rejects(host.act({action:'click',ref:first}),{code:'STALE_REF'});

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

  // Initial occlusion may allow another point on the same target. A new
  // overlay after hover must stop that press even with other points free.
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
