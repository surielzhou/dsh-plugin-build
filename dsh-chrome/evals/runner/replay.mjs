#!/usr/bin/env node
// Offline only. Never open a profile or include raw session data in errors.
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { casesDir, casesetsDir, readJson, reportsDir, runsDir, sha256Hex } from './util.mjs';
import { runtimeMetadata } from './run.mjs';
import { buildReport } from './report.mjs';
import {
  analyzeTrace, computeAgentOutcome, decompressSession, evaluateAgentTerminal,
  evaluateAssertions, HARD_GATE_NAMES, hardGateViolationsFrom,
} from './trace.mjs';

class ReplayError extends Error {}

function requireMatch(name, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) throw new ReplayError(name + ' mismatch');
}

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

function replayAgent(summary, dir, definition) {
  const metadata = readJson(path.join(dir, 'metadata.json'));
  for (const key of ['runId', 'sessionId', 'exitCode', 'timedOut', 'model', 'preset', 'toolSettings']) {
    requireMatch('metadata.' + key, metadata[key], summary[key]);
  }
  const raw = name => fs.readFileSync(path.join(dir, 'raw', name));
  const lines = name => raw(name).toString().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const records = decompressSession(raw('session.v4.jsonl.zstd'));
  requireMatch('sessionId', records.find(r => r.type === 'session')?.id, summary.sessionId);
  const { model, preset, toolSettings, exitCode, timedOut } = summary;
  if (!model || !preset || !toolSettings) throw new ReplayError('Missing runtime settings');
  requireMatch('runtime settings', runtimeMetadata(records), { model, preset, toolSettings });
  const finalEvent = lines('stdout.ndjson').findLast(e => e.type === 'final');
  const evidence = analyzeTrace(records, {
    audit: lines('audit.jsonl'), finalText: finalEvent?.text ?? '', descendants: readChildren(dir, metadata),
  });
  if (!evidence.metrics.usage.complete) throw new ReplayError('Incomplete session usage');
  requireMatch('metrics.tokens', evidence.metrics.tokens, summary.metrics?.tokens);
  requireMatch('tokens', evidence.metrics.tokens, summary.tokens);

  const checks = evaluateAssertions(definition.assertions, evidence);
  const failures = checks.filter(c => !c.ok);
  requireMatch('assertionFailures', failures.map(c => c.type), summary.assertionFailures.map(c => c.type));
  requireMatch('assertions', checks.map(c => c.ok), summary.assertions.map(c => c.ok));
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
  return { assertions: checks.length, failures: failures.length, violations: violations.length };
}

function compareArchive(report, summaries) {
  // Compare the reporter's persisted representation, including per-run
  // failures, usage, hard gates and the aggregate over scripts and agents.
  const rebuilt = JSON.parse(JSON.stringify(buildReport(report.label, summaries, { batchId: report.batchId })));
  for (const key of ['runsCount', 'runs', 'model', 'preset', 'toolSettings', 'provenance',
    'outcomes', 'buckets', 'hardGates', 'hardGateViolationRuns', 'aggregate', 'dataQualityGaps']) {
    requireMatch('report.' + key, rebuilt[key], report[key]);
  }
}

function replay(report, runs) {
  if (!/^v\d+$/.test(report.caseset?.id)) throw new ReplayError('Unsupported archive: missing or invalid caseset');
  if (report.aggregate?.paired?.baselineLabel) throw new ReplayError('Use an unpaired single-batch report');
  const manifest = fs.readFileSync(path.join(casesetsDir, report.caseset.id + '.json'));
  requireMatch('caseset hash', sha256Hex(manifest), report.caseset.sha256);
  const cases = new Map(JSON.parse(manifest).cases.map(c => [c.id, c]));
  requireMatch('unique run IDs', new Set(report.runs.map(r => r.runId)).size, report.runs.length);
  const totals = { agents: 0, assertions: 0, failedAssertions: 0, hardGateViolations: 0, grantStateCompared: false };
  const summaries = report.runs.map(run => {
    const dir = path.join(runs, checkedId(run.runId));
    try {
      const summary = readJson(path.join(dir, 'summary.json'));
      for (const key of ['label', 'batchId', 'commit', 'caseset']) requireMatch(key, summary[key], report[key]);
      for (const key of ['runId', 'caseId', 'kind', 'sessionId']) requireMatch(key, summary[key], run[key]);
      const entry = cases.get(run.caseId);
      requireMatch('case kind', entry?.kind, run.kind);
      if (run.kind === 'agent') {
        const definition = fs.readFileSync(path.join(casesDir, checkedId(run.caseId), 'case.json'));
        requireMatch('Agent case hash', sha256Hex(definition), entry.sha256);
        const result = replayAgent(summary, dir, JSON.parse(definition));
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
  return { ...totals, archiveMatched: true };
}

try {
  const { values: { label, runs = runsDir, reports = reportsDir } } = parseArgs({
    options: { label: { type: 'string' }, runs: { type: 'string' }, reports: { type: 'string' } },
  });
  const report = readJson(path.join(reports, checkedId(label) + '.json'));
  requireMatch('label', report.label, label);
  const result = replay(report, runs);
  console.log(JSON.stringify(result));
  if (report.outcomes.pass !== report.runsCount) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof ReplayError ? error.message : 'Cannot read archive. Check --label, --reports and --runs.');
  process.exitCode = 1;
}
