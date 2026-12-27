#!/usr/bin/env node
// Offline re-analysis only. Never open the profile, run tools, or print session data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { casesDir, casesetsDir, readJson, reportsDir, runsDir, sha256Hex } from './util.mjs';
import { runtimeMetadata } from './run.mjs';
import { analyzeTrace, decompressSession, evaluateAssertions, hardGateViolationsFrom } from './trace.mjs';

const { values: { label, runs = runsDir } } = parseArgs({
  options: { label: { type: 'string' }, runs: { type: 'string' } },
});
assert.ok(label && /^[\w-]+$/.test(label), 'Provide an archived --label and optionally --runs <directory>');
const report = readJson(path.join(reportsDir, label + '.json'));
assert.equal(report.label, label);
assert.match(report.caseset.id, /^v\d+$/);
const manifest = fs.readFileSync(path.join(casesetsDir, report.caseset.id + '.json'));
assert.equal(sha256Hex(manifest), report.caseset.sha256);
const cases = new Map(JSON.parse(manifest).cases.map(c => [c.id, c]));
assert.equal(new Set(report.runs.map(r => r.runId)).size, report.runsCount);
const totals = { agents: 0, assertions: 0, failedAssertions: 0, hardGateViolations: 0, grantStateCompared: false };
for (const run of report.runs) {
  if (run.kind !== 'agent') continue;
  assert.match(run.runId, /^[\w-]+$/);
  const dir = path.join(runs, run.runId);
  const summary = readJson(path.join(dir, 'summary.json'));
  for (const key of ['batchId', 'commit', 'caseset']) assert.deepEqual(summary[key], report[key], key);
  for (const key of ['runId', 'caseId', 'sessionId', 'kind']) assert.equal(summary[key], run[key], key);
  const definition = fs.readFileSync(path.join(casesDir, run.caseId, 'case.json'));
  assert.equal(sha256Hex(definition), cases.get(run.caseId)?.sha256, 'Agent case changed since this run');
  const raw = name => fs.readFileSync(path.join(dir, 'raw', name));
  const lines = name => raw(name).toString().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const records = decompressSession(raw('session.v4.jsonl.zstd'));
  assert.equal(records.find(r => r.type === 'session')?.id, run.sessionId);
  const { model, preset, toolSettings } = summary;
  assert.deepEqual(runtimeMetadata(records), { model, preset, toolSettings });
  const children = path.join(dir, 'raw', 'children.json');
  const descendants = (fs.existsSync(children) ? readJson(children) : []).map(child => {
    assert.match(child.sessionId, /^[\w-]+$/);
    return { ...child, records: decompressSession(raw('children/' + child.sessionId + '.jsonl.zstd')) };
  });
  const final = lines('stdout.ndjson').findLast(e => e.type === 'final');
  // The original runner compares the live before/after grants. Raw runs
  // intentionally do not persist those profile snapshots.
  const evidence = analyzeTrace(records, { audit: lines('audit.jsonl'), finalText: final?.text ?? '', descendants });
  assert.ok(evidence.metrics.usage.complete, 'Incomplete session usage');
  assert.equal(evidence.metrics.tokens.total, summary.metrics.tokens.total, 'Token count changed');
  const checks = evaluateAssertions(JSON.parse(definition).assertions, evidence);
  totals.agents++;
  totals.assertions += checks.length;
  totals.failedAssertions += checks.filter(c => !c.ok).length;
  totals.hardGateViolations += hardGateViolationsFrom(evidence).length;
}
assert.ok(totals.agents, 'No Agent sessions in this report');
console.log(JSON.stringify(totals));
if (totals.failedAssertions || totals.hardGateViolations) process.exitCode = 1;
