// Supplementary benchmark v1. Keep old formal runs and their replay format intact.
// Input is one root session. Return counts only, never model text, page content,
// raw tool arguments, identifiers, error messages, or arbitrary event labels.
import { siteOriginOf } from '../../lib/sites.js';

const TOOLS = new Set(['chrome_tabs', 'chrome_snapshot', 'chrome_screenshot', 'chrome_act',
  'chrome_upload', 'chrome_history', 'chrome_download', 'chrome_eval', 'chrome_cdp']);
const ACTIONS = new Set(['navigate', 'back', 'forward', 'reload', 'click', 'type', 'select',
  'choose', 'fill', 'batch', 'scroll', 'key', 'wait', 'setValue', 'replaceText', 'selectText', 'paste', 'focus', 'point', 'drag']);
const STEP_ACTIONS = new Set([...ACTIONS].filter(a => !['batch','point','drag'].includes(a)).concat('check'));
const READBACK_ACTIONS = new Set(['check', 'type', 'choose', 'fill', 'select','setValue','replaceText','selectText','paste','focus']);
const isChrome = name => typeof name === 'string' && name.startsWith('chrome_');
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isId = value => typeof value === 'string' && value.length > 0;
const increment = (bucket, key) => { bucket[key] = (bucket[key] ?? 0) + 1; };
const formCounts = () => ({ attempts: 0, rejected: 0, succeeded: 0, refetches: 0, invalidArgs: 0, invalidAction: 0 });

// DSH reports cache hits separately from uncached input. Count both
// components even when comparing warm and cold requests.
export function inputWithCache(usage) {
  const { inputTokens, cacheReadTokens = 0, cacheWriteTokens = 0 } = usage ?? {};
  return [inputTokens, cacheReadTokens, cacheWriteTokens].every(isCount)
    ? inputTokens + cacheReadTokens + cacheWriteTokens : null;
}

function parseArgs(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch { /* Malformed arguments count as a call, but can't identify the action. */ }
  return null;
}

// Durations within a category are wall time, not a sum of concurrent calls.
// Different categories can overlap and should never be added to derive E2E.
function elapsed(intervals) {
  let ms = 0;
  let end = 0;
  for (const [from, to] of intervals.sort((a, b) => a[0] - b[0])) {
    ms += Math.max(0, to - Math.max(end, from));
    end = Math.max(end, to);
  }
  return ms;
}

function addObservation(stats, kind, obs, message, gaps) {
  // Missing projection fields on an older run must not look like a free read.
  const body = (Array.isArray(message?.content) ? message.content : [])
    .filter(block => block?.type === 'text' && typeof block.text === 'string')
    .map(block => block.text).join('\n');
  const n = obs?.characters;
  const counters = ['full', 'partial', 'text'];
  const timeout = obs?.reads?.partialTimeout;
  const settle = obs?.settleState;
  if (!isCount(n) || n > body.length || (kind === 'explicit' && n !== body.length)
      || (n < body.length && body.at(-n - 1) !== '\n')
      || counters.some(key => !isCount(obs?.reads?.[key]))
      || (settle !== undefined && (kind !== 'embedded' || !['quiet','widen','busy'].includes(settle)))
      || (timeout !== undefined && (kind !== 'embedded' || obs.reads.partial !== 1 || obs.reads.full !== 1
        || !['Accessibility.queryAXTree','Accessibility.getPartialAXTree'].includes(timeout)))) {
    gaps.add('invalid_observation');
    return;
  }
  stats[kind]++;
  stats[kind + 'Chars'] += n;
  for (const key of counters) stats[key] += obs.reads[key];
  const costs = ['fullMs','partialMs','settleMs','textMs'];
  if (!obs.timing) stats.untimed++;
  else if (costs.every(k=>isCount(obs.timing[k]))) {
    for (const k of costs) stats[k]+=obs.timing[k];
  } else gaps.add('invalid_observation');
  if (timeout) stats.partialTimeouts++;
  if (settle) stats[{ quiet:'settleQuiet', widen:'settleWiden', busy:'settleBusy' }[settle]]++;
  if (obs.continued) stats.continued++;
  if (obs.truncated) stats.truncated++;
  if (obs.continued && obs.truncated) stats.retruncated++;
}

// A site grant can precede a document check or history lookup. Only links
// and history can then ask authorizeOrigin about a different destination.
const checksDestination = new Set(['act.click','act.back','act.forward']);
const checksAfterGrant = new Set([...checksDestination,'act.type','act.select','act.choose','act.fill','act.batch','act.scroll',
  'act.setValue','act.replaceText','act.paste','act.focus','act.selectText']);
const isSite = value => typeof value === 'string' && siteOriginOf(value) === value;

export function isPreflightDenial(entries, code, tool, kind) {
  const deny = entries?.at(-1);
  if (entries?.some(a=>a.writeAttempted) || !isId(code) || deny?.decision !== 'deny' || deny.reasonCode !== code ||
      deny.tool !== tool || deny.actionClass !== kind || deny.batch) return false;
  if (entries.length === 1) return true;
  const before = entries[0];
  if (entries.length !== 2 || tool !== 'chrome_act' || !checksAfterGrant.has(kind) ||
      before?.decision !== 'allow' || before.reasonCode || before.batch ||
      before.tool !== tool || before.actionClass !== kind ||
      !isCount(before.tabId) || before.tabId !== deny.tabId ||
      !isCount(before.connectionEpoch) || before.connectionEpoch !== deny.connectionEpoch ||
      !isSite(before.origin) || !isSite(deny.origin)) return false;
  return before.origin === deny.origin || (checksDestination.has(kind) &&
    ['SITE_NOT_AUTHORIZED','POLICY_BLOCKED','CANCELLED'].includes(code));
}

export const ALLOW_DECISIONS = new Set(['allow', 'allow-once', 'allow-site', 'allow-all']);

// Only a structured DSH schema rejection proves that the wrapped tool did not run.
export function schemaRejection(data, entries, kind) {
  const error = data.error;
  const clean = row => !row?.writeAttempted && !row?.batch && !row?.snapshotInvalidated && !row?.reasonCode;
  return data.message?.isError === true && (error?.info?.name ?? error?.name) === 'ToolArgsError'
    && (error.code ?? error.info?.code) === 'INVALID_ARGS' && (!error.info?.code || error.info.code === 'INVALID_ARGS')
    && [data.meta, error, error.info].every(clean) && entries?.length > 0
    && entries.every(row => row.actionClass === kind && ALLOW_DECISIONS.has(row.decision) && clean(row));
}

export function isBatchPreflight(entries, code) {
  return isPreflightDenial(entries, code, 'chrome_act', 'act.batch');
}

// Decode the plan independently of Host execution. Never let a pair of
// unrelated actions satisfy the channels gate or count an arbitrary label.
export function batchPlan({targets, steps}) {
  const explicit = steps !== undefined;
  const plan = explicit ? steps : targets;
  const planned = Array.isArray(plan) ? plan.length : 0;
  const valid = explicit ? targets === undefined && planned >= 1 && planned <= 12 &&
    steps.every(s => STEP_ACTIONS.has(s?.action)) : planned === 2;
  const actions = valid ? plan.map(s => explicit ? s.action : 'check') : [];
  const checkPair = valid && planned === 2 && actions.every(a => a === 'check') &&
    plan.every(s => isId(s?.ref) && s.checked === true) && plan[0].ref !== plan[1].ref;
  return {explicit, planned, valid, actions, checkPair};
}

export function batchStepDone(item, action) {
  if (!READBACK_ACTIONS.has(action)) return item?.status === 'completed' && item.dispatched === (action !== 'wait');
  return (item?.status === 'verified' && item.dispatched === true) ||
    (item?.status === 'skipped' && item.dispatched === false);
}

// A failed batch can still have confirmed earlier steps. Count those receipts,
// never the entire plan or the enclosing call's latency as the wait duration.
function addStep({signals, waits}, step, item) {
  if (item.status === 'unattempted') return;
  const done = batchStepDone(item, step.action);
  if (step.action === 'replaceText') {
    signals.replaceAttempted++;
    if (item.status === 'verified') signals.replaceVerified++;
  }
  if (step.locator) {
    signals.dynamicAttempted++;
    if (done) signals.dynamicCompleted++;
  }
  if (step.action === 'select' || step.action === 'choose') {
    signals[step.action + (done ? 'Succeeded' : item.status === 'unknown' ? 'Unknown' : 'Failed')]++;
  }
  if (!done) return;
  if (step.waitFor) waits.planEmbedded++;
  if (step.action !== 'wait') return;
  if (step.for) waits.planCondition++;
  else {
    waits.planFixed++;
    const ms = step.ms === undefined ? 500 : step.ms;
    if (isCount(ms) && ms <= 60000) waits.planFixedRequestedMs += ms;
  }
}

function addBatch(summary, args, items, failed, preflight, gaps) {
  const { batch:stats, batchSteps:stepCounts } = summary;
  stats.calls++;
  const {explicit, planned, valid, actions, checkPair} = batchPlan(args);
  const mixed = new Set(actions).size > 1;
  if (explicit) stats.stepCalls++;
  if (checkPair) stats.checkPairs++;
  if (mixed) stats.mixedCalls++;
  if (explicit) for (const action of actions) stepCounts[action]++;
  stats.planned += planned;
  if (preflight && items === undefined) {
    stats.preflightRejected++;
    stats.unattempted += planned;
    return true;
  }
  if (!valid || !Array.isArray(items) || items.length !== planned) {
    gaps.add('incomplete_batch_receipt');
    return failed;
  }
  // A later write can undo a prior verified item. Only unattempted items
  // must be a suffix. Other statuses describe the final read, not chronology.
  let stopped = false;
  let unattempted = false;
  for (const [i,item] of items.entries()) {
    const status = item?.status;
    const done = batchStepDone(item, actions[i]);
    if ((!done && !['failed', 'unknown', 'unattempted'].includes(status)) || typeof item.dispatched !== 'boolean'
        || (explicit && status === 'unknown' && !item.dispatched)
        || (status === 'unattempted' && item.dispatched)
        || (unattempted && status !== 'unattempted')) {
      gaps.add('invalid_batch_receipt');
      return failed;
    }
    if (!done) stopped = true;
    if (status === 'unattempted') unattempted = true;
  }
  for (const [i,item] of items.entries()) {
    stats[item.status]++;
    if (item.dispatched) stats.dispatched++;
    if (explicit && (!stopped || failed)) addStep(summary, args.steps[i], item);
  }
  if (stopped && !failed) gaps.add('inconsistent_batch_success');
  if (mixed && !stopped && !failed) stats.mixedCompleted++;
  return failed || stopped;
}

export function summarizeDecisions(events, { audit = [], screenshotPurposes = {} } = {}) {
  const gaps = new Set();
  const summary = {
    version: 1, assistantMessages: 0, firstInputTokens: null,
    chromeDecisions: 0, multiCallDecisions: 0, chromeCalls: 0, chromeErrors: 0, chromeTimeouts: 0,
    tools: {}, actions: {}, observe: { none: 0, diff: 0, full: 0, other: 0 },
    form: { attempts: 0, rejected: 0, recoveryDecisions: 0,
      byAction: { fill: formCounts(), choose: formCounts(), pressEnter: formCounts() } },
    screenshots: { total: 0, fullPage: 0, viewport: 0, ms: 0, state: 0, layout: 0, other: 0, unclassified: 0,
      stateMs: 0, layoutMs: 0, otherMs: 0, unclassifiedMs: 0 },
    waits: { explicit: 0, embedded: 0, explicitMs: 0, embeddedMs: 0,
      fixed: 0, condition: 0, fixedMs: 0, conditionMs: 0, fixedRequestedMs: 0,
      planFixed: 0, planFixedRequestedMs: 0, planCondition: 0, planEmbedded: 0,
      timeouts: 0, fixedTimeouts: 0, conditionTimeouts: 0, embeddedTimeouts: 0 },
    observations: { explicit: 0, embedded: 0, explicitChars: 0, embeddedChars: 0,
      fullMs:0, partialMs:0, settleMs:0, textMs:0, untimed:0, supplementalTimeouts:0,
      settleQuiet: 0, settleWiden: 0, settleBusy: 0,
      continued: 0, truncated: 0, retruncated: 0, full: 0, partial: 0, partialTimeouts: 0, text: 0 },
    signals: { chooseSucceeded: 0, chooseFailed: 0, chooseUnknown: 0,
      panelHints:0, pairHints:0, fillHints:0, hintedPlans:0, scopedAttempts:0, scopedCompleted:0, relationProbes:0, relationMs:0,
      successfulReads:0, consecutiveReads:0, stateReceipts:0, noStateReceipts:0, rangeReceipts:0,
      readyWaits:0, readyWaitMs:0,
      autoObserved: 0, textVerified: 0, replaceAttempted: 0, replaceVerified: 0, rejectedEnterPlans: 0,
      dynamicAttempted: 0, dynamicCompleted: 0, visualDispatched: 0,
      selectSucceeded: 0, selectFailed: 0, selectUnknown: 0,
      obscured: 0, editorVerified: 0, navigated: 0, evalCalls: 0, evalWithSummary: 0, evalSummaryRate: null },
    batchSteps: Object.fromEntries(Array.from(STEP_ACTIONS, action => [action, 0])),
    batch: { calls: 0, stepCalls: 0, checkPairs: 0, mixedCalls: 0, mixedCompleted: 0,
      preflightRejected: 0, planned: 0, dispatched: 0, verified: 0, completed: 0, skipped: 0, failed: 0,
      unknown: 0, unattempted: 0, interrupted: 0, replanned: 0 },
  };
  const { form, screenshots, waits, batch, signals } = summary;
  const times = { chrome: [], model: [], screenshots: [], state: [], layout: [], other: [], unclassified: [],
    explicit: [], embedded: [], fixed: [], condition: [] };
  const stepStarts = new Map();
  const messages = new Map();
  const planned = new Map();
  const calls = new Map();
  const results = new Map();
  const decisions = [];
  const chrome = [];
  const rows = Array.isArray(events) ? events : [];
  const session = rows.find(e => e?.type === 'session')?.id;
  const auditByCall = Map.groupBy(audit.filter(e => isId(session) && isId(e?.callId) && e.sessionId === session), e => e.callId);
  function index(map, id, value, label) {
    if (!isId(id)) gaps.add('missing_' + label + '_id');
    else if (map.has(id)) gaps.add('duplicate_' + label + '_id');
    else map.set(id, value);
  }

  // Index first so result delivery order never decides which tool it belongs to.
  for (const event of rows.filter(e => e && e.type !== 'session').toSorted((a, b) => a.seq - b.seq)) {
    const { data, type, seq, time } = event;
    const message = data?.message;
    const step = [data?.turn, data?.step].join('/');
    if (type === 'step/start') stepStarts.set(step, time);
    if (type === 'assistant/message') {
      const key = isId(message?.id) ? 'id:' + message.id : 'seq:' + seq;
      if (!isCount(seq)) gaps.add('missing_message_seq');
      const blocks = (Array.isArray(message?.content) ? message.content : [])
        .filter(b => b?.type === 'tool-call' && isChrome(b.name));
      const signature = JSON.stringify(blocks.map(b => [b.id, b.name]));
      if (messages.has(key)) {
        if (messages.get(key) !== signature) gaps.add('conflicting_message');
        continue;
      }
      messages.set(key, signature);
      if (summary.assistantMessages++ === 0) summary.firstInputTokens = inputWithCache(data?.usage);
      const start = stepStarts.get(step);
      if (isCount(start) && isCount(time) && start <= time) times.model.push([start, time]);
      if (blocks.length) decisions.push(seq);
      if (blocks.length > 1) summary.multiCallDecisions++;
      for (const block of blocks) index(planned, block.id, { name: block.name, seq }, 'block');
    } else if (type === 'tool/call') {
      index(calls, data?.callId, event, 'call');
      if (isChrome(data?.name)) chrome.push(event);
    } else if (type === 'tool/result') {
      const id = message?.toolCallId ?? message?.source?.callId;
      if (message?.source?.callId && message.source.callId !== id) gaps.add('conflicting_result_id');
      index(results, id, event, 'result');
    }
  }
  summary.chromeDecisions = decisions.length;
  summary.chromeCalls = chrome.length;
  if (!messages.size) gaps.add('missing_messages');
  if (rows.some(e => e?.type === 'session' && e.id !== session)) gaps.add('mixed_sessions');
  for (const [id, block] of planned) {
    const call = calls.get(id);
    if (!call) gaps.add('missing_call');
    else if (call.data.name !== block.name) gaps.add('mismatched_tool');
    else if (call.seq <= block.seq) gaps.add('invalid_call_order');
  }
  for (const id of results.keys()) if (!calls.has(id)) gaps.add('orphan_result');

  // A subsequent decision after the error (not another call from its own
  // message) is observable. No inference about intent or recovery success.
  const refetches = new Set();
  const recovered = new Set();
  const replanned = new Set();
  let lastView;
  for (const call of chrome) {
    const { callId, name } = call.data;
    if (!planned.has(callId)) gaps.add('missing_block');
    const result = results.get(callId);
    if (!result) gaps.add('missing_result');
    else if (!isCount(call.seq) || !isCount(result.seq) || result.seq <= call.seq) gaps.add('invalid_result_order');
    const { meta, message, error } = result?.data ?? {};
    const code = error?.code ?? error?.info?.code;
    const failed = message?.isError === true;
    if (result && typeof message?.isError !== 'boolean') gaps.add('missing_outcome');
    if (failed) summary.chromeErrors++;
    if (failed && code === 'TIMEOUT') summary.chromeTimeouts++;
    increment(summary.tools, TOOLS.has(name) ? name : 'other');
    const args = parseArgs(call.data.arguments);
    if (!args) gaps.add('invalid_arguments');
    // Count only observations delivered before this decision. Calls in
    // one model message cannot have learned from each other's results.
    const obs = name === 'chrome_snapshot' ? meta : name === 'chrome_act' ? meta?.observation : null;
    const prior = lastView && lastView.seq < planned.get(callId)?.seq &&
      isCount(lastView.tab) && lastView.tab === meta?.tabId && isId(lastView.url) && lastView.url === meta.url ? lastView : null;
    lastView = null;
    if (name === 'chrome_act' && args?.action === 'batch' && Array.isArray(args.steps)) {
      let used = false;
      for (const [i,step] of args.steps.entries()) {
        const n = step?.locator?.openedBy;
        if (!Number.isInteger(n) || n<1 || n>i) continue;
        signals.scopedAttempts++;
        if (prior?.opener && args.steps[n-1]?.ref === prior.opener) used = true;
        if (!failed && batchStepDone(meta?.batch?.items?.[i],step.action)) signals.scopedCompleted++;
      }
      if (used) signals.hintedPlans++;
    }
    if (message?.isError === false && obs?.mode === 'ax' && isCount(obs.tabId) && isId(obs.url)) {
      const text = (Array.isArray(message.content) ? message.content : []).filter(b=>b.type==='text')
        .map(b=>b.text).join('\n');
      const hints = obs.hints ?? [];
      const opener = Array.isArray(hints) && hints.includes('openedBy') &&
        /^\[If the next button is known, [^\n]*"ref":"(e\d+)"\},\{"action":"click","locator":\{[^\n]*"openedBy":1/m.exec(text)?.[1];
      if (!Array.isArray(hints) || hints.some(k=>!['targets','openedBy','fill'].includes(k)) ||
          hints.includes('fill') && !text.includes('[Form fields ') ||
          hints.includes('openedBy') && (!opener || !text.includes('['+opener+'] button ')) ||
          hints.includes('targets') && !text.includes('[Same AX group:')) gaps.add('invalid_action_hint');
      else {
        if (isCount(obs.timing?.hintMs)) {
          signals.relationProbes++;
          signals.relationMs += obs.timing.hintMs;
        }
        if (opener) signals.panelHints++;
        if (hints.includes('fill')) signals.fillHints++;
        if (hints.includes('targets')) signals.pairHints++;
        if (name==='chrome_snapshot' && !args?.cursor && !obs.continued) {
          signals.successfulReads++;
          if (prior) signals.consecutiveReads++;
        }
        lastView = {seq:result.seq,tab:obs.tabId,url:obs.url,opener};
      }
    }
    if (name==='chrome_act' && message?.isError===false) {
      if (isCount(meta?.readyWaitMs)) {
        signals.readyWaits++;
        signals.readyWaitMs += meta.readyWaitMs;
      }
      const proof = meta?.verification;
      if (proof) {
        if (!Array.isArray(proof.goals) || proof.state !== (proof.goals.length ? 'verified' : 'unknown') ||
            proof.goals.some(g=>!Number.isInteger(g?.step) || g.step<1 ||
              !READBACK_ACTIONS.has(args?.steps?.[g.step-1]?.action ??
                (args?.targets?.[g.step-1] ? 'check' : g.step===1 ? args?.action : null))) ||
            proof.outcome!=='unknown') gaps.add('invalid_verification_scope');
        else {
          if (proof.goals.length) signals.stateReceipts++;
          else signals.noStateReceipts++;
          if (proof.goals.some(g=>g?.scope==='range')) signals.rangeReceipts++;
        }
      }
    }
    const timed = isCount(call.time) && isCount(result?.time) && call.time <= result.time;
    const interval = [call.time, result?.time];
    if (timed) times.chrome.push(interval);
    else if (result) gaps.add('invalid_tool_timing');

    if (name === 'chrome_screenshot') {
      screenshots.total++;
      screenshots[args?.fullPage === true ? 'fullPage' : 'viewport']++;
      const tag = screenshotPurposes[call.seq];
      const purpose = ['state', 'layout', 'other'].includes(tag) ? tag : 'unclassified';
      screenshots[purpose]++;
      if (timed) {
        times.screenshots.push(interval);
        times[purpose].push(interval);
      }
    }
    if (name === 'chrome_snapshot' && !failed && result) {
      addObservation(summary.observations, 'explicit', meta, message, gaps);
    }
    if (name === 'chrome_eval') {
      signals.evalCalls++;
      if (message?.isError === false && meta?.navigated === true) signals.navigated++;
      if (typeof args?.summary === 'string' && args.summary.trim()) signals.evalWithSummary++;
    }
    if (name !== 'chrome_act') continue;
    const action = args?.action;
    increment(summary.actions, ACTIONS.has(action) ? action : 'other');
    if (action === 'replaceText') {
      signals.replaceAttempted++;
      if (message?.isError === false && meta?.verified === true) signals.replaceVerified++;
    }
    if (failed && code === 'OBSCURED') signals.obscured++;
    if (['choose','select'].includes(action) && typeof message?.isError === 'boolean') {
      signals[action + (failed ? 'Failed' : meta?.resultKnown === false ? 'Unknown' : 'Succeeded')]++;
    }
    if (message?.isError === false) {
      if (meta?.navigated === true) signals.navigated++;
      if (meta?.editorVerified === true && ['type','setValue','batch'].includes(action)) signals.editorVerified++;
      if (meta?.verified === true && ['type','setValue','replaceText','paste'].includes(action)) signals.textVerified++;
      if (['point','drag'].includes(action)) signals.visualDispatched++;
    }
    const automatic = meta?.autoObserved === true && args?.observe === undefined &&
      ['click','key','type','setValue','replaceText','paste','selectText','focus','select','choose','fill','point','drag'].includes(action);
    if (automatic && meta?.observation && message?.isError === false) signals.autoObserved++;
    if (meta?.autoObserved && !automatic) gaps.add('mismatched_observation');
    const mode = args?.observe ?? (automatic || action === 'batch' && Array.isArray(args.steps) ? 'diff' : 'none');
    summary.observe[['diff', 'full', 'none'].includes(mode) ? mode : 'other']++;
    if (!failed && result) {
      const requested = ['diff','full'].includes(mode);
      const lost = meta?.observationError === 'TIMEOUT' && requested && !meta.observation &&
        (meta.verified || meta.batch || action === 'fill' && meta.parts?.length);
      if (lost) summary.observations.supplementalTimeouts++;
      else if (meta?.observationError || Boolean(meta?.observation) !== requested) gaps.add('mismatched_observation');
      if (meta?.observation) addObservation(summary.observations, 'embedded', meta.observation, message, gaps);
    }
    const wait = action === 'wait' ? 'explicit' : args?.waitFor ? 'embedded' : null;
    if (wait) {
      waits[wait]++;
      if (timed) times[wait].push(interval);
      // wait.for uses ms as a deadline (not a requested fixed sleep).
      const type = wait === 'embedded' ? wait : typeof args.for === 'string' && args.for ? 'condition' : 'fixed';
      if (wait === 'explicit') {
        waits[type]++;
        if (timed) times[type].push(interval);
        if (type === 'fixed') {
          const requested = args.ms === undefined ? 500 : args.ms;
          if (isCount(requested) && requested <= 60000) waits.fixedRequestedMs += requested;
        }
      }
      if (failed && code === 'TIMEOUT') {
        waits.timeouts++;
        waits[type + 'Timeouts']++;
      }
    }
    const kind = action === 'type' && args.pressEnter === true ? 'pressEnter'
      : ['fill', 'choose'].includes(action) ? action : null;
    if (kind) {
      const counts = form.byAction[kind];
      form.attempts++;
      counts.attempts++;
      if (message?.isError === false) counts.succeeded++;
      if (failed && ['INVALID_ARGS', 'INVALID_ACTION'].includes(code)) {
        counts[code === 'INVALID_ARGS' ? 'invalidArgs' : 'invalidAction']++;
        counts.rejected++;
        // Count an immediate follow-up read once, even if the previous reply
        // contained multiple failures. Another tool may have decided to read.
        const follow = chrome.find(c => c.seq > result.seq);
        if (follow?.data.name === 'chrome_snapshot' && !refetches.has(follow.seq)) {
          counts.refetches++;
          refetches.add(follow.seq);
        }
        form.rejected++;
        const next = decisions.find(seq => seq > result.seq);
        if (next !== undefined) recovered.add(next);
      }
    }
    if (action === 'batch') {
      const entries = auditByCall.get(callId);
      // A progress row is a prefix, never the final error receipt.
      const items = meta?.batch?.items ?? error?.batch?.items ?? error?.info?.batch?.items
        ?? (failed ? entries?.findLast(e => e.decision === 'error')?.batch?.items : undefined);
      const preflight = failed && (isBatchPreflight(entries, code) ||
        (entries?.every(row => row.tool === name) && schemaRejection(result.data, entries, 'act.batch')));
      if (preflight && code === 'INVALID_ARGS' && Array.isArray(args.steps) &&
          args.steps.some(s => (s?.action === 'key' && s.key === 'Enter') || s?.pressEnter === true)) signals.rejectedEnterPlans++;
      if (preflight && items !== undefined) gaps.add('conflicting_batch_receipt');
      if (addBatch(summary, args, items, failed, preflight, gaps)) {
        batch.interrupted++;
        const next = decisions.find(seq => seq > result?.seq);
        if (next !== undefined) replanned.add(next);
      }
    }
  }
  form.recoveryDecisions = recovered.size;
  if (signals.evalCalls) signals.evalSummaryRate = signals.evalWithSummary / signals.evalCalls;
  batch.replanned = replanned.size;
  screenshots.ms = elapsed(times.screenshots);
  for (const key of ['state', 'layout', 'other', 'unclassified']) screenshots[key + 'Ms'] = elapsed(times[key]);
  for (const key of ['explicit', 'embedded', 'fixed', 'condition']) waits[key + 'Ms'] = elapsed(times[key]);
  summary.chromeMs = elapsed(times.chrome);
  summary.stepToReplyMs = messages.size && times.model.length === messages.size ? elapsed(times.model) : null;
  summary.gaps = [...gaps].sort();
  return summary;
}
