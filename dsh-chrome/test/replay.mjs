// Called by l1-eval-trace. Exercise the real CLI without installing a profile
// or depending on a particular user's locally retained batch.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zstdCompressSync } from 'node:zlib';
import { buildReport } from '../evals/runner/report.mjs';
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
  runId, sessionId, label, batchId: 'fixture-batch', commit: 'fixture-commit', gitClean: true,
  kind: 'agent', caseId: arithmetic.id, bucket: arithmetic.bucket, caseset: { id: manifest.id, sha256: manifestSha },
  ...runtimeMetadata(records), metrics: evidence.metrics, tokens: evidence.metrics.tokens,
  hardGates: evidence.hardGates, hardGateViolations: [], exitCode: 0, timedOut: false,
  terminalReason: 'completed', outcome: 'pass', assertionFailures: [],
  assertions: evaluateAssertions(arithmetic.assertions, evidence),
};

function check(mutate, expectedError) {
  const summary = structuredClone(original);
  const report = buildReport(label, [summary]);
  const metadata = { ...original, descendantSessionIds: [] };
  const final = { type: 'final', text: '42', reason: { kind: 'completed' } };
  const children = [];
  mutate({ report, summary, metadata, final, children });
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
  fs.writeFileSync(path.join(dir, 'raw', 'audit.jsonl'), '');
  fs.writeFileSync(path.join(dir, 'raw', 'session.v4.jsonl.zstd'),
    zstdCompressSync(Buffer.from(records.map(r => JSON.stringify(r)).join('\n'))));
  check(() => {});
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
} finally {
  tmp.remove();
}
