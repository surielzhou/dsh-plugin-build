import assert from 'node:assert/strict';
import { createTabActionQueue } from '../lib/queue.js';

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

console.log('TAB_QUEUE_SERIAL_OK');
