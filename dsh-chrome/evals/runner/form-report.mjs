// Rebuild decision counts from local traces. Do not rewrite official reports.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { readJson, runsDir, sha256Hex } from './util.mjs';
import { agentPrompt } from './run.mjs';
import { summarizeDecisions } from './decisions.mjs';
import { createFormOracle } from './form-oracle.mjs';
import { readTrace, checkSource, driverDigest, assess, formCase, experimentSpec, overlayFor, schedule } from './form-benchmark.mjs';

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

// The index is written by the scheduler. Compare it to all run directories
// for the same batch so dropping a failed pair cannot manufacture a pass.
function checkMembership(index, root) {
  const expected = new Set(index.results.map(r => r.runId));
  for (const entry of fs.readdirSync(root, {withFileTypes:true})) {
    if (!entry.isDirectory() || !/^form-v1-[ABCD]__/.test(entry.name)) continue;
    const dir = path.join(root, entry.name);
    const belongs = ['metadata.json','summary.json'].some(name => {
      const file = path.join(dir,name);
      return fs.existsSync(file) && readJson(file).batchId === index.batchId;
    });
    if (belongs && !expected.delete(entry.name)) throw Error('Form batch membership mismatch');
  }
  if (expected.size) throw Error('Incomplete form batch membership');
}

// Recompute all per-run evidence used by the comparison. A missing result is
// a gap, never an invitation to discard a timeout or cherry-pick a retry.
export function verifyIndex(index, root, annotations={}) {
  if (index.version !== 'form-v1' || !index.jobs?.length || index.jobs.length !== index.results.length ||
      new Set(index.results.map(r=>r.runId)).size !== index.results.length) throw Error('Incomplete or duplicate experiment');
  checkSource(index.provenance, index.provenance?.loadedPluginCommit);
  if (index.driver !== driverDigest()) throw Error('Replay with the runner used to collect these events');
  if (!['chrome','dsh','node','platform','arch'].every(k=>typeof index.env?.[k] === 'string' && index.env[k].trim())) {
    throw Error('Missing form environment');
  }
  const scenarios = [...new Set(index.jobs.map(j=>j.scenario))];
  const groups = [...new Set(index.jobs.map(j=>j.group))].join('');
  const repeats = index.jobs.length / (scenarios.length * groups.length);
  if (!isDeepStrictEqual(schedule(scenarios,groups,repeats),index.jobs)) throw Error('Invalid form schedule');
  checkMembership(index,root);
  const addresses = new Set(), sessions = new Set();
  let lastEnd = -Infinity;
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
    const fields = ['sessionId','runId','label','batchId','caseId','caseset','provenance','repeat','timedOut',
      'startedAt','endedAt','durationMs','attempt','retryOf','exitCode','model'];
    if (summary.outcome === 'pass') fields.push('preset','toolSettings');
    const start = Date.parse(metadata.startedAt), end = Date.parse(metadata.endedAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < lastEnd || end < start ||
        !Number.isSafeInteger(metadata.durationMs) || metadata.durationMs < 0 ||
        metadata.attempt !== 1 || metadata.retryOf !== null || metadata.supersededBy || summary.supersededBy ||
        addresses.has(startUrl) || (summary.sessionId && sessions.has(summary.sessionId))) {
      throw Error('Invalid form order or repeated run: '+runId);
    }
    lastEnd = end;
    addresses.add(startUrl);
    sessions.add(summary.sessionId);
    if (!isDeepStrictEqual(row(metadata,fields),row(summary,fields)) || metadata.promptSha256 !== sha256Hex(prompt) ||
        metadata.timeoutMs !== spec.timeoutMs || !startUrl.startsWith('http://127.0.0.1:59321/form-') ||
        !isDeepStrictEqual(row(r,Object.keys(spec)),spec) || !isDeepStrictEqual(index.jobs[i], {scenario,group,repeat}) ||
        summary.caseset?.sha256 !== hash || !isDeepStrictEqual(index.provenance, summary.provenance) ||
        summary.batchId !== index.batchId || summary.runId !== runId || summary.sessionId !== r.sessionId ||
        summary.caseId !== 'form-'+scenario || summary.repeat !== repeat || summary.label !== 'form-v1-'+group ||
        !isDeepStrictEqual(row(r,['model','toolSettings','preset','outcome','timedOut']),
          row(summary,['model','toolSettings','preset','outcome','timedOut'])) ||
        prompt !== agentPrompt(formCase(scenario,group,new URL(startUrl).pathname))) {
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
