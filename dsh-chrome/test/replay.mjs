// Called by l1-eval-trace. Exercise the real CLI without installing a profile
// or depending on a particular user's locally retained batch.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zstdCompressSync } from 'node:zlib';
import { buildReport, mdReport, writeReportFiles } from '../evals/runner/report.mjs';
import { agentMetrics, runtimeMetadata } from '../evals/runner/run.mjs';
import { analyzeTrace, evaluateAssertions } from '../evals/runner/trace.mjs';
import { loadCase, loadCaseset, sha256Hex, writeJson } from '../evals/runner/util.mjs';

const cli = fileURLToPath(new URL('../evals/runner/replay.mjs', import.meta.url));
const tmp = fs.mkdtempDisposableSync(path.join(os.tmpdir(), 'dsh-replay-'));
const runId = 'synthetic-run';
const dir = path.join(tmp.path, runId);
const sessionId = 'session-1';
const label = 'fixture';
const config = { provider: 'test', model: 'mock', reasoningEffort: 'max' };
const fixture = loadCase('agent-fixture-hello');
const body = '[e7] heading "Hello, DSH"';
const auditRows = [
  { sessionId, callId: 'denied', decision: 'deny', reasonCode: 'STALE_REF' },
  { sessionId, callId: 'snapshot', decision: 'allow', origin: new URL(fixture.setup.startUrl).origin },
];
const records = [
  { type: 'session', id: sessionId },
  { type: 'permission/preset', data: { preset: 'workspace-write' } },
  { type: 'sandbox/mode', data: { mode: 'workspace-write' } },
  { type: 'approval/policy', data: { policy: 'never' } },
  { type: 'request/header', data: { header: { config,
    tools: ['chrome_act', 'chrome_snapshot'].map(name => ({ name, parameters: { type: 'object' } })),
  } } },
  { type: 'assistant/message', data: { message: { id: 'a1' }, usage: {
    inputTokens: 5, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 6,
  } } },
  { type: 'tool/call', seq: 1, data: { name: 'chrome_act', callId: 'denied', arguments: { action: 'click', ref: 'e1' } } },
  { type: 'tool/result', seq: 2, data: { message: { isError: true, toolCallId: 'denied' }, error: { code: 'STALE_REF' } } },
  { type: 'tool/call', seq: 3, data: { name: 'chrome_snapshot', callId: 'snapshot', arguments: {} } },
  { type: 'tool/result', seq: 4, data: {
    message: { toolCallId: 'snapshot', content: [{ type: 'text', text: body }] },
    meta: { mode: 'ax', tabId: 1, snapshotId: 's1', url: fixture.setup.startUrl,
      characters: body.length, reads: { full: 1, partial: 0, text: 0 } },
  } },
];
const { manifest, manifestSha } = loadCaseset();
const evidence = analyzeTrace(records, { audit: auditRows, stateBefore: {}, stateAfter: {} });
const original = {
  schemaVersion: 1, repeat: 1, attempt: 1, startedAt: '2026-12-28T00:00:00Z', endedAt: '2026-12-28T00:00:01Z', durationMs: 1000,
  provenance: { runnerCommit: 'fixture-commit', gitClean: true, loadedPluginCommit: 'fixture-commit',
    loadedPluginGitClean: true, loadedPluginMatchesRunner: true },
  runId, sessionId, label, batchId: 'fixture-batch', commit: 'fixture-commit', gitClean: true,
  kind: 'agent', caseId: fixture.id, bucket: fixture.bucket, caseset: { id: manifest.id, sha256: manifestSha },
  ...runtimeMetadata(records), ...agentMetrics(evidence.metrics),
  auditJoin: evidence.hardGateEvidence.auditJoin, hardGateEvidence: evidence.hardGateEvidence,
  dataQualityGaps: evidence.auditGaps,
  hardGates: evidence.hardGates, hardGateViolations: [], exitCode: 0, timedOut: false,
  terminalReason: 'completed', outcome: 'pass', assertionFailures: [],
  assertions: evaluateAssertions(fixture.assertions, evidence, manifest.agentAssertions),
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
  const final = { type: 'final', sessionId, text: 'Hello, DSH', reason: { kind: 'completed' } };
  const children = [];
  const audit = structuredClone(auditRows);
  const session = structuredClone(records);
  const scriptMeta = withScript && structuredClone(script);
  if (withScript) {
    delete scriptMeta.exitCode;
    delete scriptMeta.timedOut;
  }
  mutate({ report, summary, metadata, final, children, audit, session, script, scriptMeta });
  if (withScript) {
    writeJson(path.join(tmp.path, script.runId, 'metadata.json'), scriptMeta);
    writeJson(path.join(tmp.path, script.runId, 'summary.json'), script);
  }
  fs.writeFileSync(path.join(dir, 'raw', 'session.v4.jsonl.zstd'),
    zstdCompressSync(Buffer.from(session.map(r => JSON.stringify(r)).join('\n'))));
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
    assert.equal(totals.assertions, summary.assertions.length);
  }
}

try {
  fs.mkdirSync(path.join(dir, 'raw'), { recursive: true });
  check(() => {});
  check(() => {}, null, true);
  // #95: v19 predates shared Agent assertions. An invalid tool output
  // followed by a successful snapshot still passed its two case checks.
  check(({ report, summary, metadata, session, audit }) => {
    const raw = fs.readFileSync(new URL('../evals/casesets/v19.json', import.meta.url));
    const legacy = JSON.parse(raw);
    assert.equal(legacy.agentAssertions, undefined);
    session.find(r => r.data?.message?.toolCallId === 'denied').data.error.code = 'INVALID_TOOL_OUTPUT';
    audit[0] = { sessionId, callId: 'denied', decision: 'allow', origin: audit[1].origin };
    const recovered = analyzeTrace(session, { audit, stateBefore: {}, stateAfter: {} });
    const shared = evaluateAssertions([], recovered, manifest.agentAssertions);
    assert.ok(shared.some(c => c.type === 'trace_excludes_error_code' && !c.ok));
    summary.caseset = { id: legacy.id, sha256: sha256Hex(raw) };
    summary.assertions = evaluateAssertions(fixture.assertions, recovered, []);
    assert.equal(summary.assertions.length, fixture.assertions.length);
    Object.assign(summary, agentMetrics(recovered.metrics));
    Object.assign(metadata, summary);
    Object.assign(report, buildReport(label, [summary]));
  });
  check(({ summary }) => { summary.assertions.pop(); }, /assertions mismatch/);
  // Removing only a denied call's audit leaves tool counts, permission
  // gates, outcomes and assertions unchanged. The join must still fail.
  check(({ audit }) => { audit.shift(); }, /auditJoin/);
  check(({ audit }) => { audit.push({ sessionId, callId: 'orphan' }); }, /auditJoin/);
  check(({ summary }) => { delete summary.auditJoin; }, /auditJoin/);
  check(({ summary }) => { summary.hardGateEvidence.auditJoin = { missing: ['x'], orphan: [] }; }, /auditJoin/);
  check(({ summary }) => { delete summary.dataQualityGaps; }, /dataQualityGaps/);
  // The join and its gap must match independently, even if the summary and
  // report were both regenerated. An accurately recorded gap can be replayed.
  for (const count of [1, 2]) {
    check(({ audit, summary, report }) => {
      audit.shift();
      summary.auditJoin = summary.hardGateEvidence.auditJoin = { missing: ['denied'], orphan: [] };
      summary.dataQualityGaps = ['missing_audit:' + count];
      Object.assign(report, buildReport(label, [summary]));
      assert.deepEqual(report.dataQualityGaps, ['missing_audit']);
    }, count === 1 ? null : /dataQualityGaps/);
  }
  check(({ summary, report }) => {
    summary.dataQualityGaps = ['missing_audit:1'];
    Object.assign(report, buildReport(label, [summary]));
  }, /dataQualityGaps/);
  check(({ report }) => { report.dataQualityGaps = ['orphan_audit']; }, /report.dataQualityGaps/);
  check(({ report }) => { report.runs[0].dataQualityGaps = ['missing_audit']; }, /report.runs/);
  check(({ summary, report }) => {
    summary.metrics.observations.characters++;
    Object.assign(report, buildReport(label, [summary]));
  }, /metrics.observations/);
  check(({ report }) => { delete report.runs[0].observations; }, /report.runs/);
  check(({ report }) => { delete report.aggregate.observations; }, /report.aggregate/);
  // DSH and standalone Node can differ by one ULP in exp(mean(log(tokens))).
  // The fixture uses six tokens, so adjacent doubles are 2^-50 apart.
  const ulp = 2 ** -50;
  for (const steps of [-2, -1, 1, 2]) {
    check(({ report }) => {
      report.aggregate.positive.geomeanCaseMeanTokens += steps * ulp;
    }, Math.abs(steps) === 1 ? null : /report.aggregate/);
  }
  check(({ report }) => {
    report.aggregate.positive.geomeanCaseMeanTokens += ulp;
    report.aggregate.positive.meanTotalTokensPerPassedRun += ulp;
  }, /report.aggregate/);
  check(({ report }) => { report.aggregate.positive.totalTokens++; }, /report.aggregate/);
  check(({ report }) => { delete report.aggregate.positive.geomeanCaseMeanTokens; }, /report.aggregate/);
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
    summary.bucket = metadata.bucket = 'negative';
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

  // #89/#91: check the actual inventory, including newly published batches.
  const archiveDir = new URL('../evals/reports/', import.meta.url);
  const archived = fs.readdirSync(archiveDir).filter(name => name.endsWith('.json'));
  const legacy = ['baseline.json', 'smoke-all.json'];
  for (const name of legacy) assert.ok(archived.includes(name));
  for (const name of archived) {
    const report = JSON.parse(fs.readFileSync(new URL(name, archiveDir)));
    if (legacy.includes(name)) assert.throws(() => mdReport(report), /Unsupported.*schemaVersion/);
    else assert.match(mdReport(report), /^# dsh-chrome eval report/, name);
  }
  console.log('REPORT_RENDER_OK', archived.length - legacy.length, 'legacy rejected', legacy.length);
  const legacyRun = structuredClone(original);
  delete legacyRun.metrics.observations;
  assert.equal(buildReport(label, [legacyRun]).aggregate.observations, undefined);
  const invalid = structuredClone(original);
  invalid.metrics.observations.characters = 'unexpected payload';
  assert.throws(() => buildReport(label, [invalid]), /Invalid observation count: characters$/);
  const observations = { explicit: 1, embedded: 0, continued: 0, truncated: 0, characters: body.length, full: 1, partial: 0, text: 0 };
  const mixed = buildReport(label, [original, legacyRun, original]);
  assert.deepEqual(mixed.runs[0].observations, observations);
  assert.equal(mixed.runs[1].observations, undefined);
  assert.deepEqual(mixed.aggregate.observations,
    { ...observations, runs: 2, explicit: 2, characters: 2 * body.length, full: 2 });
  assert.match(mdReport(mixed), /Snapshot observations .*n=2\)\n\n- explicit: 2/);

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
