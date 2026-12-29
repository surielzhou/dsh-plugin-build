// Rebuild decision counts from local traces. Do not rewrite official reports.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { readJson, runsDir, sha256Hex } from './util.mjs';
import { summarizeDecisions } from './decisions.mjs';
import { createFormOracle } from './form-oracle.mjs';
import { readTrace, checkSource, driverDigest, assess, formCase, experimentSpec, overlayFor } from './form-benchmark.mjs';

const same = (items, fn) => items.length > 0 && items.every(r => isDeepStrictEqual(fn(r),fn(items[0])));
const row = (r, fields) => Object.fromEntries(fields.map(k => [k, r[k]]));
function median(values) {
  if (!values.length || !values.every(Number.isFinite)) return null;
  const sorted = values.toSorted((a,b) => a-b);
  const i = Math.floor(values.length/2);
  return values.length % 2 ? sorted[i] : (sorted[i-1]+sorted[i])/2;
}
function localRun(root, id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Error('Invalid run ID');
  return path.join(root,id);
}

export function historical(report, root) {
  const cases = {};
  const runs = report.runs.filter(r => r.bucket === 'positive_browser_execution');
  if (!runs.length || new Set(runs.map(r => r.runId)).size !== runs.length) throw Error('Invalid historical selection');
  for (const run of runs) {
    const {events,audit} = readTrace(localRun(root,run.runId));
    const s = summarizeDecisions(events,{audit});
    if (!run.sessionId || events.find(e => e.type === 'session')?.id !== run.sessionId || s.gaps.length ||
        s.chromeCalls !== run.toolCalls.chrome || s.chromeErrors !== run.toolCalls.errors ||
        !isDeepStrictEqual(s.tools,run.toolCalls.byName)) throw Error('Historical trace mismatch: ' + run.runId);
    const c = cases[run.caseId] ??= {runs:0,pass:0,decisions:0,calls:0,errors:0,attempts:0,rejected:0,
      sessionsWithRejections:0,recoveryDecisions:0,byAction:{},firstInput:[]};
    c.runs++;
    if (run.outcome === 'pass') c.pass++;
    c.decisions+=s.chromeDecisions;
    c.calls+=s.chromeCalls;
    c.errors+=s.chromeErrors;
    c.attempts+=s.form.attempts;
    c.rejected+=s.form.rejected;
    c.sessionsWithRejections+=Number(s.form.rejected>0);
    c.recoveryDecisions+=s.form.recoveryDecisions;
    c.firstInput.push(s.firstInputTokens);
    for (const [name, counts] of Object.entries(s.form.byAction)) {
      const group = c.byAction[name] ??= {};
      for (const [key,n] of Object.entries(counts)) group[key]=(group[key]??0)+n;
    }
  }
  return {schema:'decisions-v1', cases};
}

// Recompute all per-run evidence used by the comparison. A missing result is
// a gap, never an invitation to discard a timeout or cherry-pick a retry.
export function verifyIndex(index, root, annotations={}) {
  if (index.version !== 'form-v1' || !index.jobs?.length || index.jobs.length !== index.results.length ||
      new Set(index.results.map(r=>r.runId)).size !== index.results.length) throw Error('Incomplete or duplicate experiment');
  checkSource(index.provenance, index.provenance?.loadedPluginCommit);
  if (index.driver !== driverDigest()) throw Error('Replay with the runner used to collect these events');
  const results = index.results.map((r,i) => {
    const {scenario,group,repeat,runId} = r;
    const dir = localRun(root,runId);
    const summary = readJson(path.join(dir,'summary.json'));
    const metadata = readJson(path.join(dir,'metadata.json'));
    const verdict = readJson(path.join(dir,'form-verdict.json'));
    const prompt = fs.readFileSync(path.join(dir,'prompt.txt'),'utf8');
    const startUrl = prompt.split('\n')[0].slice('Start URL: '.length);
    const spec = experimentSpec(index.jobs[i],createFormOracle(scenario),overlayFor(group));
    const hash = sha256Hex(JSON.stringify(spec));
    const fields = ['sessionId','runId','label','batchId','caseId','caseset','provenance','repeat','timedOut'];
    if (!isDeepStrictEqual(row(metadata,fields),row(summary,fields)) || metadata.promptSha256 !== sha256Hex(prompt) ||
        metadata.timeoutMs !== spec.timeoutMs || !startUrl.startsWith('http://127.0.0.1:59321/form-') ||
        !isDeepStrictEqual(row(r,Object.keys(spec)),spec) || !isDeepStrictEqual(index.jobs[i], {scenario,group,repeat}) ||
        summary.caseset?.sha256 !== hash || !isDeepStrictEqual(index.provenance, summary.provenance) ||
        summary.batchId !== index.batchId || summary.runId !== runId || summary.sessionId !== r.sessionId ||
        summary.caseId !== 'form-'+scenario || summary.repeat !== repeat || summary.label !== 'form-v1-'+group ||
        !isDeepStrictEqual(row(r,['model','toolSettings','preset','outcome','timedOut']),
          row(summary,['model','toolSettings','preset','outcome','timedOut'])) ||
        prompt !== 'Start URL: '+startUrl+'\n\n'+formCase(scenario,group,new URL(startUrl).pathname).prompt) {
      throw Error('Form metadata mismatch: '+runId);
    }
    const inputs = {group,scenario,summary,verdict,startUrl,...readTrace(dir)};
    const rebuilt = assess(inputs);
    if (!isDeepStrictEqual(row(r,Object.keys(rebuilt)),rebuilt)) throw Error('Recomputed form metrics differ: '+runId);
    return annotations[runId] ? {...r,...assess({...inputs,screenshotPurposes:annotations[runId]})} : r;
  });
  return {...index,results};
}

export function compare(index) {
  const {results} = index;
  const output = [];
  for (const scenario of new Set(results.map(r => r.scenario))) {
    const sample = results.filter(r => r.scenario === scenario);
    const groups = {};
    for (const group of new Set(sample.map(r=>r.group))) {
      const data = sample.filter(r=>r.group===group);
      const clean = data.every(r => r.ok && r.outcome === 'pass' && r.timedOut === false &&
        r.auditDigest && r.systemPrompt && r.toolDefinition && r.toolSettings && r.comparisonSettings) &&
        same(data,r=>[r.task,r.patch,r.toolDefinition,r.toolSettings,r.systemPrompt,r.comparisonSettings]);
      groups[group] = {runs:data.length, pass:data.filter(r=>r.ok).length,clean,
        phaseDecisions:median(data.map(r=>r.phase.chromeDecisions)), decisions:median(data.map(r=>r.whole.chromeDecisions)),
        chromeCalls:median(data.map(r=>r.whole.chromeCalls)), firstInputTokens:median(data.map(r=>r.whole.firstInputTokens)),
        e2eMs:median(data.map(r=>r.e2eMs)),tokens:median(data.map(r=>r.tokens?.total)),
        formRejected:data.reduce((n,r)=>n+r.whole.form.rejected,0)};
    }
    const validCD = ['C','D'].every(g=>groups[g]?.clean && groups[g].runs>=3) &&
      groups.C.runs===groups.D.runs &&
      same(sample,r=>[r.task,r.fixture,r.model,r.preset,r.timeoutMs,r.systemPrompt,r.comparisonSettings]) &&
      new Set(sample.map(r=>r.sessionId)).size === sample.length && sample.every(r=>r.sessionId) &&
      sample.every((r,i)=>r.repeat===Math.floor(i/2)+1 && r.group==='CDDC'[i%4]);
    const adopted = sample.filter(r=>r.group==='D').every(r=>r.phase.chromeDecisions<=2 &&
      r.phase.batch.calls===1 && r.phase.batch.verified===2 && r.phase.batch.dispatched===2 && !r.phase.batch.interrupted);
    output.push({scenario,groups, ...(scenario==='channels' && {
      twoRoundGate:validCD ? adopted && groups.D.phaseDecisions<=groups.C.phaseDecisions-1 : null,
    })});
  }
  return {experimentOnly:true, ...row(index,['version','batchId','env','provenance','driver']), comparisons:output};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {values:v} = parseArgs({options:{history:{type:'string'},index:{type:'string'},
    runs:{type:'string',default:runsDir},purposes:{type:'string'}}});
  if (!!v.history===!!v.index) throw Error('Select --history REPORT or --index INDEX [--runs DIR]');
  if (v.history) console.log(JSON.stringify(historical(readJson(v.history),v.runs),null,2));
  else {
    const index = verifyIndex(readJson(v.index),v.runs,v.purposes?readJson(v.purposes):{});
    console.log(JSON.stringify({...compare(index),results:index.results},null,2));
  }
}
