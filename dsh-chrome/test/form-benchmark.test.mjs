import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { agentMetrics, runtimeMetadata } from '../evals/runner/run.mjs';
import { analyzeTrace } from '../evals/runner/trace.mjs';
import { sha256Hex, writeJson } from '../evals/runner/util.mjs';
import { assess, driverDigest, checkSource, experimentSpec, formCase, overlayFor, schedule } from '../evals/runner/form-benchmark.mjs';
import { compare, verifyIndex } from '../evals/runner/form-report.mjs';
import { createFormOracle } from '../evals/runner/form-oracle.mjs';

const jobs = schedule(['channels'],'CD',3);
assert.equal(jobs.map(j=>j.group).join(''),'CDDCCD');
assert.throws(()=>schedule(['channels','channels'],'CD',3));
assert.throws(()=>schedule(['wizard'],'AB',0));
assert.throws(()=>schedule(['wizard'],'DC',1));
assert.throws(()=>formCase('__proto__','B','/'));
const expected = 'a'.repeat(40);
const source = {runnerCommit:'b'.repeat(40),loadedPluginCommit:expected,gitClean:true,loadedPluginGitClean:true};
checkSource(source,expected);
for (const bad of [{gitClean:false},{loadedPluginGitClean:null},{loadedPluginCommit:source.runnerCommit}]) {
  assert.throws(()=>checkSource({...source,...bad},expected));
}
const make = group => experimentSpec({group, repeat:1, scenario:'channels'},createFormOracle('channels'),overlayFor(group));
assert.deepEqual(make('A'),make('A'));
assert.equal(make('A').task,make('D').task);
assert.notEqual(make('A').task,make('B').task);
assert.notEqual(make('C').patch,make('D').patch);
assert.equal(make('C').fixture,make('D').fixture);

const origin='http://127.0.0.1:59321';
const startUrl=origin+'/form-test.html';
const batchId='form-v1-synthetic';
function sample({group,scenario,repeat}, {system='private system', sandbox='workspace-write',
    description='One action', embedded=false, timeout=false}={}) {
  const sessionId='session-'+group+repeat;
  const enabled=group==='D';
  const props={action:{enum:['click','navigate',...(enabled ? ['batch'] : [])]},
    ...(enabled && {targets:{type:'array'}})};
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
  function add(name, args, meta={}, error) {
    const id=String(events.length);
    emit('step/start',{step:id});
    emit('assistant/message',{step:id,usage:{inputTokens:5,cacheReadTokens:10,cacheWriteTokens:2,outputTokens:1,totalTokens:18},
      message:{id,content:[{type:'tool-call',name,id}]}});
    emit('tool/call',{callId:id,name,arguments:JSON.stringify(args)});
    const text=meta.observation ? 'Fresh snapshot\nx' : 'x';
    emit('tool/result',{error,meta,message:{toolCallId:id,isError:Boolean(error),content:[{type:'text',text}]}});
    const row={sessionId,callId:id,tool:name,decision:'allow',origin,tabId:1,
      actionClass:name==='chrome_snapshot' ? 'observe' : name.slice(7)+'.'+args.action};
    audit.push(row);
    if (args.action==='claim') audit.push({...row,actionClass:'tabs.claim.verify'});
    if (meta.batch) {
      const [first]=meta.batch.items;
      audit.push({...row,decision:'progress',batch:{items:[first,{status:'unattempted',dispatched:false}]}},
        {...row,decision:'progress',batch:meta.batch});
    }
    if (meta.observation) audit.push({...row,actionClass:'observe'});
  }
  const tab={tabId:1,url:startUrl};
  const snapshot={...tab,snapshotId:'ss',characters:1,reads:{full:1,partial:0,text:0}};
  emit('user/message',{});
  add('chrome_tabs',{action:'claim',tabId:1});
  if (embedded) add('chrome_act',{action:'navigate',url:startUrl,observe:'full'},{...tab,observation:snapshot});
  else add('chrome_snapshot',{},snapshot);
  if (scenario==='overlay') add('chrome_act',{action:'click',ref:'e3'},{},{code:'OBSCURED'});
  else if (enabled) {
    const targets=['e1','e2'].map(ref=>({ref,checked:true}));
    add('chrome_act',{action:'batch',targets},{...tab,batch:{items:targets.map(()=>({status:'verified',dispatched:true}))}});
  } else for (const ref of ['e1','e2']) add('chrome_act',{action:'click',ref},tab);
  emit('turn/end',{reason:{kind:'completed'}});
  const state={siteGrants:{[origin]:{}}};
  const evidence=analyzeTrace(events,{audit,stateBefore:state,stateAfter:state});
  const summary={sessionId,runId:'run-'+group+repeat,caseId:'form-'+scenario,label:'form-v1-'+group,
    repeat,batchId,provenance:source,outcome:timeout?'fail':'pass',timedOut:timeout,
    hardGateViolations:[],hardGateEvidence:evidence.hardGateEvidence,hardGates:evidence.hardGates,
    dataQualityGaps:timeout?['timeout']:[],...runtimeMetadata(events),...agentMetrics(evidence.metrics)};
  return {scenario,group,events,audit,summary,verdict:{scenario,ok:true},startUrl};
}

const data=sample({group:'C',scenario:'overlay',repeat:1});
const {events,audit,summary}=data;
const ok=assess(data);
assert.deepEqual(ok.failures,[]);
assert.equal(ok.whole.firstInputTokens,17);
assert.equal(ok.whole.chromeDecisions,3);
assert.equal(ok.phase.chromeDecisions,2);
assert.equal(ok.phase.stepToReplyMs,20);
assert.ok(!JSON.stringify(ok).includes('private system'));
for (const patch of [{group:'D'},{startUrl:'wrong'},{verdict:{ok:false}}, {audit:[]},
  {audit:audit.slice(1)}, {audit:audit.map(a=>({...a,sessionId:'other'}))},
  {summary:{...summary,toolSettings:'forged'}},{summary:{...summary,outcome:'fail'}},
  {summary:{...summary,hardGateViolations:['grant_mismatch']}},
  {summary:{...summary,dataQualityGaps:['gap']}},{events:events.slice(0,-2)}]) {
  assert.equal(assess({...data,...patch}).ok,false);
}
events.at(-2).data.error.code='INVALID_ACTION';
assert.ok(assess(data).failures.includes('overlay-not-blocked'));

const embedded=sample(jobs[0],{embedded:true});
assert.deepEqual(assess(embedded).failures,[]);
assert.ok(assess({...embedded,audit:embedded.audit.filter(a=>a.actionClass!=='observe')}).failures.includes('audit-evidence'));
const observed=embedded.events.find(e=>e.data?.meta?.observation);
for (const patch of [{tabId:2},{url:'wrong'},{characters:2}]) {
  const copy=structuredClone(embedded);
  Object.assign(copy.events[observed.seq].data.meta.observation,patch);
  assert.equal(assess(copy).ok,false);
}
const forged=sample(jobs[1]);
forged.audit.find(a=>a.decision==='progress').batch.items[1].status='verified';
assert.ok(assess(forged).failures.includes('audit-evidence'));

// Generate complete local runs. Exercise the persisted format and compression
// with real replay, including missing and edited files, without a DSH profile.
const tmp={path:fs.mkdtempSync(path.join(os.tmpdir(),'dsh-form-test-'))};
try {
  function archive(job,options={}) {
    const {group,scenario}=job;
    const inputs=sample(job,options);
    const {events,audit,summary,verdict}=inputs;
    const spec=experimentSpec(job,createFormOracle(scenario),overlayFor(group));
    summary.caseset={id:'form-v1',sha256:sha256Hex(JSON.stringify(spec))};
    const {runId,sessionId,model,preset,toolSettings,outcome,timedOut}=summary;
    const dir=path.join(tmp.path,runId);
    fs.mkdirSync(path.join(dir,'raw'),{recursive:true});
    writeJson(path.join(dir,'summary.json'),summary);
    writeJson(path.join(dir,'form-verdict.json'),verdict);
    const task=formCase(scenario,group,new URL(startUrl).pathname);
    const prompt='Start URL: '+startUrl+'\n\n'+task.prompt;
    fs.writeFileSync(path.join(dir,'prompt.txt'),prompt);
    writeJson(path.join(dir,'metadata.json'), {...summary,promptSha256:sha256Hex(prompt),timeoutMs:spec.timeoutMs});
    const lines=rows=>rows.map(row=>JSON.stringify(row)).join('\n');
    fs.writeFileSync(path.join(dir,'raw','session.v4.jsonl.zstd'),zstdCompressSync(Buffer.from(lines(events))));
    fs.writeFileSync(path.join(dir,'raw','audit.jsonl'),lines(audit));
    return {...spec,runId,sessionId,model,preset,toolSettings,outcome,timedOut,...assess(inputs)};
  }
  function replay(opts={}) {
    const results=jobs.map(job=>archive(job,job.group==='D'?opts:{}));
    const index={version:'form-v1',jobs,results,batchId,provenance:source,driver:driverDigest()};
    return verifyIndex(JSON.parse(JSON.stringify(index)),tmp.path);
  }
  const gate=index=>compare(index).comparisons[0].twoRoundGate;
  const success=replay();
  assert.equal(gate(success),true);
  assert.throws(()=>verifyIndex({...success,driver:'old'},tmp.path),/Replay with the runner/);
  assert.throws(()=>verifyIndex({...success,provenance:{...source,gitClean:false}},tmp.path),/clean runner/);
  const promptFile=path.join(tmp.path,success.results[0].runId,'prompt.txt');
  const original=fs.readFileSync(promptFile,'utf8');
  fs.writeFileSync(promptFile,original+' edited');
  assert.throws(()=>verifyIndex(success,tmp.path),/metadata mismatch/);
  fs.writeFileSync(promptFile,original);
  const file=path.join(tmp.path,success.results[1].runId,'raw','audit.jsonl');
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
