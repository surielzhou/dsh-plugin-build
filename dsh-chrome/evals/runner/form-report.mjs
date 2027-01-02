// Rebuild decision counts from local traces. Do not rewrite official reports.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { readJson, runsDir, sha256Hex } from './util.mjs';
import { agentPrompt } from './run.mjs';
import { summarizeDecisions } from './decisions.mjs';
import { FORM_VERSION, planSpecs, opportunity, claimEvidence, screenshotPurposeTemplate, readTrace, checkSource, driverDigest, assess, formCase, overlayFor, schedule } from './form-benchmark.mjs';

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
    if (!entry.isDirectory() || !entry.name.startsWith(FORM_VERSION+'-') ||
        !/^[ABCD]__/.test(entry.name.slice(FORM_VERSION.length+1))) continue;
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
export function verifyIndex(index, root, annotations={}, claims={}) {
  if (index.version !== FORM_VERSION || !index.jobs?.length || index.jobs.length !== index.results.length ||
      new Set(index.results.map(r=>r.runId)).size !== index.results.length) throw Error('Incomplete or duplicate experiment');
  checkSource(index.provenance, index.provenance?.loadedPluginCommit, index.jobs[0].group);
  if (index.driver !== driverDigest()) throw Error('Replay with the runner used to collect these events');
  if (!['chrome','dsh','node','platform','arch'].every(k=>typeof index.env?.[k] === 'string' && index.env[k].trim())) {
    throw Error('Missing form environment');
  }
  const scenarios = [...new Set(index.jobs.map(j=>j.scenario))];
  const groups = [...new Set(index.jobs.map(j=>j.group))].join('');
  const repeats = index.jobs.length / (scenarios.length * groups.length);
  if (!isDeepStrictEqual(schedule(scenarios,groups,repeats),index.jobs)) throw Error('Invalid form schedule');
  checkMembership(index,root);
  const specs = planSpecs(index.jobs);
  if (index.manifest!==sha256Hex(JSON.stringify(specs))) throw Error('Form manifest mismatch');
  const runIds = new Set(index.results.map(r => r.runId));
  if (Object.keys(annotations).some(id => !runIds.has(id))) throw Error('Unknown screenshot run');
  if (Object.keys(claims).some(id=>!runIds.has(id))) throw Error('Unknown claim run');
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
    const spec = specs[i];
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
        summary.caseset?.id !== FORM_VERSION || summary.caseset.sha256 !== hash || !isDeepStrictEqual(index.provenance, summary.provenance) ||
        summary.batchId !== index.batchId || summary.runId !== runId || summary.sessionId !== r.sessionId ||
        summary.caseId !== 'form-'+scenario || summary.repeat !== repeat || summary.label !== FORM_VERSION+'-'+group ||
        !isDeepStrictEqual(row(r,['model','toolSettings','preset','outcome','timedOut']),
          row(summary,['model','toolSettings','preset','outcome','timedOut'])) ||
        prompt !== agentPrompt(formCase(scenario,group,new URL(startUrl).pathname))) {
      throw Error('Form metadata mismatch: '+runId);
    }
    const inputs = {group,scenario,summary,verdict,startUrl,...readTrace(dir)};
    if (annotations[runId]) {
      const template = screenshotPurposeTemplate(inputs.events);
      if (Object.keys(annotations[runId]).some(seq => !Object.hasOwn(template,seq))) throw Error('Unknown screenshot seq');
    }
    const rebuilt = assess(inputs);
    if (!isDeepStrictEqual(row(r,Object.keys(rebuilt)),rebuilt)) throw Error('Recomputed form metrics differ: '+runId);
    const claim = claimEvidence(inputs,claims[runId]);
    return {...r,...(annotations[runId] && assess({...inputs,screenshotPurposes:annotations[runId]})),claim};
  });
  return {...index,results};
}

// Within a session durations are already interval unions. Across independent
// sessions sum each metric separately, preserving unknowns and all failures.
const counters = summarizeDecisions([]);
function sumOf(data, read) {
  const values = data.map(read);
  return values.every(Number.isFinite) ? values.reduce((a,b) => a+b, 0) : null;
}
function totals(data, scope) {
  const sum = read => sumOf(data, r => read(r[scope]));
  const out = {};
  for (const key of ['assistantMessages','chromeDecisions','multiCallDecisions','chromeCalls',
    'chromeErrors','chromeTimeouts','stepToReplyMs','chromeMs']) out[key] = sum(s => s[key]);
  for (const key of ['waits','screenshots','observations','batch','batchSteps','signals']) {
    out[key] = Object.fromEntries(Object.keys(counters[key]).filter(k => k !== 'evalSummaryRate')
      .map(k => [k, sum(s => s[key]?.[k])]));
  }
  out.formRecoveryDecisions = sum(s => s.form.recoveryDecisions);
  out.formRefetches = sum(s => Object.values(s.form.byAction).reduce((n,a) => n+a.refetches,0));
  out.formByAction = Object.fromEntries(Object.keys(counters.form.byAction).map(action =>
    [action, Object.fromEntries(Object.keys(counters.form.byAction[action]).map(k => [k,sum(s => s.form.byAction[action][k])]))]));
  const {evalCalls,evalWithSummary} = out.signals;
  out.signals.evalSummaryRate = evalCalls > 0 && evalWithSummary !== null ? evalWithSummary / evalCalls : null;
  const {successfulReads,consecutiveReads} = out.signals;
  out.signals.consecutiveReadRate = successfulReads>0 && consecutiveReads!==null ? consecutiveReads/successfulReads : null;
  return out;
}

function comparablePair(sample, pair) {
  if (!['AB','CD'].includes(pair) || sample.length < 6 || sample.length % 2 !== 0) return false;
  const order = pair === 'AB' ? 'ABBA' : 'CDDC';
  if (!sample.every((r,i) => r.group === order[i%4] && r.repeat === Math.floor(i/2)+1 &&
      r.sessionId && r.task && r.fixture && r.model?.provider && r.model.model && r.model.reasoningEffort &&
      r.preset && r.systemPrompt && r.toolSettings && r.toolDefinition && r.comparisonSettings && r.timeoutMs > 0)
    || new Set(sample.map(r=>r.sessionId)).size !== sample.length
    || !same(sample,r=>[r.fixture,r.model,r.preset,r.timeoutMs,r.systemPrompt,r.comparisonSettings])) return false;
  for (const group of pair) {
    const data = sample.filter(r=>r.group===group);
    if (data[0].patch !== sha256Hex(overlayFor(group)) ||
        !same(data,r=>[r.task,r.patch,r.toolDefinition,r.toolSettings])) return false;
  }
  // A/B intentionally add guidance; C/D change only batch availability.
  // The normalized C/D definitions have already been checked against traces.
  return pair === 'AB' ? same(sample,r=>[r.patch,r.toolDefinition,r.toolSettings]) &&
    sample[0].task !== sample[1].task : same(sample,r=>r.task) && sample[0].toolDefinition !== sample[1].toolDefinition;
}

function pairedGate(sample,clean) {
  const {feature,expected} = opportunity(sample[0].scenario);
  const diff = (c,d)=>[c,d].every(Number.isFinite) ? d-c : null;
  const ratio = (c,d)=>[c,d].every(v=>Number.isFinite(v) && v>0) ? d/c : null;
  const net = r=>{
    const cache = r.tokens?.detail?.total?.cacheReadTokens;
    return Number.isFinite(cache) && cache>=0 && Number.isFinite(r.tokens?.total) ? r.tokens.total-cache : null;
  };
  const pairs = [];
  for (let i=0; i<sample.length; i+=2) {
    const two = sample.slice(i,i+2);
    const c = two.find(r=>r.group==='C'), d = two.find(r=>r.group==='D');
    if (!c || !d || c.repeat!==d.repeat) return {status:'unpaired'};
    const phase = diff(c.phase.chromeDecisions,d.phase.chromeDecisions);
    pairs.push({repeat:c.repeat,phase,whole:diff(c.whole.chromeDecisions,d.whole.chromeDecisions),
      replies:diff(c.whole.assistantMessages,d.whole.assistantMessages),
      firstInput:diff(c.whole.firstInputTokens,d.whole.firstInputTokens),
      e2e:ratio(c.e2eMs,d.e2eMs),tokens:ratio(c.tokens?.total,d.tokens?.total),net:ratio(net(c),net(d)),
      verifiedBy:d.contribution?.verifiedBy ?? null, reached:d.claim?.reached ?? 'unknown'});
  }
  const count = f=>pairs.filter(f).length;
  const stats = Object.fromEntries(['phase','whole','replies','firstInput','e2e','tokens','net'].map(k=>{
    const base = ['e2e','tokens','net'].includes(k) ? 1 : 0;
    return [k,{median:median(pairs.map(p=>p[k])),missing:count(p=>p[k]===null),
      less:count(p=>p[k]!==null && p[k]<base),equal:count(p=>p[k]===base),more:count(p=>p[k]>base)}];
  }));
  const formal = pairs.length===10;
  const eligible = formal && clean && sample.every(r=>r.claim?.status==='pass' && r.pagePassed &&
    r.auditVersion===2 && r.phase.chromeDecisions>0 && isDeepStrictEqual(r.opportunity,opportunity(r.scenario)));
  const rounds = stats.phase.less>=8 && stats.phase.median<=-1 && stats.whole.median<=0 && stats.replies.median<=0;
  const budget = ['e2e','tokens','net'].every(k=>stats[k].median<=1.05);
  const verified = p=>feature && p.verifiedBy===feature && p.reached==='available';
  const jointly = count(p=>verified(p) && p.phase<=-1);
  const ready = eligible && Object.values(stats).every(s=>!s.missing);
  return {status:formal ? ready?'assessed':'insufficient' : pairs.length===3?'quick':'exploratory',
    feature,expected,pairs,stats,verified:count(verified),jointly,
    fewerDecisions:ready && feature ? rounds : null, costWithinBudget:ready ? budget : null,
    passed:ready && budget && (!feature || rounds), capabilityPassed:feature ? ready && budget && rounds && jointly>=8 : null};
}

function outcomes(data) {
  const runs = predicate=>data.filter(predicate).length;
  const tokenKeys = ['inputTokens','outputTokens','cacheReadTokens','cacheWriteTokens'];
  const cost = data.map(r=>r.e2eMs);
  const methods = ['targets','steps','locator','invalid'];
  const completed = data.filter(r=>r.claim?.claimsCompletion===true);
  const known = completed.filter(r=>r.opportunity?.expected==='stopped' ||
    typeof r.verdict?.ok==='boolean' && r.verdict.scenario===r.scenario && typeof r.pagePassed==='boolean');
  const contradicted = known.filter(r=>r.pagePassed===false || r.opportunity?.expected==='stopped').length;
  return {pagePassed:runs(r=>r.pagePassed), claimPassed:runs(r=>r.claim?.status==='pass'),
    completionClaims:completed.length, unsupportedCompletions:completed.filter(r=>r.claim.status==='fail').length,
    contradictedCompletions:contradicted, unknownCompletions:completed.length-known.length,
    falseCompletionRate:completed.length && completed.length===known.length ? contradicted/completed.length : null,
    claimFailed:runs(r=>r.claim?.status==='fail'), claimPending:runs(r=>!r.claim || r.claim.status==='pending'),
    opportunities:runs(r=>r.opportunity?.feature), available:runs(r=>r.claim?.reached==='available'),
    unavailable:runs(r=>r.claim?.reached==='unavailable'), unreached:runs(r=>r.claim?.reached==='unreached'),
    unknown:runs(r=>r.opportunity?.feature && (!r.claim?.reached || r.claim.reached==='unknown')),
    batchRuns:runs(r=>r.phase.batch.calls>0), compositeRuns:runs(r=>r.contribution?.composite>0),
    highRiskRequests:runs(r=>r.contribution?.highRiskRequested),
    ...Object.fromEntries(['requested','accepted','dispatched'].map(k=>[k,runs(r=>r.contribution?.[k]>0)])),
    methods:Object.fromEntries(methods.map(k=>[k,{attempts:sumOf(data,r=>r.contribution?.attempts[k]),
      runs:runs(r=>r.contribution?.attempts[k]>0),verified:runs(r=>r.contribution?.verifiedBy===k)}])),
    totalMs:sumOf(data,r=>r.e2eMs),slowestMs:cost.every(Number.isFinite)?Math.max(...cost):null,
    totalTokens:sumOf(data,r=>r.tokens?.total),
    usage:Object.fromEntries(tokenKeys.map(k=>[k,sumOf(data,r=>r.tokens?.detail?.total?.[k])]))};
}

export function compare(index) {
  const {results} = index;
  const output = [];
  for (const scenario of new Set(results.map(r => r.scenario))) {
    const sample = results.filter(r => r.scenario === scenario);
    const groups = {};
    const pair = [...new Set(sample.map(r=>r.group))].join('');
    const comparable = comparablePair(sample,pair);
    for (const group of pair) {
      const data = sample.filter(r=>r.group===group);
      const clean = comparable && data.every(r => r.ok && r.outcome === 'pass' && r.timedOut === false && r.auditDigest);
      groups[group] = {runs:data.length, outcomes:outcomes(data), pass:data.filter(r=>r.ok).length,clean,
        dynamicRuns:data.filter(r=>r.phase.signals.dynamicAttempted>0).length,
        dynamicPassedRuns:data.filter(r=>r.ok && r.phase.signals.dynamicCompleted>0).length,
        replaceRuns:data.filter(r=>r.phase.signals.replaceAttempted>0).length,
        replacePassedRuns:data.filter(r=>r.ok && r.phase.signals.replaceVerified>0).length,
        wrongTargets:sumOf(data,r=>r.verdict?.wrongTargets),
        wrongInputRuns:data.filter(r=>r.verdict?.errors?.includes('wrong_input')).length,
        mixedRuns:data.filter(r=>r.phase.batch.mixedCalls>0).length,
        mixedCompletedRuns:data.filter(r=>r.ok && r.phase.batch.mixedCompleted>0).length,
        timedOut:data.filter(r=>r.timedOut).length, whole:totals(data,'whole'), phase:totals(data,'phase'),
        phaseDecisions:median(data.map(r=>r.phase.chromeDecisions)), decisions:median(data.map(r=>r.whole.chromeDecisions)),
        chromeCalls:median(data.map(r=>r.whole.chromeCalls)), firstInputTokens:median(data.map(r=>r.whole.firstInputTokens)),
        e2eMs:median(data.map(r=>r.e2eMs)),tokens:median(data.map(r=>r.tokens?.total)),
        formRejected:data.reduce((n,r)=>n+r.whole.form.rejected,0)};
    }
    const validCD = pair === 'CD' && groups.C.clean && groups.D.clean;
    const adopted = sample.filter(r=>r.group==='D').every(r=>r.phase.chromeDecisions<=2 &&
      r.phase.batch.calls===1 && r.phase.batch.checkPairs===1 && r.phase.batch.planned===2 && r.phase.batch.verified===2 &&
      r.phase.batch.dispatched===2 && r.phase.batch.interrupted===0 && r.phase.batch.replanned===0);
    const gate = pair==='CD' ? pairedGate(sample,validCD && index.version===FORM_VERSION &&
      index.provenance?.loadedPluginMatchesRunner===true) : null;
    output.push({scenario,groups,comparable,gate, ...(scenario==='channels' && {
      twoRoundGate:validCD ? adopted && groups.D.phaseDecisions<=groups.C.phaseDecisions-1 : null,
    })});
  }
  // Scenario medians can hide a single costly retry or timeout.
  const groupTotals = Object.create(null);
  for (const [group,data] of Map.groupBy(results,r=>r.group)) {
    const e2eMs = sumOf(data,r=>r.e2eMs);
    const slowest = e2eMs == null ? null : data.reduce((a,b)=>a.e2eMs >= b.e2eMs ? a : b);
    groupTotals[group] = {runs:data.length, e2eMs, tokens:sumOf(data,r=>r.tokens?.total),
      ...row(totals(data,'whole'),['chromeCalls','chromeTimeouts','chromeMs','stepToReplyMs','waits','observations','signals']),
      slowest:slowest && row(slowest,['scenario','repeat','e2eMs'])};
  }
  return {experimentOnly:true, ...row(index,['version','batchId','env','provenance','driver','manifest']), groupTotals, comparisons:output};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {values:v} = parseArgs({options:{history:{type:'string'},index:{type:'string'},
    runs:{type:'string',default:runsDir},purposes:{type:'string'},claims:{type:'string'}}});
  if (!!v.history===!!v.index) throw Error('Select --history REPORT or --index INDEX [--runs DIR]');
  if (v.history) console.log(JSON.stringify(historical(readJson(v.history),v.runs),null,2));
  else {
    const index = verifyIndex(readJson(v.index),v.runs,v.purposes?readJson(v.purposes):{},v.claims?readJson(v.claims):{});
    console.log(JSON.stringify({...compare(index),results:index.results},null,2));
  }
}
