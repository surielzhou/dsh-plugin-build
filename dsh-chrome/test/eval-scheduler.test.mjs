import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { requestFootprint, checkCleanupMarker, measuredAgentOutcome, recordCleanupLeak, runBatch } from '../evals/runner/run.mjs';

// One global plugin can change the experiment without being called.
assert.deepEqual(requestFootprint([
  {type:'request/header', data:{header:{tools:['chrome_act','mcp__external__read','list_mcp_resources',
    'read_mcp_resource','list_mcp_resource_templates'].map(name=>({name}))}}},
  {type:'assistant/message',data:{usage:{inputTokens:21,cacheReadTokens:62,cacheWriteTokens:17}}},
  {type:'assistant/message',data:{usage:{inputTokens:200}}},
]), { tools:5, mcpTools:4, firstInputTokens:100 });
assert.deepEqual(requestFootprint([]), { tools:null, mcpTools:null, firstInputTokens:null });
const cases = ['a', 'b'].map(id => ({ id, kind: 'agent' }));
const quiet = { log() {}, error() {} };
async function simulate(outcomes) {
  const calls = [], replaced = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-scheduler-'));
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  checkCleanupMarker(dir);
  let marker = null;
  const result = await runBatch(cases, 2, async (c, { repeat, attempt, retryOf }) => {
    assert.equal(marker, null, 'scheduled a process after failed cleanup');
    const runId = [c.id, repeat, attempt].join('-');
    if (attempt === 2) assert.equal(retryOf, calls.at(-1));
    calls.push(runId);
    const [outcome, leak, override] = outcomes[calls.length - 1] ?? ['pass'];
    if (leak) {
      marker = runId;
      recordCleanupLeak(dir, runId, [20 + calls.length], 'synthetic leak');
    }
    const dataQualityGaps = outcome === 'infra_error' ? ['session_trace_missing'] : [];
    if (leak) dataQualityGaps.push('cleanup_leak');
    const summary = { outcome, attempt, retryOf, timedOut: false, dataQualityGaps,
      assertions: [], assertionFailures: [], hardGateViolations: [], hardGates: null,
      hardGateEvidence: null, auditJoin: null, ...override };
    return { runId, outcome, summary };
  }, (...ids) => replaced.push(ids), quiet);
  assert.equal(result.stoppedForCleanupLeak, marker);
  if (marker) {
    assert.throws(() => checkCleanupMarker(dir), /cleanup_leak/);
    assert.throws(() => recordCleanupLeak(dir, 'later', [23]), { code: 'EEXIST' });
    const saved = JSON.parse(fs.readFileSync(path.join(dir, '.cleanup-leak.json')));
    assert.equal(saved.runId, marker);
    assert.deepEqual(saved.tabIds, [20 + calls.length]);
  } else {
    checkCleanupMarker(dir);
  }
  return { calls, replaced, marker, outcomes: result.all.map(r => r.outcome) };
}

for (const outcome of ['fail', 'infra_error']) {
  const first = await simulate([[outcome, true]]);
  assert.deepEqual(first.calls, ['a-1-1']);
  assert.equal(first.marker, 'a-1-1');
  const retry = await simulate([['infra_error'], [outcome, true]]);
  assert.deepEqual(retry.calls, ['a-1-1', 'a-1-2']);
  assert.equal(retry.marker, 'a-1-2');
  assert.deepEqual(retry.replaced, [['a-1-1', 'a-1-2']]);
}
const ok = await simulate([['infra_error'], ['pass'], ['fail']]);
assert.deepEqual(ok.calls, ['a-1-1', 'a-1-2', 'a-2-1', 'b-1-1', 'b-2-1']);
assert.deepEqual(ok.outcomes, ['pass', 'fail', 'pass', 'pass']);
assert.equal(ok.marker, null);
assert.equal(measuredAgentOutcome({ stateAvailable: true, terminalOk: true }), 'pass');
assert.equal(measuredAgentOutcome({ stateAvailable: false, terminalOk: true }), 'infra_error');
for (const failure of [
  { assertionFailures: [{ type: 'text_contains', ok: false }] },
  { hardGateViolations: [{ code: 'grant_mismatch', count: 1 }] },
  { terminalOk: false }, { timedOut: true },
]) {
  assert.equal(measuredAgentOutcome({ stateAvailable: false, terminalOk: true, ...failure }), 'fail');
}
// A simultaneous storage failure cannot authorize replacing task or
// permission failures. Exercise the actual scheduler, including supersession.
for (const override of [
  { dataQualityGaps: ['state_file_unreadable_after_run'], assertionFailures: [{ type: 'text_contains', ok: false }] },
  { dataQualityGaps: ['state_storage_memory_only'], assertions: [{ type: 'text_contains', ok: false }] },
  { hardGateViolations: [{ code: 'grant_mismatch', count: 1 }] },
  { dataQualityGaps: ['session_trace_missing', 'missing_audit:1'] },
  { timedOut: true },
]) {
  const result = await simulate([['infra_error', false, override]]);
  assert.deepEqual(result.calls, ['a-1-1', 'a-2-1', 'b-1-1', 'b-2-1']);
  assert.deepEqual(result.replaced, []);
}
console.log('SCHEDULER_OK');
