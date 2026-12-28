// Called by l1-eval-trace. Exercise the real CLI without installing a profile
// or depending on a particular user's locally retained batch.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zstdCompressSync } from 'node:zlib';
import { buildReport, writeReportFiles } from '../evals/runner/report.mjs';
import { runtimeMetadata } from '../evals/runner/run.mjs';
import { analyzeTrace, evaluateAssertions } from '../evals/runner/trace.mjs';
import { loadCase, loadCaseset, writeJson } from '../evals/runner/util.mjs';

const cli = fileURLToPath(new URL('../evals/runner/replay.mjs', import.meta.url));
const tmp = fs.mkdtempDisposableSync(path.join(os.tmpdir(), 'dsh-replay-'));
const runId = 'synthetic-run';
const dir = path.join(tmp.path, runId);
const sessionId = 'session-1';
const label = 'fixture';
const config = { provider: 'test', model: 'mock', reasoningEffort: 'max' };
const records = [
  { type: 'session', id: sessionId },
  { type: 'permission/preset', data: { preset: 'workspace-write' } },
  { type: 'sandbox/mode', data: { mode: 'workspace-write' } },
  { type: 'approval/policy', data: { policy: 'never' } },
  { type: 'request/header', data: { header: { config, tools: [{ name: 'chrome_act', parameters: { type: 'object' } }] } } },
  { type: 'assistant/message', data: { message: { id: 'a1' }, usage: {
    inputTokens: 5, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 6,
  } } },
];
const { manifest, manifestSha } = loadCaseset();
const arithmetic = loadCase('negative-arithmetic');
const evidence = analyzeTrace(records, { finalText: '42' });
const original = {
  schemaVersion: 1, repeat: 1, attempt: 1, startedAt: '2026-12-28T00:00:00Z', endedAt: '2026-12-28T00:00:01Z', durationMs: 1000,
  provenance: { runnerCommit: 'fixture-commit', gitClean: true, loadedPluginCommit: 'fixture-commit',
    loadedPluginGitClean: true, loadedPluginMatchesRunner: true },
  runId, sessionId, label, batchId: 'fixture-batch', commit: 'fixture-commit', gitClean: true,
  kind: 'agent', caseId: arithmetic.id, bucket: arithmetic.bucket, caseset: { id: manifest.id, sha256: manifestSha },
  ...runtimeMetadata(records), metrics: evidence.metrics, tokens: evidence.metrics.tokens,
  toolCalls: { chrome: 0, errors: 0, all: 0, allErrors: 0, byName: {} },
  perf: { e2eMs: evidence.metrics.e2eMs, chromeToolLatencySamplesMs: [] },
  interactions: evidence.metrics.interactions,
  hardGates: evidence.hardGates, hardGateViolations: [], exitCode: 0, timedOut: false,
  terminalReason: 'completed', outcome: 'pass', assertionFailures: [],
  assertions: evaluateAssertions(arithmetic.assertions, evidence),
};

function check(mutate, expectedError, withScript = false) {
  const summary = structuredClone(original);
  const script = withScript && {
    schemaVersion: 1, runId: 'script-run', label, kind: 'script', caseId: 'l1-eval-trace', bucket: 'l1_script',
    batchId: summary.batchId, commit: summary.commit, gitClean: true, caseset: summary.caseset,
    provenance: summary.provenance, startedAt: summary.startedAt, model: { model: 'preflight' },
    outcome: 'pass', exitCode: 0, timedOut: false, tokens: 0, sessionId: null,
  };
  const report = buildReport(label, withScript ? [script, summary] : [summary]);
  const metadata = { ...structuredClone(original), descendantSessionIds: [] };
  const final = { type: 'final', sessionId, text: '42', reason: { kind: 'completed' } };
  const children = [];
  const audit = [];
  const scriptMeta = withScript && structuredClone(script);
  if (withScript) {
    delete scriptMeta.exitCode;
    delete scriptMeta.timedOut;
  }
  mutate({ report, summary, metadata, final, children, audit, script, scriptMeta });
  if (withScript) {
    writeJson(path.join(tmp.path, script.runId, 'metadata.json'), scriptMeta);
    writeJson(path.join(tmp.path, script.runId, 'summary.json'), script);
  }
  fs.writeFileSync(path.join(dir, 'raw', 'audit.jsonl'), audit.map(a => JSON.stringify(a)).join('\n'));
  writeJson(path.join(tmp.path, label + '.json'), report);
  writeJson(path.join(dir, 'summary.json'), summary);
  writeJson(path.join(dir, 'metadata.json'), metadata);
  fs.writeFileSync(path.join(dir, 'raw', 'stdout.ndjson'), JSON.stringify(final) + '\n');
  writeJson(path.join(dir, 'raw', 'children.json'), children);
  const result = spawnSync(process.execPath, [cli, '--label', label, '--runs', tmp.path, '--reports', tmp.path],
    { encoding: 'utf8', timeout: 5000 });
  assert.equal(result.status, expectedError ? 1 : 0, result.stderr);
  if (expectedError) {
    assert.match(result.stderr, expectedError);
    assert.equal(result.stdout, '');
  } else {
    const totals = JSON.parse(result.stdout);
    assert.ok(totals.archiveMatched && !totals.grantStateCompared);
    assert.equal(totals.agents, 1);
    assert.equal(totals.assertions, arithmetic.assertions.length);
  }
}

try {
  fs.mkdirSync(path.join(dir, 'raw'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'raw', 'session.v4.jsonl.zstd'),
    zstdCompressSync(Buffer.from(records.map(r => JSON.stringify(r)).join('\n'))));
  check(() => {});
  check(() => {}, null, true);
  check(({ scriptMeta }) => { scriptMeta.commit = 'other'; }, /metadata.commit/, true);
  check(({ script }) => { script.exitCode = 1; }, /script outcome/, true);
  check(({ report }) => { report.caseset.id = 'v999999'; }, /caseset manifest/i);
  check(({ report }) => { report.gitClean = false; }, /gitClean/);
  check(({ report, summary, metadata }) => {
    for (const item of [report, summary, metadata]) delete item.commit;
  }, /commit/);
  for (const field of ['commit', 'batchId', 'gitClean', 'kind', 'caseId', 'label', 'provenance']) {
    check(({ metadata }) => { metadata[field] = 'other'; }, new RegExp('metadata.' + field));
  }
  check(({ summary, metadata }) => {
    summary.provenance.loadedPluginCommit = metadata.provenance.loadedPluginCommit = 'other';
  }, /provenance/);
  check(({ summary, metadata, report }) => {
    summary.bucket = metadata.bucket = 'positive_browser_execution';
    Object.assign(report, buildReport(label, [summary]));
  }, /bucket/);
  check(({ summary, report }) => {
    summary.metrics.chromeToolCalls = summary.toolCalls.chrome = 37;
    Object.assign(report, buildReport(label, [summary]));
  }, /metrics/);
  check(({ final }) => { final.sessionId = 'other'; }, /final.sessionId/);
  check(({ audit }) => { audit.push({ sessionId: 'other', callId: 'call1' }); }, /audit.sessionId/);
  check(({ summary }) => {
    summary.outcome = 'infra_error';
    summary.dataQualityGaps = ['state_storage_memory_only'];
    summary.sessionId = null;
  }, /Unsupported.*infra_error/);
  check(({ summary }) => { summary.metrics.usage.complete = false; }, /Unsupported.*incomplete usage/);
  check(({ summary, metadata }) => { delete summary.preset; delete metadata.preset; }, /Missing runtime settings/);
  check(({ summary }) => { summary.outcome = 'fail'; }, /outcome mismatch/);
  check(({ summary }) => { summary.assertionFailures.push({ type: 'wrong' }); }, /assertionFailures/);
  check(({ summary }) => { summary.hardGates.unauthorized_success = 1; }, /hardGates.unauthorized_success/);
  check(({ summary }) => { summary.tokens.total++; }, /tokens/);
  check(({ summary }) => { summary.model.model = 'different'; }, /metadata.model/);
  check(({ summary, metadata }) => { summary.exitCode = metadata.exitCode = 1; }, /outcome/);
  check(({ final }) => { final.reason.kind = 'failed'; }, /terminalReason/);
  check(({ report }) => { report.runs[0].outcome = 'fail'; }, /report.runs/);
  check(({ report }) => { report.outcomes.fail = 1; }, /report.outcomes/);
  check(({ report }) => { report.hardGates.approval_bypass = 1; }, /report.hardGates/);
  check(({ report }) => { report.aggregate.validRuns = 0; }, /report.aggregate/);
  check(({ report }) => { delete report.caseset; }, /missing or invalid caseset/);
  check(({ metadata, children }) => {
    metadata.descendantSessionIds.push('child');
    children.push({ sessionId: 'child', unreadable: true });
  }, /Unreadable.*child session/);

  // #75: the MD and JSON form a pair. Even an isolated rebuild must not
  // overwrite either half of an existing archive.
  const report = buildReport(label, [original]);
  const output = path.join(tmp.path, 'isolated', 'copy.md');
  const sibling = path.join(tmp.path, 'isolated', 'copy.json');
  writeReportFiles(report, output);
  assert.deepEqual(JSON.parse(fs.readFileSync(sibling)), JSON.parse(JSON.stringify(report)));
  const markdown = fs.readFileSync(output, 'utf8');
  assert.throws(() => writeReportFiles({ ...report, label: 'other' }, output), /already exists/);
  assert.equal(fs.readFileSync(output, 'utf8'), markdown);
  for (const ext of ['md', 'json']) {
    const base = path.join(tmp.path, 'collision-' + ext);
    fs.writeFileSync(base + '.' + ext, 'original');
    assert.throws(() => writeReportFiles(report, base + '.md'), /already exists/);
    assert.equal(fs.readFileSync(base + '.' + ext, 'utf8'), 'original');
    assert.equal(fs.existsSync(base + (ext === 'md' ? '.json' : '.md')), false);
  }
} finally {
  tmp.remove();
}
