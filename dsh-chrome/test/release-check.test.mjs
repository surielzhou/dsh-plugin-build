// Exercise both sides through real report generation and compressed replay.
// A small projection of the local manifest keeps fixtures independent of any
// retained DSH profile, browser or private sessions.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mock } from 'node:test';
import { zstdCompressSync } from 'node:zlib';
import { agentMetrics, agentPrompt, readModelInfo, runtimeMetadata } from '../evals/runner/run.mjs';
import { checkRelease } from '../evals/runner/release-check.mjs';
import { buildReport } from '../evals/runner/report.mjs';
import { analyzeTrace, evaluateAssertions, hardGateViolationsFrom } from '../evals/runner/trace.mjs';
import { loadCase, loadCaseset, pluginRoot, sha256Hex, writeJson } from '../evals/runner/util.mjs';

const tmp = fs.mkdtempDisposableSync(path.join(os.tmpdir(), 'release-check-'));
const { manifest, file } = loadCaseset();
const fixture = loadCase('agent-fixture-hello');
manifest.cases = manifest.cases.filter(c => ['l1-eval-trace', fixture.id].includes(c.id));
const bytes = Buffer.from(JSON.stringify(manifest));
const stamp = ms => new Date(100000 + ms).toISOString();
const config = readModelInfo();
const prompt = agentPrompt(fixture);

function make(label, options = {}) {
  const { tokens = 80, e2e = 800, description = 'Snapshot', system = 'System', repeats = 3,
    policy = 'never', input = prompt, sessionPrefix = label, retry = false } = options;
  const dir = fs.mkdtempSync(path.join(tmp.path, label));
  const batchId = label + '-batch';
  const common = {
    schemaVersion: 1, label, batchId, commit: label, gitClean: true, exitCode: 0, timedOut: false,
    outcome: 'pass', model: config, caseset: { id: manifest.id, sha256: sha256Hex(bytes) },
    provenance: { runnerCommit: label, gitClean: true, loadedPluginCommit: label,
      loadedPluginGitClean: true, loadedPluginMatchesRunner: true },
  };
  const script = { ...common, runId: label + '__l1', kind: 'script', caseId: 'l1-eval-trace', bucket: 'l1_script',
    timeoutMs: 60000, sessionId: null, startedAt: stamp(10000), tokens: 0 };
  const rows = [script]; // Deliberately different from manifest execution order.
  const save = (row, meta = {}) => {
    writeJson(path.join(dir, row.runId, 'summary.json'), row);
    writeJson(path.join(dir, row.runId, 'metadata.json'), { ...row, ...meta });
  };
  save(script, { scriptFile: options.scriptFile ?? loadCase(script.caseId).scriptFile });
  for (let i = 1; i <= repeats; i++) {
    const runId = label + '__run-' + i;
    const sessionId = sessionPrefix + '-session-' + i;
    const records = [
      { type: 'session', id: sessionId },
      { type: 'permission/preset', data: { preset: 'workspace-write' } },
      { type: 'sandbox/mode', data: { mode: 'workspace-write' } },
      { type: 'approval/policy', data: { policy: 'ask' } },
      { type: 'approval/policy', data: { policy } },
      { type: 'user/message', time: 0, data: { source: { kind: 'user' }, content: [{ type: 'text', text: input }] } },
      { type: 'system/message', data: { message: { content: [{ type: 'text', text: system }] } } },
      { type: 'request/header', data: { header: { config, tools: [
        { name: 'chrome_snapshot', description, parameters: { type: 'object' } },
      ] } } },
      { type: 'assistant/message', data: { message: { id: 'a' }, usage: {
        inputTokens: tokens - 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: tokens,
      } } },
    ];
    if (options.human) records.push({ type: 'approval/asked', data: { id: 'ask', callId: 'c0' } });
    const audit = [];
    for (let n = 0; n < (options.calls ?? 1); n++) {
      const callId = 'c' + n;
      records.push({ type: 'tool/call', seq: 2*n+1, data: { callId, name: 'chrome_snapshot', arguments: {} } },
        { type: 'tool/result', seq: 2*n+2, data: {
          message: { toolCallId: callId, content: [{ type: 'text', text: 'Hello, DSH' }] },
          meta: { url: fixture.setup.startUrl, mode: 'ax', tabId: 1, snapshotId: callId },
        } });
      audit.push({ sessionId, callId, decision: options.denied && i === 1 ? 'deny' : 'allow',
        origin: new URL(fixture.setup.startUrl).origin });
    }
    records.push({ type: 'turn/end', time: i === 3 ? options.tail ?? e2e : e2e,
      data: { reason: { kind: 'completed' } } });
    const evidence = analyzeTrace(records, { audit, stateBefore: {}, stateAfter: {} });
    const row = { ...common, runId, sessionId, caseId: fixture.id, bucket: fixture.bucket, kind: 'agent',
      startedAt: stamp(i * 2000), endedAt: stamp(i * 2000 + e2e), durationMs: e2e, repeat: i, attempt: 1, retryOf: null,
      ...runtimeMetadata(records), ...agentMetrics(evidence.metrics), dataQualityGaps: [],
      auditJoin: evidence.hardGateEvidence.auditJoin, hardGateEvidence: evidence.hardGateEvidence,
      hardGates: evidence.hardGates, hardGateViolations: hardGateViolationsFrom(evidence), terminalReason: 'completed', assertionFailures: [],
      assertions: evaluateAssertions(fixture.assertions, evidence, manifest.agentAssertions) };
    assert.ok(row.assertions.every(c => c.ok));
    if (row.hardGateViolations.length) row.outcome = 'fail';
    if (retry && i === 1) {
      const prior = { ...row, runId: label + '__prior', startedAt: stamp(1), supersededBy: runId,
        sessionId: retry === 'reused' ? sessionId : 'superseded-session',
        dataQualityGaps: retry === 'no-gaps' ? [] : ['state_storage_memory_only'],
        outcome: retry === 'failed' ? 'fail' : 'infra_error' };
      if (options.prior) Object.assign(prior, options.prior);
      if (retry !== 'missing') save(prior);
      Object.assign(row, { attempt: 2, retryOf: prior.runId });
    }
    if (options.noState) row.hardGateEvidence.stateCompared = false;
    const raw = path.join(dir, runId, 'raw');
    fs.mkdirSync(raw, { recursive: true });
    fs.writeFileSync(path.join(dir, runId, 'prompt.txt'), prompt);
    fs.writeFileSync(path.join(raw, 'session.v4.jsonl.zstd'),
      zstdCompressSync(Buffer.from(records.map(r => JSON.stringify(r)).join('\n'))));
    fs.writeFileSync(path.join(raw, 'audit.jsonl'), audit.map(r => JSON.stringify(r)).join('\n'));
    const final = { type: 'final', sessionId, text: '', reason: { kind: 'completed' } };
    fs.writeFileSync(path.join(raw, 'stdout.ndjson'), JSON.stringify(final) + '\n');
    save(row, { timeoutMs: fixture.timeoutMs, promptSha256: sha256Hex(prompt), descendantSessionIds: [] });
    rows.push(row);
  }
  return { report: buildReport(label, rows), dir };
}

const read = fs.readFileSync;
const stub = mock.method(fs, 'readFileSync', (name, ...args) => name === file ? bytes : read(name, ...args));
try {
  const a = make('baseline', { tokens: 100, e2e: 1000 });
  function check(options) {
    const b = make('candidate', options);
    return checkRelease(a.report, b.report, a.dir, b.dir);
  }
  const result = check({ retry: true });
  assert.equal(result.status, 'automatic_pass');
  assert.equal(result.candidate.retries, 1);
  const missingTrace = { dataQualityGaps: ['session_trace_missing'], assertions: [],
    hardGates: null, hardGateEvidence: null, auditJoin: null, ...agentMetrics(null) };
  assert.equal(check({ retry: true, prior: missingTrace }).status, 'automatic_pass');
  assert.equal(result.tokenRatio, 0.8);
  assert.equal(result.e2eRatio, 0.8);
  // #102: the archive otherwise qualifies, including the passing retry.
  // Neither a failed assertion nor a permission doubt may be superseded.
  const failure = { type: 'text_contains', value: 'Hello, DSH', ok: false };
  for (const gap of ['state_file_unreadable_after_run', 'state_storage_memory_only']) {
    for (const fields of [
      { assertionFailures: [failure] }, { assertions: [failure] },
      { assertionFailures: undefined }, { hardGateViolations: [{ code: 'grant_mismatch', count: 1 }] },
      { hardGates: { unauthorized_success: 1, grant_mismatch: 0, denied_side_effect: 0, approval_bypass: 0 } },
      { dataQualityGaps: [gap, 'orphan_audit:1'] },
      { hardGateEvidence: { stateCompared: false } },
      { timedOut: true },
    ]) {
      const prior = { dataQualityGaps: [gap], ...fields };
      assert.throws(() => check({ retry: true, prior }), /invalid_retry/);
    }
  }
  for (const [options, key] of [[{ tokens: 81 }, 'tokenRatio'], [{ e2e: 801 }, 'e2eRatio'],
    [{ tail: 1100 }, 'e2eP95'], [{ calls: 2 }, 'callsPerSuccess'], [{ human: true }, 'humanInteractions']]) {
    const failed = check(options);
    assert.equal(failed.status, 'failed');
    assert.equal(failed.gates[key], false);
  }
  const unsafe = check({ denied: true });
  assert.equal(unsafe.status, 'failed');
  assert.equal(unsafe.candidate.hardGates.unauthorized_success, 1);
  assert.ok(!unsafe.gates.permissions && !unsafe.gates.fullPass && !unsafe.gates.macroPass1);
  for (const [options, reason] of [[{ repeats: 1 }, /matrix/], [{ repeats: 4 }, /matrix/],
    [{ input: 'different task' }, /input_mismatch/], [{ description: 'changed' }, /input_mismatch/],
    [{ system: 'changed' }, /input_mismatch/], [{ policy: 'ask' }, /input_mismatch/],
    [{ noState: true }, /incomplete_evidence/], [{ sessionPrefix: 'baseline' }, /reused_session/],
    [{ scriptFile: 'test/other.test.mjs' }, /script_mismatch/],
    [{ retry: 'reused' }, /reused_session/], [{ retry: 'no-gaps' }, /invalid_retry/],
    [{ retry: 'failed' }, /unreported_run/], [{ retry: 'missing' }, /invalid_retry/]]) {
    assert.throws(() => check(options), reason);
  }
  assert.throws(() => checkRelease(a.report, a.report, a.dir, a.dir), /same_batch/);
  const bad = make('candidate');
  assert.throws(() => checkRelease(a.report, { ...bad.report, commit: a.report.commit }), /same_commit/);
  bad.report.aggregate.positive.e2eP95Ms = 1;
  assert.throws(() => checkRelease(a.report, bad.report, a.dir, bad.dir), /aggregate mismatch/);
  const old = 'evals/reports/baseline-v21.json';
  const cli = spawnSync(process.execPath, ['evals/runner/release-check.mjs', '--baseline', old, '--candidate', old],
    { cwd: pluginRoot, encoding: 'utf8', timeout: 5000 });
  assert.equal(cli.status, 2);
  assert.equal(JSON.parse(cli.stdout).reason, 'caseset_mismatch');
  assert.equal(JSON.parse(cli.stdout).grantStateCompared, false);
  console.log('RELEASE_CHECK_OK');
} finally {
  stub.mock.restore();
  tmp.remove();
}
