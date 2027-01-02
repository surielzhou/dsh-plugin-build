/** Build an observation off to the side. No tab or ref state changes on a failed read. */
import { hash, randomUUID } from 'node:crypto';
import { prepareAx, prepareText, renderPage } from './snapshot.js';
import { ChromeBridgeError } from './errors.js';
import { settleSpa } from './settle.js';

const CURSOR_TTL = 60000;
const SESSION_BYTES = 4 * 1024 * 1024;

// Keep short-lived reasons only. No references, frozen content, or tokens
// survive eviction, and no other session can query the history.
const expired = new WeakMap();
const reasons = {
  consumed: 'already used; follow the latest cursor',
  replaced: 'a newer snapshot replaced the frozen view',
  reclaimed: 'the tab was claimed again',
  invalidated: 'the snapshot was invalidated',
  document: 'the document or URL changed',
  timeout: 'the 60 second lifetime from the first page elapsed',
  evicted: 'the session cache limit was reached',
  tab: 'the cursor belongs to another tab',
  unknown: 'no matching continuation in this session',
};

export function expireContinuation(entry, reason) {
  const page = entry.continuation;
  if (!page) return;
  entry.continuation = null;
  const now = Date.now();
  const history = page.history;
  if (!history) return;
  if (history.size >= 32) history.delete(history.keys().next().value);
  history.set(hash('sha256', page.token), {
    reason: page.expires <= now ? 'timeout' : reason, until: now + CURSOR_TTL,
  });
}

function checkCursor(state, entry, cache, token, frame) {
  let reason;
  if (!cache || cache.token !== token) {
    const record = expired.get(state)?.get(hash('sha256',token));
    reason = record?.until > Date.now() ? record.reason : 'unknown';
    for (const tab of state.tabs.values()) if (tab.continuation?.token === token) reason = 'tab';
  } else if (cache.expires <= Date.now()) reason = 'timeout';
  else if (cache.version !== entry.snapshotVersion) reason = 'invalidated';
  else if (!entry.loaderId || entry.loaderId !== frame.loaderId ||
      entry.url !== frame.url + (frame.urlFragment ?? '')) reason = 'document';
  if (!reason) return;
  if (cache?.token === token) expireContinuation(entry, reason);
  throw new ChromeBridgeError('STALE_STATE', 'Cannot continue: ' + reasons[reason] +
    '. Use the current cursor or take a fresh, focused chrome_snapshot.');
}

// One frozen view per tab. Entries, unlike refs, are never copied to a replacement claim.
function cachePage(state, entry, page) {
  entry.continuation = page;
  if (!page) return;
  if (!expired.has(state)) expired.set(state, new Map());
  page.history = expired.get(state);
  let bytes = page.view.bytes;
  const others = [];
  for (const tab of state.tabs.values()) {
    if (tab === entry || !tab.continuation) continue;
    if (tab.continuation.expires <= Date.now()) expireContinuation(tab, 'timeout');
    else {
      bytes += tab.continuation.view.bytes;
      others.push(tab);
    }
  }
  for (const tab of others.sort((a, b) => a.continuation.expires - b.continuation.expires)) {
    if (bytes <= SESSION_BYTES) break;
    bytes -= tab.continuation.view.bytes;
    expireContinuation(tab, 'evicted');
  }
}

export function validateSnapshot(args) {
  if (args.mode !== undefined && !['ax','text'].includes(args.mode)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Use ax or text for snapshot mode.');
  }
  if (args.cursor !== undefined && (typeof args.cursor !== 'string' || !args.cursor
    || args.mode !== undefined || args.within !== undefined || args.interactiveOnly !== undefined)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Use cursor alone with optional tabId and maxChars.');
  }
  if (args.mode === 'text' && (args.within !== undefined || args.interactiveOnly)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'within and interactiveOnly require AX mode.');
  }
}

export async function observePage({ state, entry, binding, args, verify, retire, signal, settings, baseline, canBatch }) {
  const { tabId } = entry;
  const reads = { full: 0, partial: 0, text: 0 };
  const timing = {settleMs:0,fullMs:0,partialMs:0,textMs:0};
  const maxChars = Math.max(500, Math.min(Number.isFinite(args.maxChars) ? args.maxChars : settings.snapshotMaxChars, 30000));
  const checked = () => {
    binding.checkVersion();
    if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Observation cancelled.');
  };
  const diff = args.observe === 'diff';
  const cdp = async (method, params, local = false) => {
    checked();
    // A speculative AX read should not consume the navigation timeout.
    const hint = method === 'DOM.describeNode';
    const timeoutMs = hint ? Math.min(350,settings.actionTimeoutMs) :
      diff ? Math.min(settings.actionTimeoutMs, local ? 1500 : 5000) : settings.actionTimeoutMs;
    const start = performance.now();
    try {
      const response = await binding.send('cdp', { tabId, method, params }, { timeoutMs, signal });
      return response?.result;
    } catch (error) {
      checked();
      if (hint && ['TIMEOUT','CDP_COMMAND_FAILED'].includes(error?.code)) return null;
      if (error?.code !== 'TIMEOUT' || !diff) throw error;
      if (!local) throw new ChromeBridgeError('TIMEOUT', `Post-action ${method} timed out. Check the page with chrome_snapshot.`);
      reads.partialTimeout = method;
      return null; // Revalidate the document and grant before the single full read below.
    } finally {
      const elapsed = Math.round(performance.now()-start);
      if (hint) timing.hintMs = elapsed;
      else timing[local ? 'partialMs' : method==='Runtime.evaluate' ? 'textMs' : 'fullMs'] += elapsed;
    }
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
      expireContinuation(entry, 'document');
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
  const prior = diff && baseline?.loaderId === frame.loaderId && baseline.url === first.tab.url ? baseline : null;
  let settle;
  if (baseline?.settle) {
    const start = performance.now();
    settle = await settleSpa({binding, tabId, url: first.tab.url, signal, timeoutMs: settings.actionTimeoutMs,
      dispatchedAt: baseline.dispatchedAt, verifiedEdit: !!prior?.verifiedEdit});
    timing.settleMs = Math.round(performance.now()-start);
    checked();
    verified = await verify(frame);
    guardDocument();
    if (settle === 'changed') throw new ChromeBridgeError('STALE_STATE', 'Document changed while observing the action.');
  }
  let view;
  if (args.cursor) {
    checkCursor(state, entry, continuation, args.cursor, frame);
    view = continuation.view;
  } else if (args.mode !== 'text') {
    const projection = {
      maxNodes: settings.snapshotMaxNodes, maxChars,
      interactiveOnly: args.interactiveOnly, within: within ?? prior?.previous?.scope.within,
      previous: prior?.previous, diff, anchor: prior?.anchor,
    };
    // For a labeled field the immediate parent may only contain that
    // one field. Query the nearest known group to recover its siblings.
    // A flat partial tree cannot prove membership in an explicit container.
    if (prior?.anchor && projection.within == null && settle !== 'widen' && settle !== 'busy') {
      reads.partial++;
      const nodes = prior.groupId
        ? await readAx('Accessibility.queryAXTree', { backendNodeId: prior.groupId })
        : await readAx('Accessibility.getPartialAXTree', { backendNodeId: prior.anchor, fetchRelatives: true });
      verified = await verify(frame);
      guardDocument();
      if (nodes?.length) {
        const local = prepareAx(nodes, { ...projection, partial: true, groupId: prior.groupId,
          batch: !!canBatch?.(verified.tab.url) });
        if (local.hasAnchor && local.hasNeighbor) view = local;
      }
    }
    if (!view) {
      reads.full++;
      const nodes = await readAx('Accessibility.getFullAXTree', {});
      verified = await verify(frame);
      guardDocument();
      view = prepareAx(nodes ?? [], { ...projection, batch: !!canBatch?.(verified.tab.url) });
      if (!view.rows.length && view.scope.within == null && !view.scope.interactiveOnly) view = null;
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
  // A collapsed button alone says nothing about panel ownership. Check
  // just its declared relation, never read the contents of a hidden panel.
  // pinPanel rechecks the actual owner, target and uniqueness at execution.
  if (!continuation && view.mode === 'ax' && canBatch?.(verified.tab.url)) {
    const triggers = view.rows.filter(row => row.disclosure);
    if (triggers.length === 1 && view.rows.length <= settings.snapshotMaxNodes && !view.overflow) {
      const row = triggers[0];
      const {node} = await cdp('DOM.describeNode', {backendNodeId:row.backendDOMNodeId, depth:0}) ?? {};
      verified = await verify(frame);
      guardDocument();
      const attributes = new Map();
      for (let i=0; i<node?.attributes?.length; i+=2) attributes.set(node.attributes[i],node.attributes[i+1]);
      const controls = attributes.get('aria-controls'), owns = attributes.get('aria-owns');
      const id = controls || owns;
      row.disclosure = node?.backendNodeId === row.backendDOMNodeId && !!id && !/\s/.test(id)
        && (!controls || !owns || controls === owns) && attributes.get('aria-expanded') !== 'true'
        && !attributes.has('disabled') && attributes.get('aria-disabled') !== 'true';
    }
  }
  // No awaits after the final document check. Session-wide refs are
  // allocated only for delivered lines, including on a continuation.
  checked();
  binding.checkPublication();
  const token = randomUUID();
  const page = renderPage(view, {
    maxNodes: settings.snapshotMaxNodes, maxChars, startRef: state.nextRef,
    offset: continuation?.offset ?? 0, cursor: token,
    hints: !continuation && !!canBatch?.(verified.tab.url),
  });
  if (settle === 'busy' && view.mode === 'ax') {
    page.text = '[DOM was still updating or quiet could not be confirmed. Check state before another write.]\n' + page.text;
  }
  const { tab } = verified;
  const snapshotId = randomUUID();
  expireContinuation(entry, continuation ? 'consumed' : 'replaced');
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
    ...(page.hints.length && {hints:page.hints}),
    elementCount: page.elementCount, cursor: page.cursor ?? null, reads, timing,
    ...(['quiet','widen','busy'].includes(settle) && {settleState:settle}),
    continued: Boolean(continuation), diff: Boolean(page.diff),
    partial: Boolean(continuation || view.partial || view.scope?.interactiveOnly || view.scope?.within || view.diff),
  };

  async function readAx(method, params) {
    try {
      return (await cdp(method, params, method !== 'Accessibility.getFullAXTree'))?.nodes;
    } catch (error) {
      checked();
      if (['CANCELLED', 'CONNECTION_LOST', 'STALE_REF', 'STALE_STATE', 'TAB_NOT_FOUND',
        'POLICY_BLOCKED', 'SITE_NOT_AUTHORIZED', 'TIMEOUT'].includes(error?.code)) throw error;
      // A browser may not expose an accessibility tree for this target.
      return null;
    }
  }
}
