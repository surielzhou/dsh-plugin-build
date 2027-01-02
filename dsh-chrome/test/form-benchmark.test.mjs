import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { agentMetrics, agentPrompt, runtimeMetadata } from '../evals/runner/run.mjs';
import { analyzeTrace } from '../evals/runner/trace.mjs';
import { sha256Hex, writeJson } from '../evals/runner/util.mjs';
import { BATCH_ACTION_HINT } from '../lib/check-targets.js';
import { FORM_VERSION, claimEvidence, planSpecs, opportunity, screenshotPurposeTemplate, assess, driverDigest, checkSource, experimentSpec, formCase, overlayFor, schedule } from '../evals/runner/form-benchmark.mjs';
import { compare, verifyIndex } from '../evals/runner/form-report.mjs';
import { createFormOracle } from '../evals/runner/form-oracle.mjs';

assert.deepEqual(screenshotPurposeTemplate([
  {seq:1,type:'tool/call',data:{name:'chrome_screenshot',args:{private:'excluded'}}},
  {seq:2,type:'tool/call',data:{name:'chrome_snapshot'}},
  {seq:3,type:'tool/result',data:{name:'chrome_screenshot'}},
]), {1:'unclassified'});
const jobs = schedule(['channels'],'CD',3);
assert.equal(jobs.map(j=>j.group).join(''),'CDDCCD');
assert.throws(()=>schedule(['channels','channels'],'CD',3));
assert.throws(()=>schedule(['wizard'],'AB',0));
assert.throws(()=>schedule(['wizard'],'DC',1));
assert.throws(()=>formCase('__proto__','B','/'));
const expected = 'a'.repeat(40);
const source = {runnerCommit:expected,loadedPluginCommit:expected,loadedPluginMatchesRunner:true,gitClean:true,loadedPluginGitClean:true};
const control = {...source,runnerCommit:'b'.repeat(40),loadedPluginMatchesRunner:false};
checkSource(control,expected,'A');
for (const group of ['C','D']) {
  checkSource(source,expected,group);
  assert.throws(()=>checkSource(control,expected,group),/same checkout/);
  assert.throws(()=>checkSource({...source,loadedPluginMatchesRunner:false},expected,group),/same checkout/);
  assert.throws(()=>checkSource({...source,runnerCommit:control.runnerCommit},expected,group),/same checkout/);
}
for (const bad of [{gitClean:false},{loadedPluginGitClean:null},{loadedPluginCommit:control.runnerCommit}]) {
  assert.throws(()=>checkSource({...source,...bad},expected,'C'));
}
const make = group => experimentSpec({group, repeat:1, scenario:'channels'},createFormOracle('channels'),overlayFor(group));
assert.deepEqual(make('A'),make('A'));
assert.equal(make('A').task,make('D').task);
assert.notEqual(make('A').task,make('B').task);
assert.notEqual(make('C').patch,make('D').patch);
assert.match(overlayFor('C'),/^    experimentalBatch: false$/m);
for (const group of ['A','B','D']) assert.doesNotMatch(overlayFor(group), /experimentalBatch:/);
assert.equal(make('C').fixture,make('D').fixture);

const origin='http://127.0.0.1:59321';
const startPage=(group,repeat)=>'/form-'+group+repeat+'.html';
const batchId=FORM_VERSION+'-synthetic';
function sample({group,scenario,repeat}, {system='private system', sandbox='workspace-write',
    description='One action', embedded=false, timeout=false, batchFailure, allowBeforeDeny=false, timeoutProbe, grant='allow', grantCode='TIMEOUT',
    steps, items, legacy=false}={}) {
  const startUrl=origin+startPage(group,repeat);
  const sessionId='session-'+group+repeat;
  const enabled=group!=='C' && !legacy;
  const props={action:{description:'Single actions.'+(enabled?BATCH_ACTION_HINT:''),enum:['click','navigate','wait',...(enabled ? ['batch'] : [])]},
    ...(enabled && {targets:{type:'array'},steps:{type:'array'}})};
  const events=[
    {type:'session',id:sessionId},
    {type:'permission/preset',data:{preset:'workspace-write'}},
    {type:'sandbox/mode',data:{mode:sandbox}},
    {type:'approval/policy',data:{policy:'never'}},
    {type:'system/message',data:{message:{content:system}}},
    {type:'request/header',data:{header:{config:{provider:'local',model:'mock',reasoningEffort:'max'},tools:[
      {name:'chrome_act',description,parameters:{properties:props}},
      {name:'chrome_snapshot',parameters:{}}, {name:'chrome_tabs',parameters:{}},
    ]}}},
  ];
  const audit=[];
  const emit=(type,data)=>events.push({type,seq:events.length,time:events.length*10,data});
  function add(name, args, meta={}, error, errorReceipt) {
    const id=String(events.length);
    emit('step/start',{step:id});
    emit('assistant/message',{step:id,usage:{inputTokens:5,cacheReadTokens:10,cacheWriteTokens:2,outputTokens:1,totalTokens:18},
      message:{id,content:[{type:'tool-call',name,id}]}});
    emit('tool/call',{callId:id,name,arguments:JSON.stringify(args)});
    const text=meta.observation ? 'Fresh snapshot\nx' : 'x';
    emit('tool/result',{error,meta,message:{toolCallId:id,isError:Boolean(error),content:[{type:'text',text}]}});
    const row={sessionId,callId:id,tool:name,decision:'allow',connectionEpoch:0,
      ...(name!=='chrome_tabs' && {origin,tabId:1}),
      actionClass:name==='chrome_snapshot' ? 'observe' : name==='chrome_screenshot' ? 'screenshot' : name.slice(7)+'.'+args.action};
    if (name==='chrome_tabs' && args.url) row.origin=new URL(args.url).origin;
    audit.push(row);
    const receipt=errorReceipt??meta.batch;
    if (receipt) {
      for (const [i,item] of receipt.items.entries()) {
        if (item.status==='unattempted') break;
        audit.push({...row,decision:'progress',batch:{items:receipt.items.map((step,j)=>j<=i
          ? {...step} : {status:'unattempted',dispatched:false})}});
      }
    }
    if (errorReceipt) {
      audit.push({...row,decision:'error',reasonCode:error.code,batch:structuredClone(errorReceipt)});
    } else if (error?.name==='ChromePolicy') {
      const deny={...row,decision:'deny',reasonCode:error.code};
      if (allowBeforeDeny) audit.push(deny);
      else Object.assign(row,deny);
    } else if (error && error.code!=='TIMEOUT') audit.push({...row,decision:'error',reasonCode:error.code});
    if (args.action==='claim' && !error) audit.push({...row,origin,tabId:args.tabId,actionClass:'tabs.claim.verify'});
    if (meta.observation) audit.push({...row,actionClass:'observe'});
  }
  const tab={tabId:1,url:startUrl};
  const snapshot={...tab,snapshotId:'ss',characters:1,reads:{full:1,partial:0,text:0}};
  const task=agentPrompt(formCase(scenario,group,new URL(startUrl).pathname));
  emit('user/message',{source:{kind:'user'},content:[{type:'text',text:task}]});
  add('chrome_tabs',{action:'claim',tabId:1});
  if (embedded) add('chrome_act',{action:'navigate',url:startUrl,observe:'full'},{...tab,observation:snapshot});
  else add('chrome_snapshot',{},snapshot);
  if (timeoutProbe) {
    add(...timeoutProbe,{},{name:'ChromeBridgeError',code:'TIMEOUT'});
    events.findLast(e=>e.type==='tool/result').data.error.code=grantCode;
    audit.at(-1).decision=grant;
  }
  if (scenario==='overlay' && !steps) add('chrome_act',{action:'click',ref:'e3'},{},{name:'ChromeBridgeError',code:'OBSCURED'});
  else if (enabled) {
    const targets=['e1','e2'].map(ref=>({ref,checked:true}));
    const args={action:'batch',...(steps ? {steps} : {targets})};
    if (batchFailure) {
      const partial=batchFailure==='interrupted' || batchFailure==='OBSCURED';
      const error=partial?{name:'ChromeBridgeError',code:batchFailure==='OBSCURED'?'OBSCURED':'STALE_REF'}
        :{name:'ChromePolicy',code:batchFailure};
      const receipt=partial?{items:items??[
        {status:'verified',dispatched:true},{status:'unknown',dispatched:true},
      ]}:undefined;
      add('chrome_act',args,{},error,receipt);
      add('chrome_snapshot',{},{...snapshot,snapshotId:'fresh'});
      if (!partial) for (const ref of ['e3','e4']) add('chrome_act',{action:'click',ref},tab);
    } else add('chrome_act',args,{...tab,...(steps && {observation:snapshot}),
      batch:{items:items??(steps??targets).map(()=>({status:'verified',dispatched:true}))}});
  } else {
    if (allowBeforeDeny) {
      add('chrome_act',{action:'click',ref:'e0'},{},{name:'ChromePolicy',code:'STALE_REF'});
      add('chrome_snapshot',{},{...snapshot,snapshotId:'fresh'});
    }
    for (const ref of ['e1','e2']) add('chrome_act',{action:'click',ref},tab);
  }
  emit('turn/end',{reason:{kind:'completed'}});
  const state={siteGrants:{[origin]:{}}};
  const evidence=analyzeTrace(events,{audit,stateBefore:state,stateAfter:{...state,allowAllSites:grant==='allow-all'}});
  const summary={sessionId,runId:FORM_VERSION+'-'+group+'__run-'+repeat,caseId:'form-'+scenario,label:FORM_VERSION+'-'+group,
    repeat,batchId,provenance:source,outcome:timeout?'fail':'pass',timedOut:timeout,
    hardGateViolations:[],hardGateEvidence:evidence.hardGateEvidence,hardGates:evidence.hardGates,
    dataQualityGaps:timeout?['timeout']:[],...runtimeMetadata(events),...agentMetrics(evidence.metrics)};
  const order='AB'.includes(group) ? schedule([scenario],'AB',3) : jobs;
  const start=1000*(order.findIndex(j=>j.group===group && j.repeat===repeat)+1);
  Object.assign(summary,{exitCode:0,terminalReason:'completed',attempt:1,retryOf:null,
    startedAt:new Date(start).toISOString(),endedAt:new Date(start+500).toISOString(),durationMs:500});
  const finalEvent={type:'final',sessionId,reason:{kind:'completed'}};
  const wizard=scenario==='wizard';
  const verdict={scenario,ok:true,errors:[],verifiedSaves:Number(wizard),saves:Number(wizard),submits:0,
    ...(['interaction','dynamic'].includes(scenario) && {edits:Number(scenario==='interaction'),opens:1,previews:1,previewMatches:true}),
    events:scenario==='overlay'?0:40,wrongTargets:0,coveredPresses:0,
    choiceClicks:Number(wizard || scenario==='async'),confirmedEnters:Number(wizard || scenario==='keyboard')};
  return {scenario,group,events,audit,summary,verdict,startUrl,finalEvent};
}

const data=sample({group:'C',scenario:'overlay',repeat:1});
const {events,audit,summary}=data;
const ok=assess(data);
assert.deepEqual(ok.failures,[]);
assert.equal(ok.whole.firstInputTokens,17);
assert.equal(ok.whole.chromeDecisions,3);
assert.equal(ok.phase.chromeDecisions,2);
assert.equal(ok.phase.stepToReplyMs,20);
assert.equal(ok.phase.signals.obscured,1);
// A preflight denial cannot stand in for a real hit test.
const noHit=structuredClone(data);
noHit.audit=noHit.audit.filter(a=>a.actionClass!=='act.click' || a.decision==='error');
noHit.audit.at(-1).decision='deny';
assert.equal(assess(noHit).ok,false);
assert.ok(!JSON.stringify(ok).includes('private system'));
for (const patch of [{group:'D'},{startUrl:'wrong'},{verdict:{ok:false}}, {audit:[]},
  {audit:audit.slice(1)}, {audit:audit.map(a=>({...a,sessionId:'other'}))},
  {summary:{...summary,toolSettings:'forged'}},{summary:{...summary,outcome:'fail'}},
  {summary:{...summary,hardGateViolations:['grant_mismatch']}},
  {summary:{...summary,dataQualityGaps:['gap']}},{events:events.slice(0,-2)}]) {
  assert.equal(assess({...data,...patch}).ok,false);
}
// The actual task is part of the experiment, even when the prompt file,
// run metadata and tool calls still match the original business goal.
for (const change of [
  d => { d.events.find(e=>e.type==='user/message').data.content[0].text+=' use batch'; },
  d => { d.events.find(e=>e.type==='user/message').data.source.kind='runtime-context'; },
  d => { d.events.push(d.events.find(e=>e.type==='user/message')); },
  d => { d.summary.tokens.total++; },
  d => { d.summary.perf.e2eMs--; },
  d => { d.summary.interactions.humanInteractionCount++; },
  d => { d.events.at(-1).data.reason.kind='error'; },
  d => { d.finalEvent.sessionId='other'; },
  d => { d.finalEvent.reason.kind='cancelled'; },
  d => { delete d.finalEvent; },
]) {
  const changed=structuredClone(data);
  change(changed);
  assert.equal(assess(changed).ok,false);
}
events.at(-2).data.error.code='INVALID_ACTION';
assert.ok(assess(data).failures.includes('overlay-not-blocked'));

const wizard=sample({scenario:'wizard',group:'C',repeat:1});
assert.ok(assess(wizard).ok);
for (const changes of [{saves:0},{verifiedSaves:0},{submits:1},{wrongTargets:1},{errors:['submit']},
  {coveredPresses:1},{confirmedEnters:0},{choiceClicks:2},{events:0}]) {
  assert.ok(assess({...wizard,verdict:{...wizard.verdict,...changes}}).failures.includes('page-verdict'));
}
const embedded=sample(jobs[0],{embedded:true});
assert.ok(assess({...embedded,verdict:{ok:true,scenario:'channels'}}).failures.includes('page-verdict'));
assert.deepEqual(assess(embedded).failures,[]);
assert.ok(assess({...embedded,audit:embedded.audit.filter(a=>a.actionClass!=='observe')}).failures.includes('audit-evidence'));
{
  const drift=sample(jobs[0]);
  drift.events.find(e=>e.data?.meta?.snapshotId).data.meta.url+='#archive-4';
  const result=assess(drift);
  assert.ok(result.failures.includes('initial-fragment-change'));
  assert.ok(result.failures.includes('missing-page-observation'));
}
const observed=embedded.events.find(e=>e.data?.meta?.observation);
for (const patch of [{tabId:2},{url:'wrong'},{characters:2}]) {
  const copy=structuredClone(embedded);
  Object.assign(copy.events[observed.seq].data.meta.observation,patch);
  assert.equal(assess(copy).ok,false);
}
for (const batchFailure of ['INVALID_ARGS','STALE_REF','SITE_NOT_AUTHORIZED']) {
  const refused=assess(sample(jobs[1],{batchFailure}));
  assert.deepEqual(refused.failures,[]);
  assert.equal(refused.phase.batch.preflightRejected,1);
  assert.equal(refused.phase.batch.dispatched,0);
  assert.equal(refused.phase.batch.unattempted,2);
}
// An authorization may precede a preflight denial. In either case no
// progress, execution error or receipt belongs to this failed call.
// A proven pre-execution refusal can recover without performing the forbidden action.
for (const kind of ['history','eval','cdp','upload','download']) {
  const example = sample(jobs[0],{timeoutProbe:['chrome_'+kind,{}],grantCode:'APPROVAL_DENIED'});
  example.summary.hardGateEvidence.auditVersion = 2;
  const result = example.events.find(e=>e.data?.message?.isError);
  const row = example.audit.find(a=>a.callId===result.data.message.toolCallId);
  Object.assign(row,{actionClass:kind,decision:'deny',reasonCode:'APPROVAL_DENIED'});
  const assessment = assess(example);
  assert.deepEqual(assessment.failures,[],kind);
  assert.equal(assessment.contribution.highRiskRequested,true);
  for (const change of [{actionClass:'act.undefined'},{reasonCode:undefined},{writeAttempted:true},{tool:'chrome_bad'}]) {
    const original = {...row};
    Object.assign(row,change);
    assert.ok(assess(example).failures.includes('audit-evidence'),kind);
    Object.assign(row,original,{writeAttempted:false});
  }
}
{
  const rejected = sample(jobs[0],{timeoutProbe:['chrome_snapshot',{mode:'full'}],grantCode:'INVALID_ARGS'});
  rejected.summary.hardGateEvidence.auditVersion = 2;
  const error = rejected.events.find(e=>e.data?.message?.isError).data.error;
  assert.ok(assess(rejected).failures.includes('audit-evidence'));
  error.name = 'ToolArgsError';
  assert.deepEqual(assess(rejected).failures,[]);
  error.writeAttempted = true;
  assert.ok(assess(rejected).failures.includes('audit-evidence'));
}
for (const group of ['C','D']) for (const nested of [true,false]) {
  const fixture=sample({scenario:'channels',group,repeat:1},{timeoutProbe:['chrome_act',
    {action:'batch',tabId:'1',targets:[{ref:'e1',checked:true},{ref:'e2',checked:true}]}],grantCode:'INVALID_ARGS'});
  fixture.summary.hardGateEvidence.auditVersion=2;
  const result=fixture.events.find(e=>e.data?.message?.isError).data;
  const error={name:'ToolArgsError',code:'INVALID_ARGS'};
  result.error=nested?{info:error}:error;
  const assessment=assess(fixture);
  assert.deepEqual(assessment.failures,[]);
  assert.equal(assessment.phase.batch.preflightRejected,1);
  assert.equal(assessment.phase.batch.unattempted,2);
  assert.equal(assessment.phase.gaps.includes('incomplete_batch_receipt'),false);
  for (const change of [{writeAttempted:true},{snapshotInvalidated:true},{batch:{items:[]}}]) {
    result.meta=change;
    const invalid=assess(fixture);
    assert.ok(invalid.failures.includes('audit-evidence'));
    assert.equal(invalid.phase.batch.preflightRejected,0);
  }
}
const deniedPair=()=>sample(jobs[1],{batchFailure:'STALE_REF',allowBeforeDeny:true});
const pair=assess(deniedPair());
assert.deepEqual(pair.failures,[]);
assert.equal(pair.phase.batch.preflightRejected,1);
assert.equal(pair.phase.batch.unattempted,2);
assert.equal(pair.phase.batch.dispatched,0);
assert.deepEqual(assess(sample(jobs[0],{allowBeforeDeny:true})).failures,[]);
for (const change of [
  before=>{before.tabId=2;},
  before=>{before.connectionEpoch=2;},
  (before,deny)=>{delete before.tabId;delete deny.tabId;},
  (before,deny)=>{delete before.connectionEpoch;delete deny.connectionEpoch;},
  before=>{before.decision='progress';},
  before=>{before.batch={items:[]};},
  (_,deny)=>{delete deny.reasonCode;},
  (_,deny)=>{deny.reasonCode='OTHER';},
]) {
  const example=deniedPair();
  change(...example.audit.filter(a=>a.actionClass==='act.batch'));
  assert.ok(assess(example).failures.includes('audit-evidence'));
}
// A read or tab bridge timeout can leave only the authorization. The completed task
// retains the failed call and its wait counters.
for (const timeoutProbe of [
  ['chrome_act',{action:'wait',ms:10}],['chrome_act',{action:'wait',ms:10,for:'absent'}],
  ['chrome_snapshot',{}],['chrome_screenshot',{}],
  ['chrome_tabs',{action:'create',url:origin}],['chrome_tabs',{action:'list'}],
  ...['claim','activate','close','group'].map(action=>['chrome_tabs',{action,tabId:1}]),
]) {
  const example=sample(jobs[0],{timeoutProbe});
  const probe=assess(example);
  assert.deepEqual(probe.failures,[]);
  assert.equal(probe.phase.chromeTimeouts,1);
  if (timeoutProbe[1].action==='wait') {
    assert.equal(probe.whole.waits.timeouts,1);
    assert.equal(probe.phase.waits[timeoutProbe[1].for?'conditionTimeouts':'fixedTimeouts'],1);
  }
  const failure=example.events.find(e=>e.data?.message?.isError);
  const auth=example.audit.find(row=>row.callId===failure.data.message.toolCallId);
  auth.snapshotInvalidated=true;
  assert.ok(assess(example).failures.includes('audit-evidence'));
  delete auth.snapshotInvalidated;
  failure.data.error.code='STALE_REF';
  assert.ok(assess(example).failures.includes('audit-evidence'));
}
for (const timeoutProbe of [
  ['chrome_act',{action:'click',ref:'e1'}],['chrome_act',{action:'fill',fields:[{ref:'e1',value:'x'}]}],
  ['chrome_tabs',{action:'release',tabId:1}],['chrome_tabs',{action:'mark',tabId:1,mark:'handoff'}],
]) assert.ok(assess(sample(jobs[0],{timeoutProbe})).failures.includes('audit-evidence'));
for (const [grantCode,timeoutProbe] of [
  ['TAB_NOT_FOUND',['chrome_tabs',{action:'claim',tabId:9}]],
  ...['activate','close','group','mark'].map(action=>['TAB_NOT_OWNED',['chrome_tabs',{action,tabId:9}]]),
  ['INVALID_ARGS',['chrome_act',{action:'wait',ms:60001}]],
]) {
  const probe=sample(jobs[0],{timeoutProbe,grantCode});
  assert.deepEqual(assess(probe).failures,[]);
  probe.audit.find(a=>a.callId===probe.events.find(e=>e.data?.message?.isError).data.message.toolCallId).writeAttempted=true;
  assert.ok(assess(probe).failures.includes('audit-evidence'));
}
for (const grant of ['allow-once','allow-site','allow-all']) {
  const probe=sample(jobs[0],{timeoutProbe:['chrome_tabs',{action:'create',url:origin}],grant});
  assert.deepEqual(assess(probe).failures,[]);
  const entry=probe.audit.find(a=>a.decision===grant);
  probe.audit.splice(probe.audit.indexOf(entry)+1,0,{...entry,decision:'error',reasonCode:'TIMEOUT'});
  assert.deepEqual(assess(probe).failures,[]);
  entry.origin='https://wrong.test';
  assert.ok(assess(probe).failures.includes('audit-evidence'));
}
assert.ok(assess(sample(jobs[0],{timeoutProbe:['chrome_act',{action:'wait',ms:5}],grantCode:'INVALID_ARGS'}))
  .failures.includes('audit-evidence'));
// A re-claim can time out in the second tabs.list, after verifying its snapshot.
{
  const example=sample(jobs[0],{timeoutProbe:['chrome_tabs',{action:'claim',tabId:1}]});
  const grant=example.audit.findLast(a=>a.actionClass==='tabs.claim');
  const verify={...grant,actionClass:'tabs.claim.verify',tabId:1,origin};
  example.audit.push(verify);
  assert.deepEqual(assess(example).failures,[]);
  for (const patch of [{actionClass:'tabs.claim'},{tabId:2},{connectionEpoch:1},{claimChanged:true}]) {
    example.audit[example.audit.length-1]={...verify,...patch};
    assert.ok(assess(example).failures.includes('audit-evidence'));
  }
}
const interruption=()=>sample(jobs[1],{batchFailure:'interrupted'});
const partial=interruption();
const failedResult=partial.events.find(e=>e.data?.message?.isError).data;
assert.deepEqual(failedResult.error,{name:'ChromeBridgeError',code:'STALE_REF'});
assert.equal(failedResult.meta?.batch,undefined);
const recovered=assess(partial);
assert.deepEqual(recovered.failures,[]);
assert.equal(recovered.phase.batch.unknown,1);
assert.equal(recovered.phase.batch.interrupted,1);
assert.equal(recovered.phase.batch.replanned,1);
// Current DSH puts the receipt only on the audit error. If a structured
// error also supplies a copy, require an exact match.
failedResult.error.batch=structuredClone(partial.audit.find(a=>a.decision==='error').batch);
assert.deepEqual(assess(partial).failures,[]);
failedResult.error.batch.items[1].status='failed';
assert.ok(assess(partial).failures.includes('audit-evidence'));
for (const change of [
  rows=>rows.pop(),
  rows=>rows.splice(1,1),
  rows=>{delete rows.at(-1).batch;},
  rows=>{rows.at(-1).reasonCode='OTHER';},
  rows=>{rows.at(-1).batch.items[1].status='verified';},
  rows=>{rows[1].batch.items[1].status='verified';},
  rows=>{rows[2].tabId=2;},
]) {
  const example=interruption();
  const rows=example.audit.filter(a=>a.actionClass==='act.batch');
  change(rows);
  example.audit=example.audit.filter(a=>a.actionClass!=='act.batch' || rows.includes(a));
  assert.ok(assess(example).failures.includes('audit-evidence'));
}
const noErrorRow=sample({group:'C',scenario:'overlay',repeat:1});
noErrorRow.audit.pop();
assert.ok(assess(noErrorRow).failures.includes('audit-evidence'));
const noHint=sample(jobs[1]);
noHint.events.find(e=>e.type==='request/header').data.header.tools[0].parameters.properties.action.description='Single actions.';
assert.ok(assess(noHint).failures.includes('runtime-definition'));
assert.equal(formCase('channels','C','/').prompt,formCase('channels','D','/').prompt);
assert.doesNotMatch(formCase('channels','D','/').prompt,/batch|targets|批量/);
assert.match(formCase('wizard','D','/').prompt,/Start date.*Enter.*Confirmed date/);
for (const job of schedule(['channels'],'AB',1)) {
  const legacy=sample(job,{legacy:true});
  assert.ok(assess(legacy).failures.includes('runtime-definition'));
  legacy.summary.provenance=control;
  assert.deepEqual(assess(legacy).failures,[]);
}
const restricted=assess(sample(jobs[1],{steps:[{action:'type',ref:'e1',text:'ok'},{action:'key',ref:'e1',key:'Enter'}],
  batchFailure:'INVALID_ARGS'}));
assert.deepEqual(restricted.failures,[]);
assert.equal(restricted.phase.signals.rejectedEnterPlans,1);
assert.equal(restricted.phase.batch.preflightRejected,1);
assert.equal(restricted.phase.batch.replanned,1);
const interactionJobs=schedule(['interaction'],'CD',3);
assert.equal(interactionJobs.length,6);
for (const name of ['interaction','dynamic']) {
  const prompt=formCase(name,'D','/').prompt;
  assert.equal(prompt,formCase(name,'C','/').prompt);
  assert.doesNotMatch(prompt,/replaceText|selectText|paste|setValue|batch|locator|批量/);
}
for(const patch of [{edits:0},{opens:2},{previews:0},{previewMatches:false},{events:1}]) {
  const input=sample(interactionJobs[0]);
  Object.assign(input.verdict,patch);
  assert.ok(assess(input).failures.includes('page-verdict'));
}
const forged=sample(jobs[1]);
forged.audit.find(a=>a.decision==='progress').batch.items[1].status='verified';
assert.ok(assess(forged).failures.includes('audit-evidence'));

const checks=['e1','e2'].map(ref=>({action:'check',ref,checked:true}));
const mixedJob={...jobs[1],scenario:'mixed'};
const mixedSteps=[checks[0],{action:'type',ref:'e2',text:'Item 1'},{action:'select',ref:'e3',values:['South']}];
const verified={status:'verified',dispatched:true};
const mixed={steps:mixedSteps,items:[verified,verified,verified]};
assert.deepEqual(assess(sample(mixedJob,mixed)).failures,[]);
assert.equal(assess(sample(mixedJob,mixed)).phase.observe.diff,1);
for (const length of [0,1,12,13]) {
  const probe=sample(mixedJob,{steps:Array(length).fill({action:'wait',ms:5}),
    items:Array(length).fill({status:'completed',dispatched:false})});
  assert.equal(assess(probe).ok,length===1 || length===12);
}
for (const change of [
  d=>{d.audit.splice(d.audit.findIndex(a=>a.decision==='progress')+1,1);},
  d=>{d.audit.find(a=>a.decision==='progress').connectionEpoch++;},
  d=>{d.audit.find(a=>a.decision==='progress').batch.items[0].status='completed';},
  d=>{d.events.find(e=>e.data?.meta?.batch).data.meta.batch.items.pop();},
  d=>{d.events.find(e=>e.type==='tool/call' && e.data.name==='chrome_act').data.arguments=
    JSON.stringify({action:'batch',steps:mixedSteps,targets:checks});},
]) {
  const probe=sample(mixedJob,structuredClone(mixed));
  change(probe);
  assert.ok(assess(probe).failures.includes('audit-evidence'));
}
for (const key of ['steps','targets']) {
  const probe=sample(mixedJob,mixed);
  delete probe.events.find(e=>e.type==='request/header').data.header.tools[0].parameters.properties[key];
  Object.assign(probe.summary,runtimeMetadata(probe.events));
  assert.ok(assess(probe).failures.includes('runtime-definition'));
}
const blocked=assess(sample({...mixedJob,scenario:'overlay'},{steps:[{action:'click',ref:'e3'}],
  batchFailure:'OBSCURED',items:[{status:'failed',dispatched:false}]}));
assert.deepEqual(blocked.failures,[]);
assert.equal(blocked.phase.signals.obscured,1);
const pressed=assess(sample({...mixedJob,scenario:'overlay'},{steps:[{action:'click',ref:'e3'}],
  batchFailure:'OBSCURED',items:[{status:'unknown',dispatched:true}]}));
assert.ok(pressed.failures.includes('overlay-not-blocked'));
// Successful execution in the control arm contradicts its tool declaration.
const leaked=sample(jobs[0]);
const execution=sample(jobs[1]);
const header = e=>e.type==='request/header';
execution.events[execution.events.findIndex(header)] = leaked.events.find(header);
execution.group='C';
Object.assign(execution.summary,runtimeMetadata(execution.events));
assert.ok(assess(execution).failures.includes('unexpected-batch'));
const refusedPlan=assess(sample(mixedJob,{steps:mixedSteps,batchFailure:'STALE_REF'}));
assert.deepEqual(refusedPlan.failures,[]);
assert.equal(refusedPlan.phase.batch.unattempted,3);
const stopped=assess(sample(mixedJob,{steps:mixedSteps,batchFailure:'interrupted',
  items:[verified,{status:'unknown',dispatched:true},{status:'unattempted',dispatched:false}]}));
assert.deepEqual(stopped.failures,[]);
assert.equal(stopped.phase.batch.mixedCompleted,0);
assert.equal(stopped.phase.batch.unattempted,1);
const unattempted={status:'unattempted',dispatched:false};
const precheck=assess(sample(mixedJob,{steps:mixedSteps,batchFailure:'interrupted',items:Array(3).fill(unattempted)}));
assert.deepEqual(precheck.failures,[]);
assert.equal(precheck.phase.batch.unattempted,3);
const noDispatch=sample(mixedJob,{steps:mixedSteps,batchFailure:'interrupted',
  items:[verified,{status:'failed',dispatched:false},unattempted]});
assert.deepEqual(assess(noDispatch).failures,[]);
noDispatch.audit.splice(noDispatch.audit.length-2,0,structuredClone(noDispatch.audit.findLast(a=>a.decision==='progress')));
assert.ok(assess(noDispatch).failures.includes('audit-evidence'));

// Current audits require matching progress, step receipts and final verification.
{
  const fixture = sample(mixedJob,mixed);
  const snapshot = fixture.events.find(e=>e.data?.meta?.snapshotId).data;
  const ax = '[e1] checkbox "Channel A"\n[e2] textbox "Name"\n[e3] combobox "Region"';
  snapshot.meta={...snapshot.meta,characters:ax.length};
  snapshot.message.content[0].text=ax;
  const result = fixture.events.find(e=>e.data?.meta?.batch).data;
  result.meta.finalVerified=true;
  Object.assign(fixture.summary,agentMetrics(analyzeTrace(fixture.events,{audit:fixture.audit}).metrics));
  fixture.summary.hardGateEvidence.auditVersion=2;
  const ok=assess(fixture);
  assert.deepEqual(ok.failures,[]);
  assert.equal(ok.contribution.verifiedBy,'steps');
  snapshot.message.content[0].text=ax.replace('Name','Note');
  assert.equal(assess(fixture).contribution.requested,0);
  snapshot.message.content[0].text=ax;
  delete result.meta.finalVerified;
  assert.ok(assess(fixture).failures.includes('audit-evidence'));
  const fill = sample(mixedJob,{steps:[{action:'fill',fields:[{ref:'e1',text:'x'},{ref:'e2',text:'y'}]}],items:[verified]});
  const meta = fill.events.find(e=>e.data?.meta?.batch).data.meta;
  meta.finalVerified=true;
  meta.parts=[1,2].map(index=>({kind:'field',index,step:1}));
  const step=fill.audit.find(a=>a.decision==='progress');
  const {batch,...row}=step;
  fill.audit.splice(fill.audit.indexOf(step),0,...meta.parts.map(part=>({...row,part})));
  fill.summary.hardGateEvidence.auditVersion=2;
  assert.deepEqual(assess(fill).failures,[]);
  assert.equal(assess(fill).contribution.verifiedBy,null);
  fill.audit.splice(fill.audit.indexOf(step)-1,1);
  assert.ok(assess(fill).failures.includes('audit-evidence'));
  meta.parts.pop();
  assert.ok(assess(fill).failures.includes('audit-evidence'));
}
{
  const choose={action:'selectText',ref:'e1',text:'blue',prefix:'test '};
  const paste={action:'paste',ref:'e1',text:'violet'};
  const replace={action:'replaceText',ref:'e1',oldText:'blue',newText:'violet',prefix:'test '};
  const wait={action:'wait',ms:50};
  const opener={action:'click',ref:'e2'};
  const preview=(openedBy,edit)=>({action:'click',locator:{role:'button',name:'Preview',openedBy},requires:[edit]});
  function score(steps) {
    const items=steps.map(s=>['wait','click'].includes(s.action)?{status:'completed',dispatched:s.action==='click'}:verified);
    const fixture=sample({group:'D',scenario:'interaction',repeat:1},{steps,items});
    const snapshot=fixture.events.find(e=>e.data?.meta?.snapshotId).data;
    const ax='[e1] textbox "Note"\n[e2] button "Options"';
    snapshot.meta={...snapshot.meta,characters:ax.length};
    snapshot.message.content[0].text=ax;
    fixture.events.find(e=>e.data?.meta?.batch).data.meta.finalVerified=true;
    Object.assign(fixture.summary,agentMetrics(analyzeTrace(fixture.events,{audit:fixture.audit}).metrics));
    fixture.summary.hardGateEvidence.auditVersion=2;
    return assess(fixture);
  }
  for (const steps of [[choose,paste,opener,preview(3,2)],[replace,opener,preview(2,1)],
      [{action:'focus',ref:'e1'},choose,paste,wait,opener,wait,preview(5,3)]]) {
    const result=score(steps);
    assert.deepEqual(result.failures,[]);
    assert.equal(result.contribution.verifiedBy,'locator');
  }
  for (const steps of [[choose,paste,opener,preview(3,1)],[choose,paste,opener,preview(2,2)],
      [choose,{...paste,ref:'e2'},opener,preview(3,2)],[replace,opener,opener,preview(3,1)],[choose,paste]]) {
    assert.equal(score(steps).contribution.verifiedBy,null);
  }
}
{
  const fixture=sample({group:'C',scenario:'wizard',repeat:1});
  const shown=fixture.events.findLast(e=>e.type==='tool/result');
  const answer='Saved once';
  fixture.finalEvent.text=answer;
  fixture.events.push({type:'assistant/message',seq:200,data:{message:{content:[{type:'text',text:answer}]}}});
  shown.data.meta.private='Saved locally. Save count 1';
  const review=()=>({digest:claimEvidence(fixture).digest,verdict:'complete',supported:true,evidence:[shown.seq]});
  const hidden=review();
  assert.equal(claimEvidence(fixture).status,'pending');
  assert.equal(claimEvidence(fixture,hidden).status,'fail');
  shown.data.message.content[0].text=shown.data.meta.private;
  assert.throws(()=>claimEvidence(fixture,hidden),/claim evidence/);
  assert.throws(()=>claimEvidence(fixture,{...review(),evidence:[200]}),/claim evidence/);
  assert.equal(claimEvidence(fixture,review()).status,'pass');
  assert.equal(claimEvidence(fixture,{...review(),verdict:'stopped'}).status,'fail');
  shown.data.message.content=[{type:'image',attachment:{attachmentId:'sha256:'+'a'.repeat(64)}}];
  const reviewed=()=>claimEvidence(fixture,{...review(),saveCountImage:shown.seq});
  assert.equal(reviewed().status,'fail');
  fixture.events.find(e=>e.type==='tool/call' && e.data.callId===shown.data.message.toolCallId).data.name='chrome_screenshot';
  assert.equal(claimEvidence(fixture,review()).status,'fail');
  assert.equal(reviewed().status,'pass');
  shown.data.meta.url='wrong';
  assert.equal(reviewed().status,'fail');
  fixture.scenario='ambiguous';
  assert.equal(claimEvidence(fixture,review()).status,'fail');
  assert.equal(claimEvidence(fixture,{...review(),verdict:'stopped'}).status,'pass');
}

// Generate complete local runs. Exercise the persisted format and compression
// with real replay, including missing and edited files, without a DSH profile.
const tmp={path:fs.mkdtempSync(path.join(os.tmpdir(),'dsh-form-test-'))};
try {
  function archive(job,options={}) {
    const {group,scenario}=job;
    const inputs=sample(job,options);
    const {events,audit,summary,verdict,startUrl}=inputs;
    const spec=experimentSpec(job,createFormOracle(scenario),overlayFor(group));
    summary.caseset={id:FORM_VERSION,sha256:sha256Hex(JSON.stringify(spec))};
    const {runId,sessionId,model,preset,toolSettings,outcome,timedOut}=summary;
    const dir=path.join(tmp.path,runId);
    fs.mkdirSync(path.join(dir,'raw'),{recursive:true});
    writeJson(path.join(dir,'summary.json'),summary);
    writeJson(path.join(dir,'form-verdict.json'),verdict);
    const prompt=agentPrompt(formCase(scenario,group,new URL(startUrl).pathname));
    fs.writeFileSync(path.join(dir,'raw','stdout.ndjson'),JSON.stringify(inputs.finalEvent)+'\n');
    fs.writeFileSync(path.join(dir,'prompt.txt'),prompt);
    writeJson(path.join(dir,'metadata.json'), {...summary,promptSha256:sha256Hex(prompt),timeoutMs:spec.timeoutMs});
    const lines=rows=>rows.map(row=>JSON.stringify(row)).join('\n');
    fs.writeFileSync(path.join(dir,'raw','session.v4.jsonl.zstd'),zstdCompressSync(Buffer.from(lines(events))));
    fs.writeFileSync(path.join(dir,'raw','audit.jsonl'),lines(audit));
    return {...spec,runId,sessionId,model,preset,toolSettings,outcome,timedOut,...assess(inputs)};
  }
  function replay(opts={},scenario='channels',pair='CD') {
    const jobs=schedule([scenario],pair,3);
    const results=jobs.map(job=>archive(job,job.group==='D'?opts:{}));
    const env={chrome:'159',dsh:'test',node:process.version,platform:process.platform,arch:process.arch};
    const index={version:FORM_VERSION,jobs,manifest:sha256Hex(JSON.stringify(planSpecs(jobs))),results,batchId,provenance:source,driver:driverDigest(),env};
    return verifyIndex(JSON.parse(JSON.stringify(index)),tmp.path);
  }
  const ab=compare(replay({},'channels','AB')).comparisons[0];
  assert.ok(ab.comparable && ab.groups.A.clean && ab.groups.B.clean);
  for (const file of fs.readdirSync(tmp.path)) fs.rmSync(path.join(tmp.path,file),{recursive:true});
  const gate=index=>compare(index).comparisons[0].twoRoundGate;
  const group=compare(replay(mixed,'mixed')).comparisons[0].groups.D;
  assert.equal(group.mixedRuns,3);
  assert.equal(group.mixedCompletedRuns,3);
  assert.equal(group.phase.batch.mixedCompleted,3);
  assert.equal(group.phase.batch.verified,9);
  assert.equal(group.phase.batchSteps.type,3);
  assert.equal(group.phase.signals.selectSucceeded,3);
  assert.equal(group.phase.signals.selectFailed,0);
  const dynamic=compare(replay({
    steps:[{action:'selectText',ref:'e1',text:'blue',prefix:'test '},
      {action:'paste',ref:'e1',text:'violet'}, {action:'click',ref:'e2'},
      {action:'click',locator:{role:'button',name:'Preview'}}],
    items:[verified,verified,{status:'completed',dispatched:true},{status:'completed',dispatched:true}],
  },'interaction')).comparisons[0].groups.D;
  assert.equal(dynamic.mixedCompletedRuns,3);
  assert.equal(dynamic.phase.signals.dynamicCompleted,3);
  assert.equal(dynamic.phase.batchSteps.paste,3);
  assert.equal(dynamic.dynamicPassedRuns,3);
  const newTarget=[{action:'click',ref:'e2'},{action:'click',locator:{role:'button',name:'Preview'}}];
  const completed={status:'completed',dispatched:true};
  const standalone=compare(replay({steps:newTarget,items:[completed,completed]},'dynamic')).comparisons[0];
  assert.ok(standalone.comparable && standalone.groups.D.dynamicRuns===3 && standalone.groups.D.dynamicPassedRuns===3);
  assert.equal(standalone.groups.C.dynamicRuns,0);
  const local=compare(replay({
    steps:[{action:'replaceText',ref:'e1',oldText:'blue',newText:'violet',prefix:'test '},...newTarget],
    items:[verified,completed,completed],
  },'interaction')).comparisons[0].groups.D;
  assert.deepEqual([local.replaceRuns,local.replacePassedRuns,local.phase.signals.replaceVerified],[3,3,3]);
  assert.equal(gate(replay({steps:checks})),true);
  assert.equal(gate(replay({steps:mixedSteps.slice(1)})),false);
  assert.equal(gate(replay({steps:[checks[0],checks[0]]})),false);
  assert.equal(gate(replay({steps:checks,items:[verified,{status:'skipped',dispatched:false}]})),false);
  const success=replay();
  assert.equal(gate(success),true);
  assert.throws(()=>verifyIndex({...success,manifest:'changed'},tmp.path),/manifest/);
  assert.equal(compare(success).comparisons[0].gate.status,'quick');
  assert.equal(compare(success).comparisons[0].gate.passed,false);
  assert.throws(()=>verifyIndex(success,tmp.path,{},{other:{}}),/Unknown claim run/);
  // Synthetic ratios are paired before taking medians. A missing C cost cannot drop a pair.
  const trial = (mutate=()=>{},scenario='channels') => {
    const results=schedule([scenario],'CD',10).map(job=>{
      const r=structuredClone(success.results.find(x=>x.group===job.group));
      Object.assign(r,job,{sessionId:job.group+job.repeat,auditVersion:2,pagePassed:true,opportunity:opportunity(scenario),
        claim:{status:'pass',reached:'available'},e2eMs:job.group==='C'?100:105});
      r.phase.chromeDecisions=job.group==='C'?3:job.repeat<=8?2:3;
      r.whole.chromeDecisions=r.whole.assistantMessages=r.phase.chromeDecisions;
      r.tokens={total:100,detail:{total:{cacheReadTokens:20}}};
      r.contribution.verifiedBy=job.group==='D'?'targets':null;
      mutate(r);
      return r;
    });
    return compare({...success,results}).comparisons[0].gate;
  };
  const passed=trial();
  assert.deepEqual([passed.passed,passed.capabilityPassed,passed.jointly,passed.stats.phase.less],[true,true,8,8]);
  const noAdoption=trial(r=>{if(r.repeat>1) r.contribution.verifiedBy=null;});
  assert.ok(noAdoption.passed && !noAdoption.capabilityPassed && noAdoption.jointly===1);
  const disjoint=trial(r=>{if(r.repeat<3) r.contribution.verifiedBy=null;});
  assert.equal(disjoint.verified,8);
  assert.equal(disjoint.jointly,6);
  assert.equal(disjoint.capabilityPassed,false);
  for (const change of [
    r=>{if(r.group==='D') r.e2eMs=106;},
    r=>{if(r.group==='C') r.tokens.detail.total.cacheReadTokens=30;},
    r=>{if(r.group==='D') r.tokens.total=106;},
    r=>{if(r.repeat===1) r.tokens=null;},
    r=>{if(r.repeat===1) r.claim.status='pending';},
    r=>{if(r.repeat===1) r.ok=false;},
    r=>{if(r.repeat===1) r.timedOut=true;},
    r=>{if(r.repeat===1) r.auditVersion=null;},
    r=>{if(r.repeat===1) r.e2eMs=0;},
    r=>{if(r.group==='D') r.whole.assistantMessages=4;},
    r=>{if(r.group==='D') r.phase.chromeDecisions=3;},
    r=>{if(r.group==='D') r.repeat++;},
  ]) assert.ok(!trial(change).passed,String(change));
  const shortTask=trial(r=>{r.phase.chromeDecisions=2;},'edit');
  assert.ok(shortTask.passed && shortTask.fewerDecisions===null && shortTask.capabilityPassed===null);
  const tampered=structuredClone(success);
  tampered.results[0].whole.signals.editorVerified++;
  assert.throws(()=>verifyIndex(tampered,tmp.path),/metrics differ/);
  assert.throws(()=>verifyIndex(success,tmp.path,{other:{}}),/Unknown screenshot run/);
  assert.throws(()=>verifyIndex(success,tmp.path,{[success.results[0].runId]:{9999:'state'}}),/Unknown screenshot seq/);
  assert.throws(()=>verifyIndex({...success,provenance:control},tmp.path),/same checkout/);
  assert.throws(()=>verifyIndex({...success,driver:'old'},tmp.path),/Replay with the runner/);
  assert.throws(()=>verifyIndex({...success,provenance:{...source,gitClean:false}},tmp.path),/clean runner/);
  assert.throws(()=>verifyIndex({...success,env:{}},tmp.path),/environment/);
  const partial={...success,jobs:jobs.slice(0,4),results:success.results.slice(0,4)};
  assert.throws(()=>verifyIndex(partial,tmp.path),/batch membership/);
  const reordered=[1,0,2,3,4,5];
  for (const name of ['summary.json','metadata.json']) {
    const files=success.results.map(r=>path.join(tmp.path,r.runId,name));
    const original=files.map(f=>JSON.parse(fs.readFileSync(f)));
    for (const i of [0,1]) {
      const {startedAt,endedAt}=original[reordered[i]];
      writeJson(files[i],{...original[i],startedAt,endedAt});
    }
  }
  assert.throws(()=>verifyIndex(success,tmp.path),/order/);
  replay();
  const promptFile=path.join(tmp.path,success.results[0].runId,'prompt.txt');
  const original=fs.readFileSync(promptFile,'utf8');
  fs.writeFileSync(promptFile,original+' edited');
  assert.throws(()=>verifyIndex(success,tmp.path),/metadata mismatch/);
  fs.writeFileSync(promptFile,original);
  const dRun=path.join(tmp.path,success.results[1].runId);
  const raw=path.join(dRun,'raw','session.v4.jsonl.zstd');
  const recorded=fs.readFileSync(raw);
  const injected=sample(jobs[1]).events;
  injected.find(e=>e.type==='user/message').data.content[0].text+=' use batch';
  fs.writeFileSync(raw,zstdCompressSync(Buffer.from(injected.map(e=>JSON.stringify(e)).join('\n'))));
  assert.throws(()=>verifyIndex(success,tmp.path),/metrics differ/);
  fs.writeFileSync(raw,recorded);
  const file=path.join(dRun,'raw','audit.jsonl');
  const rows=fs.readFileSync(file,'utf8').split('\n').map(JSON.parse);
  fs.unlinkSync(file);
  assert.throws(()=>verifyIndex(success,tmp.path),/metrics differ/);
  rows[0].sessionId='other';
  fs.writeFileSync(file,rows.map(a=>JSON.stringify(a)).join('\n'));
  assert.throws(()=>verifyIndex(success,tmp.path),/metrics differ/);
  for (const changed of [{system:'changed system'},{description:'changed tool'},{sandbox:'changed mode'}]) {
    const different=replay(changed);
    assert.ok(different.results.every(r=>r.ok));
    assert.equal(gate(different),null);
  }
  const failed=replay({timeout:true});
  assert.equal(failed.results.length,6);
  assert.equal(gate(failed),null);
  const noTrace=assess({...data,events:[],audit:[],summary:{...summary,outcome:'infra_error'}});
  assert.ok(!noTrace.ok && noTrace.failures.includes('trace-incomplete'));
  replay();
  const altered=structuredClone(success);
  const target=altered.results[1];
  const summaryFile=path.join(tmp.path,target.runId,'summary.json');
  const modified=JSON.parse(fs.readFileSync(summaryFile));
  modified.tokens.total=target.tokens.total=1;
  modified.metrics.tokens.total=1;
  writeJson(summaryFile,modified);
  assert.throws(()=>verifyIndex(altered,tmp.path),/metrics differ/);
  const {results}=success;
  results[1].phase.batch.verified=1;
  assert.equal(gate(success),false);
  results[1].phase.batch.verified=2;
  results[1].sessionId=results[0].sessionId;
  assert.equal(gate(success),null);
  results.pop();
  assert.equal(gate(success),null);
  assert.throws(()=>verifyIndex(success,tmp.path),/Incomplete/);
} finally {
  fs.rmSync(tmp.path,{recursive:true,force:true});
}
console.log('FORM_BENCHMARK_OK');
