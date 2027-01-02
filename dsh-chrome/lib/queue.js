/**
 * Per-tab asynchronous execution queue for page writes and interactive screenshots.
 *
 * Tasks for the same tab start strictly in arrival order and never overlap;
 * a failed task does not block the next one. Tasks for different tabs use
 * independent chains and may run concurrently.
 */
export function createTabActionQueue() {
  const tails = new Map();

  function withTabActionQueue(tabId, task) {
    const previous = tails.get(tabId) ?? Promise.resolve();
    const run = previous.catch(() => {}).then(task);
    const tail = run.catch(() => {});
    tails.set(tabId, tail);
    return run.finally(() => {
      if (tails.get(tabId) === tail) tails.delete(tabId);
    });
  }

  function clear() {
    tails.clear();
  }

  return { withTabActionQueue, clear };
}

/**
 * Run one complete chrome_act slot: the browser action, its ref
 * invalidation wrapper, and the post-action metadata refresh. Keeping the
 * refresh inside the same per-tab slot prevents a later action from
 * committing new refs while an earlier call still reads metadata.
 */
export async function runTabActionSlot(withTabActionQueue, tabId, { run, refresh }) {
  let result;
  let metadata;
  await withTabActionQueue(tabId, async () => {
    result = await run();
    metadata = await refresh(result);
  });
  return { result, metadata };
}

/**
 * A queued chrome_act slot may only run while both its connection epoch and
 * its tab ownership entry are still current. A disconnect bumps the epoch
 * and clears the tab map, so stale queued work must fail without sending a
 * request even after the extension reconnects.
 */
export function isQueuedActionCurrent({ epoch, currentEpoch, tabId, entry, tabs }) {
  return epoch === currentEpoch && tabs instanceof Map && tabs.get(tabId) === entry;
}
