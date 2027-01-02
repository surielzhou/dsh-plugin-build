// Real DOM and trusted input through the Host. The oracle reads state independently.
import assert from 'node:assert/strict';

import {verifyGuards} from './plan-guards.mjs';
import {verifyEditor} from './editable.mjs';
import {fixture as editorFixture} from './blind-editor.mjs';

export async function verifyPlan({host, cdp, evaluate, ref, counts}) {
  const page = expression => evaluate(cdp, expression);
  const snapshot = () => host.snapshot({interactiveOnly:true});
  const plan = steps => host.act({action:'batch', steps});
  const mount = async () => {
    await page(`document.querySelector('main').innerHTML = '<form id="demo"><label>First<input id="first"></label><label>Last<input id="last"></label><label>Other<input id="other"></label><label>Active<input id="activeFlag" type="checkbox"></label><label>Region<select id="regionPick"><option>North</option><option>South</option></select></label><label>Delivery<input role="combobox" id="pick" aria-controls="choices" aria-expanded="false"></label><button type="button" id="show">Options</button><button id="send">Submit</button></form><div id="choices" role="listbox" hidden><div role="option">Express</div></div><p id="result"></p>';
    window.sent=0; demo.onsubmit=e=>{e.preventDefault();window.sent++}; show.onclick=()=>result.textContent='Options opened';
    pick.onclick=()=>{choices.hidden=false;pick.setAttribute('aria-expanded','true')};
    choices.firstChild.onclick=()=>{pick.value='Express';choices.hidden=true;pick.setAttribute('aria-expanded','false')};true`);
    const view=await snapshot();
    return (name,role)=>ref(view,name,role);
  };
  await verifyEditor({host, cdp, evaluate, ref});
  {
    const find = await mount();
    const first = find('First','textbox'), last = find('Last','textbox');
    const receipt = await plan([
      {action:'fill',fields:[{ref:first,text:'a'},{ref:last,text:'b'}]},
      {action:'setValue',ref:first,text:'c'},
    ]);
    assert.deepEqual(receipt.verification.goals,[{step:1,field:2,scope:'value'},{step:2,scope:'value'}]);
    assert.equal(receipt.verification.state,'verified');
    assert.equal(receipt.verification.outcome,'unknown');
  }
  await verifyGuards({host, cdp, evaluate, ref});
  {
    const old = await page(`(${editorFixture})('monaco')`);
    await page(`window.guardBox=document.querySelector('main input');guardBox.checked=true;
      document.querySelector('main textarea').onfocus=()=>{guardBox.checked=false};true`);
    const view = await snapshot();
    await assert.rejects(plan([{action:'setValue',ref:ref(view,'Source','textbox'),text:'unexpected',
      requires:[{ref:ref(view,'Start','checkbox'),checked:true}]}]), {code:'STALE_REF'});
    assert.equal(await page('guardBox.checked'),false);
    assert.deepEqual(await page('editorEvidence()'), [old,0,'untouched',0]);
    await page('delete window.monaco');
  }
  for (const action of ['select','choose']) {
    const find = await mount();
    const input = action === 'select' ? {ref:find('Region','combobox'),values:['South']}
      : {ref:find('Delivery','combobox'),option:'Express'};
    host.dropReply('Accessibility.getFullAXTree');
    const result = await host.act({action,...input,observe:'full'});
    assert.deepEqual(result.selected, input.values ?? input.option);
    assert.equal(result.verified, true);
    assert.equal(result.refsInvalidated, true);
    assert.equal(result.observationError, 'TIMEOUT');
    assert.deepEqual(result.verification.goals,[{step:1,scope:'selection'}]);
    assert.ok(!result.observation);
  }
  {
    const find = await mount();
    await page("regionPick.onchange=()=>regionPick.value='North';true");
    await assert.rejects(host.act({action:'select',ref:find('Region','combobox'),values:['South']}),{code:'ACTION_FAILED'});
  }
  // The browser received the event. Only the reply to the Host is lost.
  for (const phase of ['mousePressed','mouseReleased','capture']) {
    const find = await mount();
    await page(`window.hits=[0,0,0];send.onpointerdown=e=>{hits[0]++;if(${phase==='capture'}) send.setPointerCapture(e.pointerId)};
      send.onclick=()=>hits[1]++; show.onclick=()=>hits[2]++; true`);
    host.dropReply(phase==='capture' ? 'mousePressed' : phase);
    await assert.rejects(host.act({action:'click',ref:find('Submit','button')}), error =>
      error.code==='TIMEOUT' && !error.retryable && /do not repeat/.test(error.message));
    assert.deepEqual(host.lastAudit().delivery, {sent:2,acknowledged:1,releases:1});
    const hits = await page('[...hits,window.sent]');
    if (phase==='capture') {
      assert.equal(hits[0],1);
      assert.equal(hits[2],0);
      assert.ok(hits[1]<=1 && hits[3]<=1);
    } else assert.deepEqual(hits,phase==='mousePressed' ? [1,0,0,0] : [1,1,0,1]);
    console.log('INPUT_LOSS',phase,hits);
  }
  for (const observe of ['diff','none']) {
    const find = await mount();
    host.dropReply('Input.insertText');
    await assert.rejects(host.act({action:'batch', observe, steps:[
      {action:'setValue',ref:find('First','textbox'),text:'45'},
      {action:'click',ref:find('Options','button'),requires:[1]},
    ]}), error=>{
      assert.equal(error.code,'TIMEOUT');
      assert.equal(error.valueMatched,true);
      assert.equal(Boolean(error.observation?.snapshotId),observe==='diff');
      assert.deepEqual(error.batch.items.map(i=>i.status),['unknown','unattempted']);
      assert.equal(error.retryable,false);
      return true;
    });
    assert.deepEqual(await page('[first.value,result.textContent]'),['45','']);
    assert.equal(host.lastAudit().valueMatched,true);
  }
  const field=await mount();
  const first=field('First','textbox'), last=field('Last','textbox'), active=field('Active','checkbox');
  const steps=[
    {action:'fill',fields:[{ref:first,text:'Lin'},{ref:last,text:'Chen'}]},
    {action:'type',ref:field('Other','textbox'),text:'Blue',clear:true},
    {action:'key',ref:field('Other','textbox'),key:'ArrowLeft'},
    {action:'check',ref:active,checked:true},
    {action:'select',ref:field('Region','combobox'),values:['South']},
    {action:'choose',ref:field('Delivery','combobox'),option:'Express'},
    {action:'scroll',ref:field('Options','button')},
    {action:'click',ref:field('Options','button'),waitFor:{text:'Options opened'}},
    {action:'wait',for:'Options opened',ms:500}
  ];
  const done=await plan(steps);
  assert.deepEqual(done.verification.conditions,[8,9]);
  assert.deepEqual(done.batch.items.map(item=>item.status), [
    'verified','verified','completed','verified','verified','verified','completed','completed','completed'
  ]);
  assert.deepEqual(done.batch.items.map(item=>item.dispatched), steps.map(s=>s.action!=='wait'));
  assert.ok(done.observation.snapshotId);
  assert.equal(done.observation.reads.partial,0);
  assert.ok(done.observation.timing.fullMs>=0 && done.observation.timing.partialMs===0);
  assert.match(done.observation.text,/Express/);
  assert.match(done.observation.text,/Chen/);
  assert.deepEqual(await page('[first.value,last.value,document.getElementById("other").value,activeFlag.checked,regionPick.value,pick.value,result.textContent,window.sent]'),
    ['Lin','Chen','Blue',true,'South','Express','Options opened',0]);
  await assert.rejects(plan([{action:'check',ref:active,checked:true}]), {code:'STALE_REF'});
  for(const bad of ['submit','replaced','focus','rollback','hidden']){
    const find=await mount();
    const flag={action:'check',ref:find('Active','checkbox'),checked:true};
    const write={action:'type',ref:find('First','textbox'),text:'unexpected',clear:true};
    const click={action:'click',ref:find('Submit','button')};
    let actions=[flag,write];
    if(bad==='submit') actions=[flag,click];
    if(bad==='replaced') await page('activeFlag.onchange=()=>first.replaceWith(first.cloneNode(true));true');
    if(bad==='focus') actions=[{action:'key',ref:write.ref,key:'a'},flag];
    if(bad==='rollback') await page('activeFlag.onchange=()=>activeFlag.checked=false;true');
    if(bad==='hidden') await page("first.style.display='none';true");
    await assert.rejects(plan(actions), error => {
      const statuses={
        submit:['unattempted','unattempted'], hidden:['unattempted','unattempted'],
        replaced:['verified','failed'], focus:['unattempted','unattempted'], rollback:['unknown','unattempted'],
      };
      assert.deepEqual(error.batch.items.map(item=>item.status),statuses[bad],bad);
      assert.equal(error.retryable,false);
      assert.ok(!JSON.stringify(error.batch).includes('unexpected'));
      return true;
    });
    assert.deepEqual(await page('[first.value,window.sent]'),['',0],bad);
    if(['submit','hidden','focus'].includes(bad)) assert.equal(await page('activeFlag.checked'),false,bad);
  }
  // Same four writes and one final state oracle. Alternate order and count
  // all tool calls, including the starting snapshot, without model latency.
  for (let pair=1; pair<=3; pair++) {
    for (const batch of pair%2 ? [false,true] : [true,false]) {
      const initial={...counts};
      const start=performance.now();
      let find=await mount();
      const build=[
        () => ({action:'type',ref:find('First','textbox'),text:'Lin',clear:true}),
        () => ({action:'select',ref:find('Region','combobox'),values:['South']}),
        () => ({action:'choose',ref:find('Delivery','combobox'),option:'Express'}),
        () => ({action:'click',ref:find('Active','checkbox')}),
      ];
      if(batch) await host.act({action:'batch',steps:build.map(fn=>fn()),observe:'full'});
      else for(const fn of build) {
        const {observation}=await host.act({...fn(),observe:'full'});
        find=(name,role)=>ref(observation,name,role);
      }
      const ms=Math.round(performance.now()-start);
      assert.deepEqual(await page('[first.value,regionPick.value,pick.value,activeFlag.checked,window.sent]'),
        ['Lin','South','Express',true,0]);
      const delta=Object.fromEntries(Object.keys(initial).map(k=>[k,counts[k]-initial[k]]));
      assert.equal(delta.act+delta.snapshot,batch?2:5);
      console.log('MIXED_PAIR', JSON.stringify({pair,batch,ms,...delta}));
    }
  }
  const url=await page('location.href');
  for(const action of ['navigate','back','forward','reload']){
    const last={action, ...(action==='navigate' && {url:url+'?p=2'})};
    const answer=await plan([{action:'wait',ms:1},last]);
    assert.equal(answer.batch.items.length,2);
    assert.equal(answer.url, action==='back'?url:url+'?p=2');
    assert.ok(answer.observation.snapshotId);
  }
  // Reclaim last. The old owner may no longer send even a cleanup release.
  for (const change of ['cancel','reclaim']) {
    const find=await mount();
    await page('window.hits=[0,0,0];send.onpointerdown=()=>hits[0]++;send.onclick=()=>hits[1]++;show.onclick=()=>hits[2]++;true');
    const controller = new AbortController();
    host.onPress(change==='cancel' ? ()=>controller.abort() : host.reclaim);
    await assert.rejects(host.act({action:'click',ref:find('Submit','button')},controller.signal),
      {code:change==='cancel'?'CANCELLED':'CONNECTION_LOST'});
    const {delivery} = host.lastAudit();
    assert.equal(delivery.releases,Number(change==='cancel'));
    const hits=await page('[...hits,window.sent]');
    assert.deepEqual(hits,[1,0,0,0]);
    console.log('INPUT_LOSS',change,hits);
  }
  console.log('FORM_PLAN_OK', steps.map(s=>s.action), 'navigation 4, negative 5');
}
