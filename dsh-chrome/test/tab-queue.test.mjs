import assert from 'node:assert/strict';
import { createTabActionQueue, runTabActionSlot, isQueuedActionCurrent } from '../lib/queue.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const queue = createTabActionQueue();
let active = 0;
let maxActive = 0;
const events = [];

async function tracked(tabId, label, waitMs) {
  return queue.withTabActionQueue(tabId, async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    events.push(`${label}:start`);
    await sleep(waitMs);
    events.push(`${label}:end`);
    active -= 1;
    return label;
  });
}

// Fire same-tab tasks and a different-tab task in the same tick.
const first = tracked('tab-a', 'a1', 80);
const second = tracked('tab-a', 'a2', 20);
const other = tracked('tab-b', 'b1', 10);

const [r1, r2, r3] = await Promise.all([first, second, other]);
assert.deepEqual([r1, r2, r3], ['a1', 'a2', 'b1']);
assert.equal(maxActive, 2, 'same-tab tasks must not overlap; different tabs may overlap');
assert.ok(events.indexOf('a1:end') < events.indexOf('a2:start'), 'same-tab order must be preserved');
assert.ok(events.indexOf('b1:start') < events.indexOf('a1:end'), 'different-tab task must not be blocked by tab-a');

// A failed task must not wedge the same-tab queue.
const failed = queue.withTabActionQueue('tab-c', async () => { throw new Error('boom'); });
const recovered = queue.withTabActionQueue('tab-c', async () => 'after-error');
await assert.rejects(failed, /boom/);
assert.equal(await recovered, 'after-error');

// #29: the complete chrome_act slot (action + ref invalidation + metadata
// refresh) uses one queue slot, so two overlapping calls never interleave
// their action/refresh phases even when the first refresh is slow.
{
  const q = createTabActionQueue();
  const timeline = [];
  let active = 0;
  let maxActive = 0;
  const slot = (label, actionMs, refreshMs) => runTabActionSlot(q.withTabActionQueue, 'tab-slot', {
    run: async () => {
      active += 1; maxActive = Math.max(maxActive, active);
      timeline.push(`${label}:action-start`);
      await sleep(actionMs);
      timeline.push(`${label}:action-end`);
      return `${label}-result`;
    },
    refresh: async (result) => {
      timeline.push(`${label}:refresh-start`);
      await sleep(refreshMs);
      active -= 1;
      timeline.push(`${label}:refresh-end`);
      return `${result}-meta`;
    },
  });
  const first = slot('a', 20, 40);
  const second = slot('b', 10, 10);
  assert.deepEqual(await Promise.all([first, second]), [
    { result: 'a-result', metadata: 'a-result-meta' },
    { result: 'b-result', metadata: 'b-result-meta' },
  ]);
  assert.equal(maxActive, 1, 'full act slots on one tab must not overlap');
  assert.deepEqual(timeline, [
    'a:action-start', 'a:action-end', 'a:refresh-start', 'a:refresh-end',
    'b:action-start', 'b:action-end', 'b:refresh-start', 'b:refresh-end',
  ]);
}

// #32: after a disconnect bumps the epoch / clears tab ownership, an old
// queued slot is not current and must not send its action after reconnect.
{
  const entry = { tabId: 7 };
  const tabs = new Map([[7, entry]]);
  const slot = { epoch: 4, currentEpoch: 4, tabId: 7, entry, tabs };
  assert.equal(isQueuedActionCurrent(slot), true);
  assert.equal(isQueuedActionCurrent({ ...slot, currentEpoch: 5 }), false, 'disconnect epoch must invalidate queued slot');
  tabs.clear(); tabs.set(7, { tabId: 7 });
  assert.equal(isQueuedActionCurrent({ ...slot, currentEpoch: 5 }), false, 'reconnect with new ownership must not revive old slot');
  assert.equal(isQueuedActionCurrent({ ...slot, currentEpoch: 5 }), false);
  assert.equal(isQueuedActionCurrent({ ...slot, tabs }), false, 'new tab entry object is not the captured one');
}

console.log('TAB_QUEUE_SERIAL_OK');
