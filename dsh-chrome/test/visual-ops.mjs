import assert from 'node:assert/strict';

export async function verifyVisualOps({host, cdp, evaluate, open}) {
  const page = expression => evaluate(cdp, expression);
  const screenshot = () => host.screenshot({interactive:true});
  const attempt = (view, extras) => host.act({action:'point', viewId:view.viewId, x:40, y:50, ...extras});
  const drag = {action:'drag', toX:160, toY:90};
  const mount = async () => page(`
    document.body.innerHTML='<canvas id="art" width="190" height="100" style="display:block;background:skyblue"></canvas><button id="save">Save</button>';
    window.trace=[];
    for (const name of ['mousedown','mouseup','click','mousemove']) {
      document.body.addEventListener(name, event => {
        if (name !== 'mousemove' || event.buttons) trace.push([name,event.target.id,event.clientX,event.clientY]);
      });
    }
    true`);
  await mount();
  assert.equal((await host.screenshot()).viewId, undefined);
  await assert.rejects(host.screenshot({interactive:true, fullPage:true}), {code:'INVALID_ARGS'});
  const view = await screenshot();
  assert.ok(view.viewId);
  assert.deepEqual([view.cssWidth, view.cssHeight],await page('[innerWidth,innerHeight]'));
  await assert.rejects(attempt(view,{x:0.5}),{code:'INVALID_ARGS'});
  await assert.rejects(attempt(view,{...drag,toX:40,toY:50}),{code:'INVALID_ARGS'});
  await assert.rejects(attempt(view,{ref:'e1'}),{code:'INVALID_ARGS'});

  const result = await attempt(await screenshot(),{observe:'diff'});
  assert.ok(result.refsInvalidated && result.observation?.snapshotId);
  assert.deepEqual(await page('trace'),[['mousedown','art',40,50],['mouseup','art',40,50],['click','art',40,50]]);
  const next = await screenshot();
  await page('trace.length=0');
  await attempt(next,drag);
  const trace = await page('trace');
  assert.deepEqual(trace[0],['mousedown','art',40,50]);
  assert.ok(trace.filter(([event])=>event==='mousemove').length >= 2);
  assert.deepEqual(trace.find(([event])=>event==='mouseup'),['mouseup','art',160,90]);
  await assert.rejects(attempt(next),{code:'STALE_STATE'});

  await page('trace.length=0');
  const obsolete = await screenshot();
  await screenshot();
  await assert.rejects(attempt(obsolete),{code:'STALE_STATE'});
  const current = await screenshot();
  await host.snapshot();
  await assert.rejects(attempt(current),{code:'STALE_STATE'});
  await assert.rejects(attempt(await screenshot(),{x:view.cssWidth}),{code:'INVALID_ARGS'});
  await assert.rejects(attempt(await screenshot(),{...drag,toY:134}),{code:'OBSCURED'});
  await assert.rejects(attempt(await screenshot(),{x:12,y:125}),{code:'OBSCURED'});
  await page(`art.outerHTML='<div id="panel"></div>';
      panel.attachShadow({mode:'closed'}).innerHTML='<button style="appearance:none;background:skyblue;border:0;width:140px;height:90px">Submit</button>';true`);
  await assert.rejects(attempt(await screenshot()),{code:'OBSCURED'});
  assert.equal(await page('trace.length'),0);
  await open('/wizard.html');
  await mount();
  await page("art.outerHTML='<iframe title=\"blocked\" srcdoc=\"<button>Save</button>\"></iframe>';true");
  await assert.rejects(attempt(await screenshot()),err=>['STALE_STATE','OBSCURED'].includes(err.code));
  await open('/wizard.html');
  await mount();
  await page(`document.body.innerHTML='<dialog open style="margin:0;padding:0"><canvas width="190" height="100"></canvas></dialog>';true`);
  await assert.rejects(attempt(await screenshot()),{code:'OBSCURED'});
  await assert.rejects(attempt(await screenshot(),drag),{code:'OBSCURED'});
  assert.equal(await page('trace.length'),0);
  await open('/wizard.html');
  await mount();
  // Two existing canvases can trade places without changing a PNG byte.
  for (const stacked of [true,false]) {
    await page(`window.second=art.cloneNode();
      second.id="second";
      document.body.append(second);
      second.style.cssText+=";position:absolute;left:0;top:${stacked ? 0 : 200}px";
      true`);
    const image = await screenshot();
    await page(stacked ? 'second.style.visibility="hidden"' :
      'art.style.cssText+=";position:relative;top:200px"; second.style.top="0px"');
    await assert.rejects(attempt(image),{code:'OBSCURED'});
    assert.equal(await page('trace.length'),0);
    await open('/wizard.html');
    await mount();
  }
  await page('art.onmousemove=e=>{ if(e.buttons && e.clientX===160) art.replaceWith(art.cloneNode()); };true');
  await assert.rejects(attempt(await screenshot(),drag),{code:'OBSCURED'});
  assert.equal(await page('trace.some(([name])=>name==="mouseup" || name==="click")'),false);
  await open('/wizard.html');
  await mount();
  await page("art.onmousedown=()=>art.replaceWith(art.cloneNode());true");
  await assert.rejects(attempt(await screenshot(),drag),{code:'OBSCURED'});
  assert.deepEqual(await page('trace'),[['mousedown','art',40,50]]);
  await open('/wizard.html');
  await mount();

  for (const mutation of [
    "art.style.background='red'",
    "document.body.style.height='4000px'; scrollTo(0,10)",
    'art.replaceWith(art.cloneNode())',
    "art.outerHTML='<a href=\"#forbidden\">'+art.outerHTML+'</a>'",
    "art.insertAdjacentHTML('afterend','<div style=\"position:fixed;inset:0\"></div>')",
  ]) {
    const image = await screenshot();
    await page(mutation+'; true');
    await assert.rejects(attempt(image),err=>['OBSCURED','STALE_STATE'].includes(err.code));
    assert.equal(await page('trace.length'),0);
    await open('/wizard.html');
    await mount();
  }
  await page("art.onmouseenter=()=>art.replaceWith(art.cloneNode());true");
  const hover = await screenshot();
  await assert.rejects(attempt(hover),{code:'OBSCURED'});
  const stop = host.lastAudit();
  assert.deepEqual([stop.actionClass,stop.decision,stop.reasonCode],['act.point','error','OBSCURED']);
  assert.equal(await page('trace.length'),0);
  const reload = await screenshot();
  await open('/wizard.html');
  await mount();
  await assert.rejects(attempt(reload),{code:'STALE_STATE'});
  // Only a fully released gesture may recover a later interrupted read.
  for (const extras of [{}, drag]) {
    await page(`trace.length=0;
      art.onmouseup = () => setTimeout(() => history.pushState({},'', '/wizard.html?released=${extras.action || 'point'}'), 50);
      true`);
    const moved = await attempt(await screenshot(),extras);
    assert.ok(moved.autoObserved && moved.navigated && moved.refsInvalidated);
    assert.equal(moved.observation.url,await page('location.href'));
    assert.deepEqual(await page('trace.filter(([e])=>e==="mousedown"||e==="mouseup").map(([e])=>e)'),['mousedown','mouseup']);
  }
  console.log('VISUAL_OPS_OK');
}
