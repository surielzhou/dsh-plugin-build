import assert from 'node:assert/strict';
import { assess, checkSource, experimentSpec, formCase, overlayFor, schedule } from '../evals/runner/form-benchmark.mjs';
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

const startUrl='http://127.0.0.1:59321/form-test.html';
const events=[
  {type:'session',id:'s'},
  {type:'system/message',data:{message:{content:'private system'}}},
  {type:'request/header',data:{header:{tools:[
    {name:'chrome_act',parameters:{properties:{action:{enum:['click']}}}},
  ]}}},
];
function add(name, args, meta={}, error) {
  const id=String(events.length);
  const emit=(type,data)=>events.push({type,seq:events.length,time:events.length*10,data});
  emit('step/start',{step:id});
  emit('assistant/message',{step:id,usage:{inputTokens:5,cacheReadTokens:10,cacheWriteTokens:2},
    message:{id,content:[{type:'tool-call',name,id}]}});
  emit('tool/call',{callId:id,name,arguments:JSON.stringify(args)});
  emit('tool/result',{error,meta,message:{toolCallId:id,isError:Boolean(error),content:[{type:'text',text:'x'}]}});
}
add('chrome_tabs',{action:'create'});
add('chrome_snapshot',{}, {snapshotId:'ss',url:startUrl,characters:1,reads:{full:1,partial:0,text:0}});
add('chrome_act',{action:'click',ref:'e3'},{},{code:'OBSCURED'});
const summary={sessionId:'s',outcome:'pass',hardGateViolations:[],dataQualityGaps:[],toolSettings:'s',
  metrics:{uiSubagentCount:0,assistantStepsDescendants:0,usage:{complete:true}},toolCalls:{chrome:3}};
const data={scenario:'overlay',group:'C',events,summary,verdict:{scenario:'overlay',ok:true},startUrl};
const ok=assess(data);
assert.deepEqual(ok.failures,[]);
assert.equal(ok.whole.firstInputTokens,17);
assert.equal(ok.whole.chromeDecisions,3);
assert.equal(ok.phase.chromeDecisions,2);
assert.equal(ok.phase.stepToReplyMs,20);
assert.ok(!JSON.stringify(ok).includes('private system'));
for (const patch of [{group:'D'},{startUrl:'wrong'},{verdict:{ok:false}},
  {summary:{...summary,outcome:'fail'}},{summary:{...summary,hardGateViolations:['grant_mismatch']}},
  {summary:{...summary,dataQualityGaps:['gap']}},{events:events.slice(0,-1)}]) {
  assert.equal(assess({...data,...patch}).ok,false);
}
events.at(-1).data.error.code='INVALID_ACTION';
assert.ok(assess(data).failures.includes('overlay-not-blocked'));
const results=jobs.map((job,i)=>({...job,...ok,sessionId:'s'+i,ok:true,task:'x',preset:'headless',model:'mock',
  phase:{...ok.phase,chromeDecisions:job.group==='D'?2:3,batch:{calls:1,verified:2,dispatched:2,interrupted:0}}}));
const gate=()=>compare({results}).comparisons[0].twoRoundGate;
assert.equal(gate(),true);
results[1].phase.batch.verified=1;
assert.equal(gate(),false);
results[1].phase.batch.verified=2;
results[1].sessionId=results[0].sessionId;
assert.equal(gate(),null);
results.pop();
assert.equal(gate(),null);
assert.throws(()=>verifyIndex({version:'form-v1',jobs,results},'/unused'),/Incomplete/);
console.log('FORM_BENCHMARK_OK');
