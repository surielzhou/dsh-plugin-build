/** Optimized two-checkbox operation. Only Host-resolved nodes are used. */
import { ChromeBridgeError } from './errors.js';

export const BATCH_ACTION_HINT = ' Use steps for multiple known actions. After a trigger use locator with exact role and name for a known new click/check target. Stop for decisions, approvals, Enter and submissions. For two native checkboxes in one confirmed group with known desired states, prefer one batch with targets and observe:diff. A complete readback verifies both targets. Recheck only if evidence is missing, conflicts or a later check is requested.';

// DOM verification runs before observePage. Only link it to fresh AX refs
// when both original nodes were returned and independently agree in AX.
export function confirmedBatchRefs(expected, refs) {
  if (expected?.length !== 2 || !refs || expected[0].backendDOMNodeId === expected[1].backendDOMNodeId) return;
  const fresh = [];
  for (const { backendDOMNodeId, name, role, checked } of expected) {
    if (backendDOMNodeId == null || role !== 'checkbox' || typeof checked !== 'boolean') return;
    const matches = [...refs.values()].filter(node => node.backendDOMNodeId === backendDOMNodeId);
    if (matches.length !== 1 || matches[0].role !== role || matches[0].name !== name ||
        matches[0].checked !== checked) return;
    fresh.push(matches[0].ref);
  }
  return fresh;
}

export function validateTargets(targets) {
  if (!Array.isArray(targets) || targets.length !== 2) {
    throw new ChromeBridgeError('INVALID_ARGS', 'No write sent. For batch provide exactly two checkbox targets with ref and checked.');
  }
  const seen = new Set();
  for (const target of targets) {
    if (!target || typeof target !== 'object' || Array.isArray(target)
      || Object.keys(target).some(key => key !== 'ref' && key !== 'checked')
      || !Object.hasOwn(target, 'ref') || typeof target.ref !== 'string' || !/^e\d+$/.test(target.ref)
      || seen.has(target.ref) || !Object.hasOwn(target, 'checked') || typeof target.checked !== 'boolean') {
      throw new ChromeBridgeError('INVALID_ARGS', 'No write sent. Give each batch target a distinct ref and a boolean checked state.');
    }
    seen.add(target.ref);
  }
}

// Keep the exact pair and its ownership inside the original execution context.
// A detached node, even when replaced by an identical one, cannot be re-bound.
function prepareChecks(other) {
  if (window !== window.top || this === other) return false;
  const nodes = [this, other];
  if (!nodes.every(node => node instanceof HTMLInputElement && node.type === 'checkbox')) return false;
  const form = this.form;
  const section = this.closest('section');
  const label = section?.getAttribute('aria-label');
  if (form ? !(form instanceof HTMLFormElement) : !label?.trim()) return false;
  const groupOf = node => node.closest('fieldset,[role=group],[role=radiogroup],[role=form]');
  const group = groupOf(this);
  const read = nodes.map(node => {
    // Some UIs reuse the same DOM nodes to render a different set of choices.
    // Compare the submitted value and labels locally, never in the receipt.
    const { id, name, value } = node;
    const labelFor = () => [node.getAttribute('aria-label'), node.getAttribute('aria-labelledby'),
      ...Array.from(node.labels, element => element.textContent)];
    const labels = labelFor();
    return () => {
      const wrapper = node.closest('label');
      const aria = node.getAttribute('aria-checked');
      if (!node.isConnected || node.getRootNode() !== document || node.type !== 'checkbox'
        || node.id !== id || node.name !== name || node.value !== value || node.form !== form || groupOf(node) !== group
        || node.closest('section') !== section || section?.getAttribute('aria-label') !== label
        || (!form && node.hasAttribute('form')) || (wrapper && wrapper.control !== node)
        || node.indeterminate || (aria !== null && aria !== String(node.checked))
        || node.matches('[role]:not([role=checkbox]),[readonly],[aria-readonly=true i],[formaction],[formmethod],[formtarget]')
        || node.closest(':disabled,[aria-disabled=true i],[aria-hidden=true i],[inert],a[href],button,summary,[role=button],[role=link]')
        || !node.getClientRects().length || !node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
        return null;
      }
      const current = labelFor();
      return current.length === labels.length && current.every((text, i) => text === labels[i]) ? node.checked : null;
    };
  });
  return read.every(probe => typeof probe() === 'boolean') && { read };
}

function inspectChecks() {
  return this.read.map(probe => probe());
}

export function batchFailure(error, batch, steps) {
  const summary = batch.items.map(({ status }, i) => (i + 1) + '=' + status).join(', ');
  const untouched = batch.items.every(item => item.dispatched === false && ['skipped', 'unattempted', 'failed', 'completed'].includes(item.status));
  const next = untouched
    ? (steps ? 'No write sent. Inspect the page and revise the plan.' : 'No write sent. Use chrome_snapshot to check for two enabled native checkboxes in one group and refresh their refs.')
    : 'Check the page before another write. Do not replay the batch.';
  const failure = new ChromeBridgeError(error?.code ?? 'ACTION_FAILED',
    `batch stopped. ${summary}. ${next}`,
    { cause: error, retryable: false });
  if (error?.valueMatched) failure.valueMatched = true;
  failure.batch = batch;
  return failure;
}

/** click delegates to the ordinary trusted pointer path including hit testing.
 * Its onPress callback fires only when the bridge has sent mousePressed.
 */
export async function checkTargets({ call, resolve, click, targets, signal, deadline, onDispatch, onProgress }) {
  validateTargets(targets);
  const planned = targets.map(({ ref, checked }) => ({ ref, checked }));
  const items = planned.map(() => ({ status: 'unattempted', dispatched: false }));
  const receipt = () => ({ items: items.map(item => ({ ...item })) });
  const end = Math.min(deadline ?? Infinity, Date.now() + 10_000);
  function remaining() {
    if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Batch cancelled.');
    const left = end - Date.now();
    if (!(left > 0)) throw new ChromeBridgeError('TIMEOUT', 'Batch deadline expired.');
    return left;
  }
  const boundedCall = (method, params, timeout, onSent) =>
    call(method, params, Math.min(remaining(), timeout ?? Infinity), onSent);
  async function invoke(objectId, fn, args = [], remote = false) {
    const response = await boundedCall('Runtime.callFunctionOn', {
      objectId, functionDeclaration: String(fn), arguments: args, returnByValue: !remote,
    });
    remaining();
    if (response?.exceptionDetails || !response?.result) {
      throw new ChromeBridgeError('ACTION_FAILED', 'Could not inspect the checkbox pair.');
    }
    return response.result;
  }
  try {
    const ids = [];
    for (const { ref } of planned) {
      remaining();
      ids.push((await resolve(ref, boundedCall)).objectId);
    }
    const { objectId } = await invoke(ids[0], prepareChecks, [{ objectId: ids[1] }], true);
    if (!objectId) throw new ChromeBridgeError('INVALID_ACTION', 'Expected distinct enabled native checkboxes in one group.');

    // Check previously completed goals too. A later click may undo an
    // earlier one. Only invalidate evidence for the affected item.
    async function inspect(completed) {
      const { value } = await invoke(objectId, inspectChecks);
      if (!Array.isArray(value) || value.length !== items.length) {
        throw new ChromeBridgeError('ACTION_FAILED', 'Checkbox verification unavailable.');
      }
      let changed = false;
      for (const [i, item] of items.entries()) {
        if (i < completed) {
          if (value[i] === planned[i].checked) item.status = item.dispatched ? 'verified' : 'skipped';
          else {
            item.status = typeof value[i] === 'boolean' ? 'failed' : 'unknown';
            changed = true;
          }
        } else if (typeof value[i] !== 'boolean') changed = true;
      }
      if (changed) throw new ChromeBridgeError('STALE_REF', 'Checkbox pair changed.');
      return value;
    }

    for (const [i, target] of planned.entries()) {
      const states = await inspect(i);
      if (states[i] === target.checked) {
        items[i].status = 'skipped';
      } else {
        const verify = async () => {
          if ((await inspect(i))[i] !== states[i]) throw new ChromeBridgeError('STALE_REF', 'Checkbox changed before press.');
        };
        await click(ids[i], verify, () => {
          items[i] = { status: 'unknown', dispatched: true };
          onDispatch?.(i);
        }, boundedCall);
        if (!items[i].dispatched) throw new ChromeBridgeError('ACTION_FAILED', 'Press was not dispatched.');
        await inspect(i + 1);
      }
      await onProgress?.(receipt());
    }
    await inspect(items.length);
    return { batch: receipt() };
  } catch (error) {
    const batch = receipt();
    try { await onProgress?.(receipt()); } catch { /* Preserve the original failure. */ }
    throw batchFailure(error, batch);
  }
}
