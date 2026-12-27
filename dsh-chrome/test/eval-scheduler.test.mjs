import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkCleanupMarker, recordCleanupLeak, runBatch } from '../evals/runner/run.mjs';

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
    const [outcome, leak] = outcomes[calls.length - 1] ?? ['pass'];
    if (leak) {
      marker = runId;
      recordCleanupLeak(dir, runId, [20 + calls.length], 'synthetic leak');
    }
    return { runId, outcome, summary: { dataQualityGaps: leak ? ['cleanup_leak'] : [] } };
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
console.log('SCHEDULER_OK');
