import assert from 'node:assert/strict';

// Check approval and transition races through the registered Host pipeline.
// The transport is a stub. No high-risk script is sent to a real browser.
export async function verifyBlindHost(setup, A, B) {
  const cards = [];
  const { page, call, db } = await setup({ highRisk:true, approve: async request => {
    cards.push(request);
    return 'allowed-once';
  } });
  const prefix = ' '.repeat(500);
  const expression = prefix + "el.value = 'demo'; el.click(); form.requestSubmit(); fetch('/test')";
  const summary = '填写演示表格并申请审核';
  const args = { expression, summary, awaitPromise:true };
  const sent = [];
  page.onStep = (step,p) => { if(step==='Runtime.evaluate') sent.push(p); };
  page.beforeExecute = () => { args.expression='CHANGED'; args.awaitPromise=false; };
  await call('chrome_eval',args);
  assert.equal(sent.at(-1).expression,expression);
  assert.equal(sent.at(-1).awaitPromise,true);
  const card = cards[0];
  for (const text of [card.reason,card.displayReason.en,card.displayReason.zh,card.displayReason['zh-CN']]) {
    assert.ok(text.split('\n')[0].includes(summary));
    for (const flag of ['click','submit','network','value']) assert.ok(text.slice(0,200).includes(flag));
  }
  assert.doesNotMatch(JSON.stringify(db.state.audit), /演示表格|requestSubmit/);
  await call('chrome_eval',{expression:'document.title'});
  assert.equal(cards.length,2);
  assert.match(cards[1].displayReason.en,/unknown/);
  for(const summary of [' ', 'a\nb','\u202ehidden','z'.repeat(121),123]) {
    assert.equal(await call('chrome_eval',{expression:'1',summary}),'INVALID_ARGS');
  }
  assert.equal(cards.length,2);
  assert.equal(sent.length,2);
  for(const sameUrl of [true,false]) {
    const host=await setup({highRisk:true});
    host.page.requests.length=0;
    host.page.beforeExecute=()=>{
      host.page.loaderId='another';
      if(!sameUrl) host.tab.url=A+'/another';
    };
    await assert.rejects(host.call('chrome_eval',{expression,summary}),{code:'STALE_STATE'});
    assert.ok(!host.page.requests.includes('Runtime.evaluate'));
  }
  const denied = await setup({highRisk:true,approve:async ()=>'rejected'});
  denied.page.requests.length=0;
  assert.equal(await denied.call('chrome_eval',{expression,summary}),'APPROVAL_DENIED');
  assert.ok(!denied.page.requests.includes('Runtime.evaluate'));

  for (const mode of ['route','unchanged','mismatch','reload','cross','closed','revoked','other-error']) {
    const host=await setup({highRisk:true,grantB:true});
    let attempts=0;
    host.page.onStep=async step=>{
      if(step!=='Runtime.evaluate') return;
      attempts++;
      if(!['unchanged','reload'].includes(mode)) host.tab.url=(mode==='cross'?B:A)+'/private-result';
      if(mode==='reload') host.page.loaderId='reloaded';
      if(mode==='closed') host.page.tabs=[];
      if(mode==='revoked') await host.runSitesCommand('block '+A);
      if(mode==='mismatch') host.page.frameUrl=A+'/old';
      throw Object.assign(new Error(mode==='other-error'?'unrelated':'-32000 Inspected target navigated or closed'),{code:'CDP_COMMAND_FAILED'});
    };
    const result=host.call('chrome_eval',{expression:'demo()',summary:'Open local demo'});
    if(mode==='route'){
      const value=await result;
      assert.equal(value.url,A+'/private-result');
      assert.ok(value.navigated && value.refsInvalidated && value.resultKnown===false);
      assert.equal(value.value,null);
    } else await assert.rejects(result,error=>!error.message.includes('private-result'));
    assert.equal(attempts,1);
  }

  // Force a route change inside the AX read, independently of Chrome timings.
  for (const action of ['click','key']) for (const mode of ['same','cross','again']) {
    const host=await setup({grantB:true});
    let writes=0, reads=0;
    host.page.onStep=(step,params)=>{
      if (['mousePressed','rawKeyDown','keyDown'].includes(params?.type)) writes++;
      if(step!=='Accessibility.getFullAXTree') return;
      if(++reads===1 || mode==='again') {
        host.tab.url=(mode==='cross'?B:A)+'/next'+reads;
        host.page.loaderId='next'+reads;
      }
    };
    const result=host.act(action === 'click' ? {action,ref:'e1',observe:'full'} : {action,key:'Escape'});
    if(mode==='same') {
      const value=await result;
      assert.equal(value.observation.url,A+'/next1');
      assert.equal(value.navigated,true);
    } else await assert.rejects(result,{code:'STALE_STATE'});
    assert.equal(writes,1);
    assert.equal(reads,mode==='cross'?1:2);
  }
  console.log('BLIND_HOST_OK');
}
