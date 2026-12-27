/**
 * Per-tab asynchronous execution queue for chrome_act.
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
