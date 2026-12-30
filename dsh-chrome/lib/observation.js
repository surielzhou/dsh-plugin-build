/** Build an observation off to the side. No tab or ref state changes on a failed read. */
import { randomUUID } from 'node:crypto';
import { prepareAx, prepareText, renderPage } from './snapshot.js';
import { ChromeBridgeError } from './errors.js';

const CURSOR_TTL = 60000;
const SESSION_BYTES = 4 * 1024 * 1024;

function staleCursor() {
  throw new ChromeBridgeError('STALE_STATE', 'This continuation expired. Take a fresh, focused chrome_snapshot.');
}

function checkCursor(entry, cache, token, frame) {
  if (!cache || cache !== entry.continuation || cache.token !== token || cache.expires <= Date.now()
      || cache.version !== entry.snapshotVersion || !entry.loaderId || entry.loaderId !== frame.loaderId
      || entry.url !== frame.url + (frame.urlFragment ?? '')) staleCursor();
}

// One frozen view per tab. Entries, unlike refs, are never copied to a replacement claim.
function cachePage(state, entry, page) {
  entry.continuation = page;
  if (!page) return;
  let bytes = page.view.bytes;
  const others = [];
  for (const tab of state.tabs.values()) {
    if (tab === entry || !tab.continuation) continue;
    if (tab.continuation.expires <= Date.now()) tab.continuation = null;
    else {
      bytes += tab.continuation.view.bytes;
      others.push(tab);
    }
  }
  for (const tab of others.sort((a, b) => a.continuation.expires - b.continuation.expires)) {
    if (bytes <= SESSION_BYTES) break;
    bytes -= tab.continuation.view.bytes;
    tab.continuation = null;
  }
}

export function validateSnapshot(args) {
  if (args.cursor !== undefined && (typeof args.cursor !== 'string' || !args.cursor
    || args.mode !== undefined || args.within !== undefined || args.interactiveOnly !== undefined)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Use cursor alone with optional tabId and maxChars.');
  }
  if (args.mode === 'text' && (args.within !== undefined || args.interactiveOnly)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'within and interactiveOnly require AX mode.');
  }
}

export async function observePage({ state, entry, binding, args, verify, retire, signal, settings, baseline }) {
  const { tabId } = entry;
  const reads = { full: 0, partial: 0, text: 0 };
  const maxChars = Math.max(500, Math.min(Number.isFinite(args.maxChars) ? args.maxChars : settings.snapshotMaxChars, 30000));
  const checked = () => {
    binding.checkVersion();
    if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Observation cancelled.');
  };
  const cdp = async (method, params) => {
    checked();
    const response = await binding.send('cdp', { tabId, method, params }, { timeoutMs: settings.actionTimeoutMs, signal });
    return response?.result;
  };
  const first = await verify();
  const { frame } = first;
  let verified = first;
  function guardDocument() {
    checked();
    const samePage = frame?.loaderId && verified.tab.url === frame.url + (frame.urlFragment ?? '');
    if (entry.snapshotId && (!samePage || entry.loaderId !== frame.loaderId || entry.url !== verified.tab.url)) {
      // A stale token alone is harmless. A confirmed reload also retires
      // the old page in Host state and in the error audit.
      retire();
    }
    if (!samePage) {
      throw new ChromeBridgeError('STALE_STATE', 'Cannot verify the snapshot document.');
    }
  }
  guardDocument();
  const continuation = args.cursor && entry.continuation;
  const within = args.within === undefined ? undefined : entry.refs?.get(args.within)?.backendDOMNodeId;
  if (args.within !== undefined && (!within || frame.loaderId !== entry.loaderId || entry.url !== first.tab.url)) {
    throw new ChromeBridgeError('STALE_REF', 'The container ref is stale. Retry chrome_snapshot without within, or use a container from the latest observation.');
  }
  const diff = args.observe === 'diff';
  const prior = diff && baseline?.loaderId === frame.loaderId && baseline.url === first.tab.url ? baseline : null;
  let view;
  if (args.cursor) {
    checkCursor(entry, continuation, args.cursor, frame);
    view = continuation.view;
  } else if (args.mode !== 'text') {
    const projection = { interactiveOnly: args.interactiveOnly, within, previous: prior?.previous, diff, anchor: prior?.anchor };
    // For a labeled field the immediate parent may only contain that
    // one field. Query the nearest known group to recover its siblings.
    if (prior?.anchor) {
      reads.partial++;
      const nodes = prior.groupId
        ? await readAx('Accessibility.queryAXTree', { backendNodeId: prior.groupId })
        : await readAx('Accessibility.getPartialAXTree', { backendNodeId: prior.anchor, fetchRelatives: true });
      verified = await verify(frame);
      guardDocument();
      if (nodes?.length) {
        const local = prepareAx(nodes, { ...projection, partial: true, groupId: prior.groupId });
        if (local.hasAnchor && local.hasNeighbor) view = local;
      }
    }
    if (!view) {
      reads.full++;
      const nodes = await readAx('Accessibility.getFullAXTree', {});
      verified = await verify(frame);
      guardDocument();
      view = prepareAx(nodes ?? [], projection);
      if (!view.rows.length && !within && !args.interactiveOnly) view = null;
    }
  }
  if (!view) {
    reads.text++;
    const result = await cdp('Runtime.evaluate', {
      expression: "document.body ? document.body.innerText : ''", returnByValue: true,
    });
    verified = await verify(frame);
    guardDocument();
    if (result?.exceptionDetails || typeof result?.result?.value !== 'string') {
      throw new ChromeBridgeError('ACTION_FAILED', 'Could not read page text.');
    }
    view = prepareText(result.result.value);
  }
  // No awaits after the final document check. Session-wide refs are
  // allocated only for delivered lines, including on a continuation.
  checked();
  const token = randomUUID();
  const page = renderPage(view, {
    maxNodes: settings.snapshotMaxNodes, maxChars, startRef: state.nextRef,
    offset: continuation?.offset ?? 0, cursor: token,
  });
  const { tab } = verified;
  const snapshotId = randomUUID();
  state.nextRef += page.elementCount;
  entry.snapshotVersion++;
  entry.snapshotId = snapshotId;
  entry.retirement = null;
  entry.loaderId = frame.loaderId;
  entry.refs = page.refs;
  entry.previous = page.previous;
  entry.url = tab.url;
  entry.title = tab.title;
  cachePage(state, entry, page.nextOffset == null ? null : {
    token, version: entry.snapshotVersion, offset: page.nextOffset, view,
    expires: continuation?.expires ?? Date.now() + CURSOR_TTL,
  });
  return {
    ok: true, snapshotId, tabId, url: tab.url, title: tab.title, mode: view.mode,
    text: page.text, truncated: page.truncated, truncatedBy: page.truncatedBy ?? null,
    elementCount: page.elementCount, cursor: page.cursor ?? null, reads,
    continued: Boolean(continuation), diff: Boolean(page.diff),
    partial: Boolean(continuation || view.partial || view.scope?.interactiveOnly || view.scope?.within || view.diff),
  };

  async function readAx(method, params) {
    try {
      return (await cdp(method, params))?.nodes;
    } catch (error) {
      checked();
      if (['CANCELLED', 'CONNECTION_LOST', 'STALE_REF', 'STALE_STATE', 'TAB_NOT_FOUND',
        'POLICY_BLOCKED', 'SITE_NOT_AUTHORIZED', 'TIMEOUT'].includes(error?.code)) throw error;
      // A browser may not expose an accessibility tree for this target.
      return null;
    }
  }
}
