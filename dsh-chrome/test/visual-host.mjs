import assert from 'node:assert/strict';
import { mock } from 'node:test';

export async function verifyVisualHost(setup, getBridge, origin) {
  for (const mode of ['once', 'expired', 'claim', 'revoke', 'cancel', 'lost-reply', 'resolve']) {
    const {call, claim, page, runSitesCommand, db} = await setup();
    const bridge = getBridge();
    const request = bridge.request;
    bridge.request = async (method, payload, options) => {
      const step = payload.method;
      if (step === 'Page.createIsolatedWorld') return {result:{executionContextId:9}};
      if (step === 'DOM.getNodeForLocation') return {result:{backendNodeId:17,frameId:'main'}};
      const answer = await request(method, payload, options);
      if (step === 'Page.getFrameTree') answer.result.frameTree.frame.id = 'main';
      if (step === 'Runtime.evaluate') return {result:{result:{objectId:'visual'}}};
      if (step === 'Runtime.callFunctionOn') {
        const value = payload.params.arguments[0].value ? true : {cssWidth:800,cssHeight:600};
        return {result:{result:{value}}};
      }
      return answer;
    };
    const {viewId} = await call('chrome_screenshot',{interactive:true});
    const args = mode === 'resolve' ? {action:'point',viewId,x:25,y:30}
      : {action:'drag',viewId,x:25,y:30,toX:80,toY:95};
    if (mode === 'once') {
      await runSitesCommand('revoke '+origin);
      assert.equal(await call('chrome_act',args),'SITE_NOT_AUTHORIZED');
      continue;
    }
    if (mode === 'claim') await claim();
    const events = [];
    const controller = new AbortController();
    page.onStep = async (step,params,_,options) => {
      if (step === 'DOM.resolveNode' && events.includes('mousePressed')) {
        throw Object.assign(Error('Node gone'),{code:'CDP_COMMAND_FAILED'});
      }
      if (step !== 'Input.dispatchMouseEvent') return;
      events.push(params.type);
      if (params.type === 'mouseMoved' && mode === 'revoke') await runSitesCommand('block '+origin);
      if (params.type === 'mouseReleased') {
        assert.equal(options.signal,undefined);
        assert.deepEqual([params.x,params.y],[-1,-1]);
      }
      if (params.type !== 'mousePressed') return;
      if (mode === 'cancel') controller.abort();
      if (mode === 'lost-reply') throw Object.assign(Error('Delayed input'),{code:'TIMEOUT'});
    };
    const now = Date.now();
    const clock = mode === 'expired' && mock.method(Date,'now',()=>now+30000);
    const code = {revoke:'POLICY_BLOCKED',cancel:'CANCELLED','lost-reply':'TIMEOUT',resolve:'CDP_COMMAND_FAILED'}[mode] ?? 'STALE_STATE';
    try {
      await assert.rejects(call('chrome_act',args,controller.signal),{code});
    } finally {
      if (clock) clock.mock.restore();
    }
    const dispatched = ['cancel','lost-reply','resolve'].includes(mode);
    assert.deepEqual(events, dispatched ? ['mouseMoved','mousePressed','mouseReleased'] : mode === 'revoke' ? ['mouseMoved'] : []);
    if (dispatched) assert.ok(db.state.audit.some(r=>r.actionClass==='act.'+args.action && r.decision==='error' && r.reasonCode===code));
  }
}
