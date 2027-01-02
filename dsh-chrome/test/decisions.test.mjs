import assert from 'node:assert/strict';
import { isPreflightDenial, summarizeDecisions } from '../evals/runner/decisions.mjs';
import { compare } from '../evals/runner/form-report.mjs';
import { overlayFor, schedule } from '../evals/runner/form-benchmark.mjs';
import { sha256Hex } from '../evals/runner/util.mjs';

const call = (seq, id, args, name = 'chrome_act') => ({
  type: 'tool/call', seq, time: seq * 100, data: { name, callId: id, arguments: JSON.stringify(args) },
});
const message = (seq, ...calls) => ({
  type: 'assistant/message', seq, time: seq * 100, data: {
    turn: 1, step: seq, usage: { inputTokens: seq * 10 },
    message: { id: 'message-' + seq, content: [
      { type: 'text', text: 'private text' },
      ...calls.map(({ data }) => ({ type: 'tool-call', id: data.callId, name: data.name, arguments: data.arguments })),
    ] },
  },
});
const result = (seq, id, { text = '', meta, code } = {}) => ({
  type: 'tool/result', seq, time: seq * 100, data: {
    message: { toolCallId: id, isError: Boolean(code), content: [{ type: 'text', text }] },
    meta, ...(code && { error: { name:'ChromeBridgeError', code } }),
  },
});
const start = step => ({ type: 'step/start', seq: step - 1, time: step * 100 - 25, data: { turn: 1, step } });

// Recover the same summary from delivery order, reverse order, duplicate
// messages, and missing message ids. A text reply is not a Chrome decision.
{
  const a = call(3, 'a', { action: 'fill', fields: [{ text: 'private field' }] });
  const b = call(4, 'b', { action: 'choose', option: 'private option' });
  const c = call(5, 'c', {}, 'other_tool');
  const d = call(10, 'd', { action: 'type', pressEnter: true });
  const e = call(14, 'e', { action: 'fill', fields: [] });
  const first = message(2, a, b, c);
  const second = message(9, d);
  delete second.data.message.id;
  const error = result(7, 'a', { code: 'INVALID_ARGS' });
  error.data.message.source = { callId: 'a' };
  delete error.data.message.toolCallId;
  const events = [
    start(2), first, a, b, c, result(6, 'b', { code: 'INVALID_ACTION' }), error, result(8, 'c'),
    start(9), second, d, result(11, 'd', { code: 'INVALID_ACTION' }),
    start(13), message(13, e), e, result(15, 'e', { code: 'STALE_REF' }), start(17), message(17),
  ];
  const s = summarizeDecisions(events);
  assert.deepEqual(s.gaps, []);
  assert.deepEqual(summarizeDecisions([second, ...events.toReversed(), { ...first, seq: 18 }]), s);
  assert.equal(s.assistantMessages, 4);
  assert.equal(s.chromeDecisions, 3);
  assert.equal(s.multiCallDecisions, 1);
  assert.equal(s.firstInputTokens, 20);
  assert.equal(s.stepToReplyMs, 100);
  assert.equal(s.chromeCalls, 4);
  assert.equal(s.chromeErrors, 4);
  assert.equal(s.chromeMs, 600);
  assert.deepEqual(s.actions, { fill: 2, choose: 1, type: 1 });
  assert.equal(s.form.attempts, 4);
  assert.equal(s.form.rejected, 3);
  assert.equal(s.form.recoveryDecisions, 2);
  assert.deepEqual(s.form.byAction.fill, { attempts: 2, rejected: 1, succeeded: 0, refetches: 0, invalidArgs: 1, invalidAction: 0 });
  assert.equal(s.form.byAction.pressEnter.invalidAction, 1);
  assert.equal(s.form.byAction.choose.invalidAction, 1);
  assert.doesNotMatch(JSON.stringify(s), /private/);
}

// Count rendered observation tails, not action labels, and separate explicit
// waiting from whole-action latency when a condition was supplied.
{
  const a = call(2, 'a', { cursor: 'private cursor' }, 'chrome_snapshot');
  const b = call(5, 'b', { action: 'click', observe: 'diff', waitFor: { text: 'private label' } });
  const c = call(8, 'c', { action: 'wait', ms: 10 });
  const d = call(9, 'd', { action: 'wait', for: 'private target' });
  const e = call(13, 'e', {}, 'chrome_screenshot');
  const f = call(16, 'f', { fullPage: true }, 'chrome_screenshot');
  const events = [
    message(1, a), a, result(3, 'a', { text: 'AX', meta: { characters: 2, continued: true, truncated: true,
      reads: { full: 0, partial: 0, text: 0 } } }),
    message(4, b), b, result(6, 'b', { text: 'private page title\nDiff!', meta: { observation: {
      characters: 5, timing:{fullMs:3,partialMs:4,settleMs:8,textMs:0}, settleState:'busy', reads: { full: 1, partial: 1, partialTimeout: 'Accessibility.queryAXTree', text: 0 },
    } } }),
    message(7, c, d), c, d, result(10, 'd'), result(11, 'c', { code: 'TIMEOUT' }),
    message(12, e), e, result(14, 'e'), message(15, f), f, result(17, 'f'),
  ];
  const s = summarizeDecisions(events, { screenshotPurposes: { 13: 'state', 16: 'private' } });
  assert.deepEqual(s.gaps, []);
  assert.deepEqual(s.observe, { none: 2, diff: 1, full: 0, other: 0 });
  assert.deepEqual(s.observations, { explicit: 1, embedded: 1, explicitChars: 2, embeddedChars: 5,
    settleQuiet: 0, settleWiden: 0, settleBusy: 1,
    fullMs:3, partialMs:4, settleMs:8, textMs:0, untimed:1, supplementalTimeouts:0,
    continued: 1, truncated: 1, retruncated: 1, full: 1, partial: 1, partialTimeouts: 1, text: 0 });
  assert.deepEqual(s.waits, { explicit: 2, embedded: 1, explicitMs: 300, embeddedMs: 100,
    fixed: 1, condition: 1, fixedMs: 300, conditionMs: 100, fixedRequestedMs: 10,
    planFixed: 0, planCondition: 0, planFixedRequestedMs: 0, planEmbedded: 0,
    timeouts: 1, fixedTimeouts: 1, conditionTimeouts: 0, embeddedTimeouts: 0 });
  assert.deepEqual(s.screenshots, { total: 2, viewport: 1, fullPage: 1, ms: 200,
    state: 1, layout: 0, other: 0, unclassified: 1,
    stateMs: 100, layoutMs: 0, otherMs: 0, unclassifiedMs: 100 });
  assert.equal(s.stepToReplyMs, null);
  assert.doesNotMatch(JSON.stringify(s), /private/);
  for (const [state,key] of [['widen','settleWiden'],['quiet','settleQuiet']]) {
    events[5].data.meta.observation.settleState=state;
    assert.equal(summarizeDecisions(events).observations[key],1);
  }
  events[5].data.meta.observation.settleState='private';
  assert.deepEqual(summarizeDecisions(events).gaps,['invalid_observation']);
  delete events[5].data.meta.observation.settleState;
  events[5].data.meta.observation.reads.partialTimeout = 'private';
  assert.deepEqual(summarizeDecisions(events).gaps, ['invalid_observation']);
  events[2].data.meta.characters = 100;
  events[5].data.meta.observation.characters = 3;
  const bad = summarizeDecisions(events);
  assert.deepEqual(bad.gaps, ['invalid_observation']);
  assert.equal(bad.observations.explicitChars + bad.observations.embeddedChars, 0);
  events[5].data.meta = {};
  assert.ok(summarizeDecisions(events).gaps.includes('mismatched_observation'));
}

// Count completed waits from step receipts separately from the timing of the
// enclosing call. A missing result, an unattempted step or an error message
// containing a claim of success is never positive selection evidence.
{
  const steps = [{ action:'choose', ref:'e1', option:'private', waitFor:{ text:'private' } },
    {action:'wait', ms:30}, {action:'wait', for:'private', ms:5000},
    {action:'select', ref:'e2', values:['private']}, {action:'wait', ms:100}, {action:'choose',ref:'e3'}];
  const items = ['verified','completed','completed','unknown','unattempted','unattempted']
    .map((status,i)=>({status,dispatched:i===0 || i===3}));
  const a = call(2, 'a', {action:'batch',steps});
  const b = call(3, 'b', {action:'choose',option:'private'});
  const c = call(4, 'c', {action:'select',values:['private']});
  const d = call(5, 'd', {action:'type',text:'private'});
  const e = call(6, 'e', {action:'click'});
  const interrupted = result(7,'a',{code:'TIMEOUT'});
  interrupted.data.error.info={batch:{items}};
  const events = [message(1,a,b,c,d,e),a,b,c,d,e,interrupted,
    result(8,'c'),result(9,'d',{meta:{editorVerified:true}}),
    result(10,'b',{code:'OBSCURED',meta:{navigated:true,editorVerified:true}}),
    result(11,'e',{meta:{navigated:true}})];
  const s = summarizeDecisions(events);
  assert.deepEqual(s.gaps,[]);
  assert.deepEqual(s.signals,{ chooseSucceeded:1,chooseFailed:1,chooseUnknown:0,
    panelHints:0,pairHints:0,fillHints:0,hintedPlans:0,scopedAttempts:0,scopedCompleted:0,relationProbes:0,relationMs:0,
    successfulReads:0,consecutiveReads:0,stateReceipts:0,noStateReceipts:0,rangeReceipts:0,readyWaits:0,readyWaitMs:0,
    autoObserved:0, textVerified:0, replaceAttempted:0, replaceVerified:0, rejectedEnterPlans:0, dynamicAttempted:0, dynamicCompleted:0, visualDispatched:0,
    selectSucceeded:1,selectFailed:0,selectUnknown:1,obscured:1,editorVerified:1,navigated:1,
    evalCalls:0,evalWithSummary:0,evalSummaryRate:null });
  assert.deepEqual([s.waits.planFixed,s.waits.planFixedRequestedMs,s.waits.planCondition,s.waits.planEmbedded],
    [1,30,1,1]);
  assert.equal(s.waits.fixedMs,0);
  assert.equal(summarizeDecisions([message(1,c),c]).signals.selectSucceeded,0);
  assert.doesNotMatch(JSON.stringify(s),/private/);
}

// An attempted evaluation remains in the denominator even when denied.
// Aggregate by calls, never by averaging per-session fractions.
{
  const run = summaries => {
    const events = summaries.flatMap((summary,i)=>{
      const id = String(i), seq=i*3+1;
      const evalCall=call(seq+1,id,{summary,expression:'private'},'chrome_eval');
      return [message(seq,evalCall),evalCall,result(seq+2,id,{code:i?'POLICY_BLOCKED':undefined,meta:{navigated:true}})];
    });
    const whole=summarizeDecisions(events);
    assert.deepEqual(whole.gaps,[]);
    return {group:'D',scenario:'mixed',whole,phase:whole};
  };
  const results=[run(['private']),run([null,'  ','private'])];
  const out=compare({results});
  assert.equal(results[1].whole.signals.evalSummaryRate,1/3);
  assert.equal(out.groupTotals.D.signals.evalCalls,4);
  assert.equal(out.groupTotals.D.signals.navigated,2);
  assert.equal(out.groupTotals.D.signals.evalWithSummary,2);
  assert.equal(out.groupTotals.D.signals.evalSummaryRate,0.5);
  assert.equal(out.comparisons[0].groups.D.phase.signals.evalSummaryRate,0.5);
  assert.doesNotMatch(JSON.stringify(out),/private/);
}

// "Verified" and "skipped" are different, and errors without presentation
// metadata can only claim progress from the same session and call's receipt.
{
  const targets = [{ ref: 'e1', checked:true }, { ref: 'e2', checked:true }];
  const a = call(2, 'a', { action: 'batch', targets });
  const b = call(5, 'b', { action: 'batch', targets });
  const verified = { status: 'verified', dispatched: true };
  const skipped = { status: 'skipped', dispatched: false };
  const unknown = { status: 'unknown', dispatched: true };
  const unattempted = { status: 'unattempted', dispatched: false };
  const events = [
    { type: 'session', id: 'root' },
    message(1, a), a, result(3, 'a', { code: 'CANCELLED' }),
    message(4, b), b, result(6, 'b', { meta: { batch: { items: [verified, skipped] } } }),
  ];
  const summarize = items => summarizeDecisions(events, { audit: [
    { sessionId: 'root', callId: 'a', decision: 'error', batch: { items } },
    { sessionId: 'sibling', callId: 'a', decision: 'error', batch: { items: [verified, verified] } },
  ] });
  const s = summarize([unknown, unattempted]);
  assert.deepEqual(s.gaps, []);
  assert.equal(s.chromeDecisions, 2);
  assert.deepEqual(s.batch, { calls: 2, stepCalls: 0, checkPairs: 2, mixedCalls: 0, mixedCompleted: 0,
    preflightRejected: 0, planned: 4, dispatched: 2, verified: 1, completed: 0, skipped: 1,
    interrupted: 1, replanned: 1, failed: 0, unknown: 1, unattempted: 1 });
  const undone = summarize([{ status: 'failed', dispatched: true }, verified]);
  assert.equal(undone.batch.failed, 1);
  assert.deepEqual(undone.gaps, []);
  assert.deepEqual(summarize([unattempted, verified]).gaps, ['invalid_batch_receipt']);
  assert.deepEqual(summarize([unknown]).gaps, ['incomplete_batch_receipt']);
  assert.deepEqual(summarizeDecisions(events).gaps, ['incomplete_batch_receipt']);
  const progress = { sessionId:'root',callId:'a',decision:'progress',batch:{items:[verified,unattempted]} };
  assert.deepEqual(summarizeDecisions(events,{audit:[progress]}).gaps,['incomplete_batch_receipt']);
  events.at(-1).data.meta.batch.items = [unknown, unattempted];
  assert.deepEqual(summarize([verified, skipped]).gaps, ['inconsistent_batch_success']);
}

// Mixed batches count as one Chrome decision. A dispatch without an
// independent readback cannot be promoted to a verified write.
{
  const check = {action:'check',ref:'e1',checked:true};
  const steps = [check,{action:'click',ref:'e2'},{action:'wait',ms:5}];
  const verified = {status:'verified',dispatched:true};
  const completed = {status:'completed',dispatched:true};
  const waited = {status:'completed',dispatched:false};
  const run = (input,items,code) => {
    const a = call(2,'a',{action:'batch',observe:'none',...input});
    return summarizeDecisions([message(1,a),a,result(3,'a',{code,meta:{batch:{items}}})]);
  };
  const s = run({steps},[verified,completed,waited]);
  assert.deepEqual(s.gaps,[]);
  assert.equal(s.chromeCalls,1);
  assert.equal(s.batch.mixedCalls,1);
  assert.equal(s.batch.mixedCompleted,1);
  assert.equal(s.batch.checkPairs,0);
  assert.equal(s.batch.dispatched,2);
  assert.equal(s.batch.verified,1);
  assert.equal(s.batch.completed,2);
  assert.equal(s.batchSteps.check,1);
  assert.equal(s.batchSteps.wait,1);
  assert.equal(s.waits.explicit,0);
  assert.deepEqual(run({steps:[{action:'scroll',deltaY:80}]},[completed]).gaps,[]);
  assert.deepEqual(run({steps:[{action:'scroll',deltaY:80}]},[waited]).gaps,['invalid_batch_receipt']);
  assert.deepEqual(run({steps:[{action:'wait',ms:1}]},[completed]).gaps,['invalid_batch_receipt']);
  for (const bad of [[completed,completed,waited],[verified,verified,waited],[verified,{status:'verified',dispatched:false},waited],
    [verified,{status:'other',dispatched:true},waited],[verified,completed,{status:'completed'}]]) {
    assert.deepEqual(run({steps},bad).gaps,['invalid_batch_receipt']);
  }
  const failed = [verified,{status:'unknown',dispatched:true},{status:'unattempted',dispatched:false}];
  assert.deepEqual(run({steps},failed).gaps,['inconsistent_batch_success']);
  const interrupted = run({steps},failed,'TIMEOUT');
  assert.deepEqual(interrupted.gaps,[]);
  assert.equal(interrupted.batch.mixedCompleted,0);
  assert.equal(interrupted.batch.unknown,1);
  assert.equal(interrupted.batch.unattempted,1);
  for (const action of ['batch','private-label','__proto__']) {
    const invalid = run({steps:[{action}]},[completed]);
    assert.ok(invalid.gaps.length);
    assert.ok(!JSON.stringify(invalid).includes('private-label'));
  }
}

// History and links can fail on the source, or when authorizing a new site.
for (const actionClass of ['act.back','act.forward','act.click','act.batch']) {
  const source = 'https://example.org', destination = 'https://other.example.org';
  const allow = {tool:'chrome_act', actionClass, decision:'allow', origin:source, tabId:0, connectionEpoch:0};
  const denied = (code, origin, row=allow) => isPreflightDenial(
    [row,{...row,decision:'deny',reasonCode:code,origin}],code,'chrome_act',actionClass);
  const local = actionClass === 'act.back' || actionClass === 'act.forward' ? 'INVALID_ACTION' : 'STALE_REF';
  assert.ok(denied(local,source));
  for (const code of ['SITE_NOT_AUTHORIZED','POLICY_BLOCKED','CANCELLED']) {
    assert.equal(denied(code,destination),actionClass !== 'act.batch');
  }
  assert.ok(!denied(local,destination));
  for (const invalid of [undefined,null,'file://','https://example.org/path']) {
    assert.ok(!denied('SITE_NOT_AUTHORIZED',invalid));
    assert.ok(!denied('SITE_NOT_AUTHORIZED',destination,{...allow,origin:invalid}));
  }
  for (const key of ['tabId','connectionEpoch']) {
    for (const value of [undefined,null,'0',-1,0.5,Number.MAX_SAFE_INTEGER+1]) {
      assert.ok(!denied(local,source,{...allow,[key]:value}));
    }
  }
}

// A preflight deny is affirmative evidence. Without it, losing a receipt
// after dispatch must never be converted to an unattempted batch.
{
  const a = call(2, 'a', { action: 'batch', targets: [{ ref: 'e1' }, { ref: 'e2' }] });
  const b = call(5, 'b', { action: 'click' });
  for (const code of ['INVALID_ARGS','STALE_REF','SITE_NOT_AUTHORIZED']) {
    const events = [{type:'session',id:'root'}, message(1,a), a, result(3,'a',{code}), message(4,b), b, result(6,'b')];
    const allow = {sessionId:'root',callId:'a',tool:'chrome_act',actionClass:'act.batch',decision:'allow',
      tabId:1,connectionEpoch:0,origin:'https://example.org'};
    const deny = {...allow,decision:'deny',reasonCode:code};
    events[3].data.error.name='ChromePolicy';
    const s = summarizeDecisions(events, {audit:[deny]});
    assert.deepEqual(s.gaps,[]);
    assert.equal(s.chromeErrors,1);
    assert.equal(s.batch.preflightRejected,1);
    assert.equal(s.batch.interrupted,1);
    assert.equal(s.batch.unattempted,2);
    assert.equal(s.batch.dispatched,0);
    assert.equal(s.batch.replanned,1);
    // Host can first authorize the site, then reject obsolete references.
    if (code==='STALE_REF') assert.deepEqual(summarizeDecisions(events,{audit:[allow,deny]}),s);
    for (const audit of [[], [{...deny,sessionId:'other'}], [{...deny,reasonCode:'OTHER'}],
      [{...deny,decision:'error'}], [allow,{...deny,reasonCode:'OTHER'}],
      [{...allow,actionClass:'act.click'},deny], [{...allow,batch:{items:[]}},deny],
      [allow,{...allow,decision:'progress'},deny], [allow,{...allow,decision:'error'},deny],
      [allow,allow,deny], [deny,{...deny,decision:'progress'}]]) {
      const lost = summarizeDecisions(events,{audit});
      assert.ok(lost.gaps.includes('incomplete_batch_receipt'));
      assert.equal(lost.batch.unattempted,0);
    }
  }
}

// Compare the same scenario with guidance as the only A/B difference.
// Totals include failures. Missing duration samples must stay unknown.
{
  const a = call(3,'a',{action:'wait'});
  const b = call(7,'b',{action:'wait',for:'needle',ms:1300});
  const c = call(11,'c',{action:'key',waitFor:{text:'label'}});
  const d = call(15,'d',{},'chrome_screenshot');
  const e = call(19,'e',{},'chrome_snapshot');
  const events = [start(2),message(2,a),a,result(4,'a'),start(6),message(6,b),b,result(8,'b',{code:'TIMEOUT'}),
    start(10),message(10,c),c,result(12,'c',{code:'TIMEOUT'}),start(14),message(14,d),d,result(16,'d'),
    start(18),message(18,e),e,result(20,'e',{text:'AX',meta:{characters:2,reads:{full:1,partial:0,text:0}}})];
  const whole = summarizeDecisions(events, {screenshotPurposes:{15:'layout'}});
  const phase = summarizeDecisions(events.slice(4));
  const model = {provider:'test',model:'mock',reasoningEffort:'max'};
  const results = schedule(['channels'],'AB',3).map(job => ({
    ...job, sessionId:job.group+job.repeat, whole, phase, task:job.group, patch:sha256Hex(overlayFor(job.group)),
    toolDefinition:'tools',toolSettings:'settings',comparisonSettings:'normalized',model,preset:'default',
    systemPrompt:'system',timeoutMs:300000,fixture:'channels',auditDigest:'audit',
    ok:true,outcome:'pass',timedOut:false,tokens:{total:50},e2eMs:1000,
  }));
  const report = rows => compare({results:rows}).comparisons[0];
  const {groups:{A,B},comparable,twoRoundGate} = report(results);
  assert.equal(A.outcomes.falseCompletionRate,null);
  const claims = results.map(r=>({...r,claim:{status:'pass',claimsCompletion:true},
    pagePassed:r.repeat!==1,verdict:{scenario:r.scenario,ok:r.repeat!==1}}));
  assert.equal(report(claims).groups.A.outcomes.falseCompletionRate,1/3);
  delete claims[0].verdict;
  assert.equal(report(claims).groups.A.outcomes.falseCompletionRate,null);
  assert.ok(comparable && A.clean && B.clean);
  assert.equal(twoRoundGate,null);
  assert.equal(B.whole.chromeDecisions,15);
  assert.equal(B.phase.chromeDecisions,12);
  assert.equal(B.whole.stepToReplyMs,375);
  assert.equal(B.phase.chromeMs,1200);
  assert.equal(B.whole.chromeTimeouts,6);
  assert.equal(A.whole.waits.fixedRequestedMs,1500);
  assert.equal(A.phase.waits.fixed,0);
  assert.equal(A.phase.waits.conditionTimeouts,3);
  assert.equal(A.phase.waits.embeddedTimeouts,3);
  assert.equal(A.whole.screenshots.layoutMs,300);
  assert.equal(A.phase.screenshots.unclassified,3);
  assert.equal(A.phase.observations.explicitChars,6);
  for (const patch of [{model:{...model,model:'other'}},{model:null},{preset:'another'},
    {systemPrompt:'changed'},{toolDefinition:'changed'},{patch:'changed'},{task:'A'}]) {
    const changed=report(results.map(r=>r.group==='B'?{...r,...patch}:r));
    assert.ok(!changed.comparable && !changed.groups.A.clean && !changed.groups.B.clean);
  }
  assert.equal(report(results.slice(0,2)).groups.A.clean,false);
  assert.equal(report(results.slice(0,4)).groups.B.clean,false);
  const failed=report([{...results[0],whole:{...whole,stepToReplyMs:null},timedOut:true,ok:false,outcome:'fail'},...results.slice(1)]);
  assert.equal(failed.groups.A.clean,false);
  assert.equal(failed.groups.A.pass,2);
  assert.equal(failed.groups.A.timedOut,1);
  assert.equal(failed.groups.A.whole.chromeCalls,15);
  assert.equal(failed.groups.A.whole.stepToReplyMs,null);

  const slow = {...results[0],scenario:'wizard',e2eMs:241000,whole:{...whole,chromeMs:240500},ok:false,outcome:'fail'};
  const {groupTotals} = compare({results:[...results,slow]});
  const {waits,observations,signals,...core}=groupTotals.A;
  assert.deepEqual(core,{runs:4,e2eMs:244000,tokens:200,chromeCalls:20,chromeTimeouts:8,
    chromeMs:242000,stepToReplyMs:500,slowest:{scenario:'wizard',repeat:1,e2eMs:241000}});
  assert.equal(waits.fixedRequestedMs,2000);
  assert.equal(observations.explicitChars,8);
  assert.equal(signals.evalSummaryRate,null);
  assert.equal(groupTotals.B.e2eMs,3000);
  const missing = compare({results:[...results,{...slow,e2eMs:null,tokens:null}]}).groupTotals.A;
  assert.deepEqual([missing.e2eMs,missing.tokens,missing.slowest],[null,null,null]);
}

{
  const a = call(2, 'a', { action: '__proto__', observe: 'private' });
  const b = call(3, 'b', {}, 'chrome_private');
  const m = message(1, a, b);
  const r = result(4, 'a', { code: 'private' });
  const events = [m, a, b, r, result(5, 'b')];
  assert.deepEqual(summarizeDecisions(events).gaps, []);
  assert.doesNotMatch(JSON.stringify(summarizeDecisions(events)), /__proto__|private/);
  for (const [rows, gap] of [
    [[], 'missing_messages'], [[m], 'missing_call'], [[a, r], 'missing_block'], [[m, a], 'missing_result'],
    [[r], 'orphan_result'], [[...events, a], 'duplicate_call_id'], [[...events, r], 'duplicate_result_id'],
    [[...events, message(1, b)], 'conflicting_message'],
    [[m, a, { ...r, seq: 0 }], 'invalid_result_order'],
    [[m, call(2, 'a', {}, 'other_tool')], 'mismatched_tool'],
  ]) assert.ok(summarizeDecisions(rows).gaps.includes(gap), gap);
}
// Automatic observation has its own evidence. A bare success can never
// substitute for text readback or confirmation of a visual outcome.
{
  const a = call(2,'a',{action:'setValue',text:'private'});
  const b = call(3,'b',{action:'batch',observe:'none',steps:[
    {action:'selectText',text:'private',ref:'e1'},{action:'paste',text:'private',ref:'e1'},
    {action:'click',locator:{role:'button',name:'private'}},
  ]});
  const c = call(4,'c',{action:'drag',viewId:'private',x:2,y:3});
  const r = result(5,'a',{text:'AX',meta:{autoObserved:true,verified:true,editorVerified:true,
    observation:{characters:2,reads:{full:1,partial:0,text:0}}}});
  const batch = {items:['verified','verified','completed'].map(status=>({status,dispatched:true}))};
  const data = [message(1,a,b,c),a,b,c,r,result(6,'b',{meta:{batch}}),result(7,'c')];
  const s = summarizeDecisions(data);
  assert.deepEqual(s.gaps,[]);
  assert.equal(s.actions.drag,1);
  assert.equal(s.batchSteps.paste,1);
  assert.equal(s.batchSteps.selectText,1);
  for (const key of ['autoObserved','textVerified','editorVerified','dynamicAttempted','dynamicCompleted','visualDispatched']) {
    assert.equal(s.signals[key],1,key);
  }
  assert.doesNotMatch(JSON.stringify(s),/private/);
  delete r.data.meta.autoObserved;
  assert.ok(summarizeDecisions(data).gaps.includes('mismatched_observation'));
}
{
  const a=call(2,'a',{action:'replaceText',ref:'e1',oldText:'private',newText:'private2'});
  const b=call(3,'b',{action:'choose',ref:'e2',option:'private'});
  const s=summarizeDecisions([message(1,a,b),a,b,result(4,'a',{meta:{verified:true}}),
    result(5,'b',{meta:{navigated:true,resultKnown:false}})]);
  assert.deepEqual([s.signals.replaceAttempted,s.signals.replaceVerified,s.signals.textVerified],[1,1,1]);
  assert.deepEqual([s.signals.chooseUnknown,s.signals.chooseSucceeded],[1,0]);
  assert.doesNotMatch(JSON.stringify(s),/private/);
}
{
  const text = '[e1] button "Open"\n[If the next button is known, [{"action":"click","ref":"e1"},{"action":"click","locator":{"role":"button","openedBy":1}}]]';
  const meta = {mode:'ax',tabId:1,url:'https://test/',hints:['openedBy'],characters:text.length,reads:{full:1,partial:0,text:0}};
  const a = call(2,'a',{},'chrome_snapshot'), b = call(5,'b',{},'chrome_snapshot');
  const c = call(8,'c',{action:'batch',observe:'none',steps:[{action:'click',ref:'e1'},
    {action:'click',locator:{role:'button',name:'Next',openedBy:1}}]});
  const done = {status:'completed',dispatched:true};
  const receipt = {tabId:1,url:meta.url,readyWaitMs:120,batch:{items:[done,done]},
    verification:{goals:[],state:'unknown',outcome:'unknown'}};
  const events = [message(1,a),a,result(3,'a',{text,meta}),message(4,b),b,result(6,'b',{text,meta}),
    message(7,c),c,result(9,'c',{meta:receipt})];
  const {signals,gaps}=summarizeDecisions(events);
  assert.deepEqual(gaps,[]);
  assert.deepEqual([signals.panelHints,signals.consecutiveReads,signals.hintedPlans,signals.scopedCompleted,
    signals.noStateReceipts,signals.readyWaitMs],[2,1,1,1,1,120]);
  receipt.tabId=2;
  assert.equal(summarizeDecisions(events).signals.hintedPlans,0);
  receipt.verification={goals:[{step:1,scope:'value'}],state:'verified',outcome:'unknown'};
  assert.ok(summarizeDecisions(events).gaps.includes('invalid_verification_scope'));
}
console.log('DECISIONS_OK');
