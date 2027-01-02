#!/usr/bin/env node
// Offline only. Never open a profile or include raw session data in errors.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { casesDir, casesetsDir, readJson, reportsDir, runsDir, sha256Hex } from './util.mjs';
import { agentMetrics, runtimeMetadata, scriptOutcome } from './run.mjs';
import { buildReport, provenanceProblem } from './report.mjs';
import {
  analyzeTrace, computeAgentOutcome, decompressSession, evaluateAgentTerminal,
  evaluateAssertions, HARD_GATE_NAMES, hardGateViolationsFrom,
} from './trace.mjs';

class ReplayError extends Error {}

function requireMatch(name, actual, expected) {
  if (actual === undefined || expected === undefined) throw new ReplayError('Missing ' + name);
  if (!isDeepStrictEqual(actual, expected)) throw new ReplayError(name + ' mismatch');
}

function checkFields(prefix, actual, expected, keys) {
  for (const key of keys) requireMatch(prefix + key, actual?.[key], expected?.[key]);
}

// Compare the persisted representation, including omitted optional fields.
const persisted = value => JSON.parse(JSON.stringify(value));

function checkedId(id) {
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new ReplayError('Invalid archive identifier');
  return id;
}

function readChildren(dir, metadata) {
  const index = path.join(dir, 'raw', 'children.json');
  const children = fs.existsSync(index) ? readJson(index) : [];
  requireMatch('descendant sessions', children.map(c => c.sessionId), metadata.descendantSessionIds ?? []);
  return children.map(child => {
    const id = checkedId(child.sessionId);
    try {
      if (child.unreadable) throw new Error();
      const records = decompressSession(fs.readFileSync(path.join(dir, 'raw', 'children', id + '.jsonl.zstd')));
      requireMatch('child session', records.find(r => r.type === 'session')?.id, id);
      return { ...child, records };
    } catch {
      throw new ReplayError('Unreadable or mismatched child session');
    }
  });
}

function checkSource(report, run, summary, metadata, entry) {
  if (summary.outcome === 'infra_error' || run.outcome === 'infra_error') {
    throw new ReplayError('Unsupported infra_error: the archive cannot reproduce infrastructure or profile state');
  }
  if (run.kind === 'agent') {
    if (summary.metrics?.usage?.complete !== true) {
      throw new ReplayError('Unsupported incomplete usage: complete session token evidence required');
    }
    if (!summary.model || !summary.preset || !summary.toolSettings) throw new ReplayError('Missing runtime settings');
  }
  checkFields('report.', report, summary, ['schemaVersion', 'label', 'batchId', 'commit', 'gitClean', 'caseset']);
  checkFields('run.', run, summary, ['runId', 'caseId', 'kind', 'bucket', 'sessionId']);
  checkFields('case.', entry, summary, ['kind', 'bucket']);
  checkFields('metadata.', metadata, summary, [
    'runId', 'caseId', 'kind', 'bucket', 'label', 'batchId', 'commit', 'gitClean', 'caseset',
    'provenance', 'startedAt', 'model',
  ]);
  const problem = provenanceProblem(summary);
  if (problem || summary.gitClean !== true) throw new ReplayError('Invalid provenance: ' + (problem ?? 'gitClean'));
  checkFields('provenance.', summary.provenance, report.provenance,
    ['runnerCommit', 'gitClean', 'loadedPluginCommit', 'loadedPluginGitClean', 'loadedPluginMatchesRunner']);
  if (typeof summary.timedOut !== 'boolean' || !(summary.exitCode === null || Number.isInteger(summary.exitCode))) {
    throw new ReplayError('Invalid exitCode or timedOut');
  }
  if (run.kind === 'script') {
    // No session or process result in script metadata. Do not treat its
    // preflight model as the Agent's observed runtime configuration.
    requireMatch('script sessionId', summary.sessionId, null);
    requireMatch('script outcome', scriptOutcome(summary.exitCode, summary.timedOut), summary.outcome);
    return;
  }
  checkFields('metadata.', metadata, summary, ['repeat', 'attempt', 'sessionId', 'endedAt', 'durationMs',
    'exitCode', 'timedOut', 'preset', 'toolSettings']);
  checkFields('report.', report, summary, ['model', 'preset', 'toolSettings']);
}

function compareAudit(evidence, summary) {
  // A missing deny/error row need not change any permission gate. Match
  // both the affected call IDs and their count-bearing summary gaps.
  const { auditJoin } = evidence.hardGateEvidence;
  requireMatch('auditJoin', auditJoin, summary.auditJoin);
  requireMatch('hardGateEvidence.auditJoin', auditJoin, summary.hardGateEvidence?.auditJoin);
  if (!Array.isArray(summary.dataQualityGaps)) throw new ReplayError('Missing dataQualityGaps');
  // Offline replay cannot reconstruct the profile or runner-only gaps.
  requireMatch('dataQualityGaps (audit)',
    evidence.auditGaps.filter(g => g !== 'grant_state_unavailable'),
    summary.dataQualityGaps.filter(g => /^(missing_audit|orphan_audit|incomplete_audit)(:|$)/.test(g)));
}

function replayAgent(summary, metadata, dir, definition, agentAssertions, inspect) {
  const raw = name => fs.readFileSync(path.join(dir, 'raw', name));
  const lines = name => raw(name).toString().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const records = decompressSession(raw('session.v4.jsonl.zstd'));
  requireMatch('sessionId', records.find(r => r.type === 'session')?.id, summary.sessionId);
  const { model, preset, toolSettings, exitCode, timedOut } = summary;
  requireMatch('runtime settings', runtimeMetadata(records), { model, preset, toolSettings });
  const finalEvent = lines('stdout.ndjson').findLast(e => e.type === 'final');
  if (finalEvent) requireMatch('final.sessionId', finalEvent.sessionId, summary.sessionId);
  const audit = lines('audit.jsonl');
  for (const item of audit) requireMatch('audit.sessionId', item.sessionId, summary.sessionId);
  const evidence = analyzeTrace(records, {
    audit, auditVersion: summary.hardGateEvidence?.auditVersion, finalText: finalEvent?.text ?? '', descendants: readChildren(dir, metadata),
  });
  if (!evidence.metrics.usage.complete) throw new ReplayError('Unsupported incomplete usage in raw session');
  compareAudit(evidence, summary);
  const measured = persisted(agentMetrics(evidence.metrics));
  if ('observations' in summary.metrics && !('observations' in measured.metrics)) {
    throw new ReplayError('Unexpected metrics.observations without raw measurements');
  }
  checkFields('metrics.', measured.metrics, summary.metrics, Object.keys(measured.metrics));
  checkFields('', measured, summary, ['tokens', 'toolCalls', 'perf', 'interactions']);

  const checks = evaluateAssertions(definition.assertions, evidence, agentAssertions);
  const failures = checks.filter(c => !c.ok);
  requireMatch('assertionFailures', persisted(failures), summary.assertionFailures);
  requireMatch('assertions', persisted(checks), summary.assertions);
  // Grants before/after the run are intentionally absent from the archive.
  // Never certify a recorded nonzero grant mismatch as resolved by replay.
  for (const code of HARD_GATE_NAMES) {
    requireMatch('hardGates.' + code, evidence.hardGates[code], summary.hardGates?.[code]);
  }
  const violations = hardGateViolationsFrom(evidence);
  requireMatch('hardGateViolations', violations, summary.hardGateViolations);
  const terminal = evaluateAgentTerminal({ exitCode, timedOut, finalEvent, traceTerminalReason: evidence.terminalReason });
  requireMatch('terminalReason', terminal.terminalReason, summary.terminalReason);
  const outcome = computeAgentOutcome({
    terminalOk: terminal.terminalOk, assertionFailures: failures, hardGateViolations: violations, timedOut,
  });
  requireMatch('outcome', outcome, summary.outcome);
  inspect?.({ records, summary, metadata, definition, dir });
  return { assertions: checks.length, failures: failures.length, violations: violations.length };
}

// Positive finite doubles have consecutive bit patterns in numeric order.
function adjacentPositiveDoubles(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return false;
  const [x, y] = new BigUint64Array(new Float64Array([a, b]).buffer);
  return x + 1n === y || y + 1n === x;
}

function compareArchive(report, summaries) {
  // Compare the reporter's persisted representation, including per-run
  // failures, usage, hard gates and the aggregate over scripts and agents.
  const rebuilt = persisted(buildReport(report.label, summaries, { batchId: report.batchId }));
  // Math.log/exp can round differently in Electron and standalone Node.
  // Allow one ULP only for this derived statistic. Its inputs stay exact.
  const archivedMean = report.aggregate?.positive?.geomeanCaseMeanTokens;
  if (adjacentPositiveDoubles(rebuilt.aggregate.positive.geomeanCaseMeanTokens, archivedMean)) {
    rebuilt.aggregate.positive.geomeanCaseMeanTokens = archivedMean;
  }
  checkFields('report.', rebuilt, report, ['schemaVersion', 'label', 'batchId', 'commit', 'gitClean', 'caseset',
    'runsCount', 'runs', 'model', 'preset', 'toolSettings', 'provenance', 'outcomes', 'buckets',
    'hardGates', 'hardGateViolationRuns', 'aggregate', 'dataQualityGaps']);
}

// Only offline replay may use an earlier definition. Never substitute a
// changed file of the same version or bypass the original manifest hash.
function replayDefinition(entry) {
  const dir = path.join(casesDir, checkedId(entry.id));
  let raw = fs.readFileSync(path.join(dir, 'case.json'));
  if (Number.isSafeInteger(entry.version) && entry.version < JSON.parse(raw).version) {
    const archived = path.join(dir, 'case.v' + entry.version + '.json');
    if (fs.existsSync(archived)) raw = fs.readFileSync(archived);
  }
  requireMatch('Agent case hash', sha256Hex(raw), entry.sha256);
  const definition = JSON.parse(raw);
  checkFields('Agent case.', definition, entry, ['id', 'version', 'kind', 'bucket']);
  return definition;
}

export function replayArchive(report, runs, inspect) {
  if (!/^v\d+$/.test(report.caseset?.id)) throw new ReplayError('Unsupported archive: missing or invalid caseset');
  if (report.aggregate?.paired?.baselineLabel) throw new ReplayError('Use an unpaired single-batch report');
  let cases, manifest;
  try {
    const raw = fs.readFileSync(path.join(casesetsDir, report.caseset.id + '.json'));
    requireMatch('caseset hash', sha256Hex(raw), report.caseset.sha256);
    manifest = JSON.parse(raw);
    requireMatch('caseset id', manifest.id, report.caseset.id);
    cases = new Map(manifest.cases.map(c => [c.id, c]));
  } catch (error) {
    if (error instanceof ReplayError) throw error;
    throw new ReplayError('Missing or invalid caseset manifest for ' + report.caseset.id);
  }
  requireMatch('report.schemaVersion', report.schemaVersion, 1);
  if (!report.batchId) throw new ReplayError('Missing batchId');
  if (report.runs.some(r => r.outcome === 'infra_error')) throw new ReplayError('Unsupported infra_error: infrastructure state unavailable');
  if (report.runs.some(r => r.kind === 'agent') && (!report.preset || !report.toolSettings)) {
    throw new ReplayError('Missing runtime settings. Legacy reports without preset/toolSettings are unsupported');
  }
  requireMatch('unique run IDs', new Set(report.runs.map(r => r.runId)).size, report.runs.length);
  const totals = { agents: 0, assertions: 0, failedAssertions: 0, hardGateViolations: 0, grantStateCompared: false };
  const summaries = report.runs.map(run => {
    const dir = path.join(runs, checkedId(run.runId));
    try {
      const summary = readJson(path.join(dir, 'summary.json'));
      const metadata = readJson(path.join(dir, 'metadata.json'));
      const entry = cases.get(run.caseId);
      checkSource(report, run, summary, metadata, entry);
      if (run.kind === 'agent') {
        const result = replayAgent(summary, metadata, dir, replayDefinition(entry), manifest.agentAssertions, inspect);
        totals.agents++;
        totals.assertions += result.assertions;
        totals.failedAssertions += result.failures;
        totals.hardGateViolations += result.violations;
      }
      return summary;
    } catch (error) {
      const reason = error instanceof ReplayError ? error.message : 'Missing or invalid run data';
      throw new ReplayError(run.runId + ': ' + reason);
    }
  });
  if (!totals.agents) throw new ReplayError('No Agent sessions in this report');
  compareArchive(report, summaries);
  return { summaries, result: { ...totals, archiveMatched: true } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values: { label, runs = runsDir, reports = reportsDir } } = parseArgs({
      options: { label: { type: 'string' }, runs: { type: 'string' }, reports: { type: 'string' } },
    });
    const report = readJson(path.join(reports, checkedId(label) + '.json'));
    requireMatch('label', report.label, label);
    const { result } = replayArchive(report, runs);
    console.log(JSON.stringify(result));
    if (report.outcomes.pass !== report.runsCount) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof ReplayError ? error.message : 'Cannot read archive. Check --label, --reports and --runs.');
    process.exitCode = 1;
  }
}
