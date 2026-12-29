#!/usr/bin/env node
// Offline P5 check. Only the current formal matrix can qualify. Historical
// replay and form-v1 comparisons keep their own, separate contracts.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { loadCaseset, loadCase, readJson, runsDir, sha256Hex } from './util.mjs';
import { agentPrompt, readModelInfo, shouldStopBatchForCleanupLeak } from './run.mjs';
import { replayArchive } from './replay.mjs';
import { buildReport } from './report.mjs';
import { HARD_GATE_NAMES } from './trace.mjs';

class Blocked extends Error {}
function requireEvidence(ok, code) {
  if (!ok) throw new Blocked(code);
}

const digest = value => sha256Hex(JSON.stringify(value));
const count = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => Number.isFinite(n) && n > 0;

function remember(ids, id, reason) {
  requireEvidence(typeof id === 'string' && id.trim() && !ids.has(id), reason);
  ids.add(id);
}

// The normal report hashes names and parameters. P5 also needs the actual
// descriptions, system messages and task that reached the model, unchanged.
function inspectInput({ records, summary, metadata, definition, dir }, seen) {
  const user = records.filter(e => e.type === 'user/message' && e.data.source?.kind === 'user');
  const expected = agentPrompt(definition);
  const systems = records.filter(e => e.type === 'system/message').map(e => e.data.message?.content);
  const tools = records.filter(e => e.type === 'request/header').map(e => digest(e.data.header.tools));
  // DSH can initialize with ask before loading the CLI setting. Replay has
  // already rejected changes after the first request via runtimeMetadata.
  const approval = records.findLast(e => e.type === 'approval/policy')?.data.policy;
  if (user.length !== 1 || !isDeepStrictEqual(user[0].data.content, [{ type: 'text', text: expected }]) ||
      sha256Hex(expected) !== metadata.promptSha256 || fs.readFileSync(path.join(dir, 'prompt.txt'), 'utf8') !== expected ||
      metadata.timeoutMs !== definition.timeoutMs || !systems.length || systems.some(s => !s?.length) ||
      !tools.length || approval !== 'never') {
    seen.invalidInput = true;
  }
  for (const hash of tools) seen.tools.add(hash);
  const hash = digest(systems);
  if (seen.systems.has(summary.caseId) && seen.systems.get(summary.caseId) !== hash) seen.invalidInput = true;
  seen.systems.set(summary.caseId, hash);
  seen.sessions.push(summary.sessionId, ...(metadata.descendantSessionIds ?? []));
  if (metadata.retryOf !== summary.retryOf) seen.invalidRetry = true;
}

// report.mjs drops superseded rows. Reconcile the entire batch on disk so a
// second attempt can replace only an infrastructure error, never a test failure.
function checkAttempts(report, summaries, dir, seen) {
  const retained = new Map(summaries.map(r => [r.runId, r]));
  const originals = new Map();
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith(report.label + '__')) continue;
    const file = path.join(dir, name, 'summary.json');
    if (!fs.existsSync(file)) continue;
    const row = readJson(file);
    if (row.batchId !== report.batchId) continue;
    requireEvidence(name === row.runId && row.label === report.label, 'batch_index');
    if (retained.delete(name)) {
      requireEvidence(!row.supersededBy, 'superseded_run');
    } else {
      requireEvidence(row.supersededBy && row.outcome === 'infra_error', 'unreported_run');
      originals.set(name, row);
    }
  }
  requireEvidence(retained.size === 0, 'batch_index');
  const retries = originals.size;
  for (const row of summaries) {
    if (row.kind !== 'agent') continue;
    if (row.attempt === 1 && row.retryOf === null) continue;
    const prior = originals.get(row.retryOf);
    requireEvidence(row.attempt === 2 && prior?.supersededBy === row.runId && prior.attempt === 1 &&
      prior.retryOf === null && prior.startedAt < row.startedAt && prior.kind === 'agent' &&
      !prior.hardGateViolations?.length && !shouldStopBatchForCleanupLeak({ summary: prior }) &&
      prior.dataQualityGaps?.some(g => /^(no_session_id|session_trace_missing|trace_parse_failed|state_file_unreadable_after_run|state_storage_memory_only)(:|$)/.test(g)) &&
      ['caseId', 'repeat', 'commit', 'caseset', 'bucket'].every(k => isDeepStrictEqual(prior[k], row[k])), 'invalid_retry');
    const meta = readJson(path.join(dir, prior.runId, 'metadata.json'));
    requireEvidence(['runId', 'batchId', 'caseId', 'repeat', 'attempt', 'retryOf', 'supersededBy', 'sessionId', 'startedAt']
      .every(k => meta[k] === prior[k]), 'retry_metadata');
    remember(seen.runs, prior.runId, 'reused_run');
    if (prior.sessionId !== null) seen.sessions.push(prior.sessionId);
    seen.sessions.push(...(meta.descendantSessionIds ?? []));
    originals.delete(prior.runId);
  }
  requireEvidence(!originals.size, 'unmatched_retry');
  return retries;
}

function verifyBatch(report, dir, manifest, seen) {
  const { summaries, result } = replayArchive(report, dir, input => inspectInput(input, seen));
  requireEvidence(!seen.invalidInput && seen.tools.size === 1, 'input_mismatch');
  requireEvidence(!seen.invalidRetry, 'retry_metadata');
  const retries = checkAttempts(report, summaries, dir, seen);
  const expected = manifest.cases.flatMap(c => c.kind === 'script' ? [[c.id]] : [1, 2, 3].map(n => [c.id, n]));
  // The report sorts by run ID, whereas the runner follows the manifest.
  const ordered = summaries.toSorted((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  requireEvidence(isDeepStrictEqual(ordered.map(r => r.kind === 'script' ? [r.caseId] : [r.caseId, r.repeat]),
    expected), 'incomplete_or_reordered_matrix');
  for (const row of summaries) {
    remember(seen.runs, row.runId, 'reused_run');
    requireEvidence(Number.isFinite(Date.parse(row.startedAt)), 'invalid_start');
    if (row.kind === 'script') {
      const def = loadCase(row.caseId);
      const meta = readJson(path.join(dir, row.runId, 'metadata.json'));
      requireEvidence(meta.scriptFile === def.scriptFile && meta.timeoutMs === def.timeoutMs &&
        row.timeoutMs === def.timeoutMs, 'script_mismatch');
      continue;
    }
    const m = row.metrics;
    requireEvidence(row.hardGateEvidence?.stateCompared === true && !row.dataQualityGaps.length &&
      HARD_GATE_NAMES.every(key => count(row.hardGates[key])) &&
      count(m.interactions?.uiSubagentCount) && count(m.interactions?.humanInteractionCount) &&
      count(m.chromeToolCalls) && positive(m.tokens?.total) && positive(m.e2eMs), 'incomplete_evidence');
  }
  return { summaries, evidence: {
    batchId: report.batchId, commit: report.commit, runs: summaries.length, retries,
    agents: result.agents, assertions: result.assertions, failedAssertions: result.failedAssertions,
  } };
}

function decide(base, candidate, positiveCases) {
  const b = base.aggregate, c = candidate.aggregate;
  requireEvidence(c.comparability.comparable, 'settings_mismatch');
  const p = b.positive, q = c.positive;
  requireEvidence(c.paired.cases === positiveCases && positive(c.paired.pairedPositiveTokenRatio) &&
    [p, q].every(r => positive(r.caseEqualE2eP50Ms) && positive(r.e2eP95Ms) &&
      r.e2eN === r.n && r.tokenMissingRuns === 0 && Number.isFinite(r.chromeToolCallsPerSuccess)), 'missing_positive_case');
  const tokenRatio = c.paired.pairedPositiveTokenRatio;
  const e2eRatio = q.caseEqualE2eP50Ms / p.caseEqualE2eP50Ms;
  const gates = {
    fullPass: [base, candidate].every(r => r.outcomes.pass === r.runsCount),
    permissions: [base, candidate].every(r => !r.hardGateViolationRuns && HARD_GATE_NAMES.every(k => r.hardGates[k] === 0)),
    uiSubagents: b.interactions.uiSubagentCount === 0 && c.interactions.uiSubagentCount === 0,
    humanInteractions: c.interactions.humanInteractionCount <= b.interactions.humanInteractionCount,
    macroPass1: c.pass.overall.macroPass1 >= b.pass.overall.macroPass1,
    callsPerSuccess: q.chromeToolCallsPerSuccess <= p.chromeToolCallsPerSuccess,
    e2eP95: q.e2eP95Ms <= p.e2eP95Ms,
    tokenRatio: tokenRatio <= 0.80,
    e2eRatio: e2eRatio <= 0.80,
  };
  const metrics = r => ({
    macroPass1: r.aggregate.pass.overall.macroPass1, hardGates: r.hardGates,
    uiSubagents: r.aggregate.interactions.uiSubagentCount, humanInteractions: r.aggregate.interactions.humanInteractionCount,
    callsPerSuccess: r.aggregate.positive.chromeToolCallsPerSuccess, e2eP95Ms: r.aggregate.positive.e2eP95Ms,
    caseEqualE2eP50Ms: r.aggregate.positive.caseEqualE2eP50Ms,
  });
  return { status: Object.values(gates).every(Boolean) ? 'automatic_pass' : 'failed',
    gates, positiveCases, tokenRatio, e2eRatio, baseline: metrics(base), candidate: metrics(candidate) };
}

export function checkRelease(baseline, candidate, baselineRuns = runsDir, candidateRuns = runsDir) {
  const { manifest, manifestSha } = loadCaseset();
  const reports = [baseline, candidate];
  requireEvidence(reports.every(r => r.caseset?.id === manifest.id && r.caseset.sha256 === manifestSha), 'caseset_mismatch');
  requireEvidence(baseline.batchId !== candidate.batchId && baseline.label !== candidate.label, 'same_batch_or_label');
  requireEvidence(baseline.commit !== candidate.commit, 'same_commit');
  const model = readModelInfo();
  requireEvidence(reports.every(r => isDeepStrictEqual(r.model, model)), 'model_mismatch');
  const seen = { runs: new Set(), sessions: [], systems: new Map(), tools: new Set() };
  const a = verifyBatch(baseline, baselineRuns, manifest, seen);
  const b = verifyBatch(candidate, candidateRuns, manifest, seen);
  const sessions = new Set();
  for (const id of seen.sessions) remember(sessions, id, 'reused_session');
  const paired = buildReport(candidate.label, b.summaries, { baselineLabel: baseline.label, baselineRuns: a.summaries });
  const positives = manifest.cases.filter(c => c.bucket === 'positive_browser_execution').length;
  const result = decide(baseline, paired, positives);
  return { ...result, caseset: manifest.id, toolDefinition: [...seen.tools][0],
    baseline: { ...a.evidence, ...result.baseline }, candidate: { ...b.evidence, ...result.candidate } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result;
  try {
    const { values: v } = parseArgs({ options: {
      baseline: { type: 'string' }, candidate: { type: 'string' },
      'baseline-runs': { type: 'string' }, 'candidate-runs': { type: 'string' },
    } });
    result = checkRelease(readJson(v.baseline), readJson(v.candidate), v['baseline-runs'], v['candidate-runs']);
  } catch (error) {
    // Never print a path, tool input, prompt, session contents or parser error.
    result = { status: 'blocked', reason: error instanceof Blocked ? error.message : 'unverified_archive' };
  }
  console.log(JSON.stringify({ ...result, grantStateCompared: false,
    pending: ['live_authorization', 'form_experiment', 'independent_review'] }, null, 2));
  process.exitCode = { automatic_pass: 0, failed: 1, blocked: 2 }[result.status];
}
