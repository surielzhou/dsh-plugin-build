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
