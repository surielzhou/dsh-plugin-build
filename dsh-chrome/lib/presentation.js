/**
 * Small, replayable presentation metadata for tool/result records.
 * These projections are persisted in session.v4.jsonl.zstd (data.meta) and
 * are not sent to the model, so L3 assertions can read browser state without
 * relying on the tool's verbose text content.
 */

function tabMeta(tab) {
  if (!tab || typeof tab !== 'object') return null;
  return {
    tabId: tab.tabId ?? null,
    windowId: tab.windowId ?? null,
    active: Boolean(tab.active),
    pinned: Boolean(tab.pinned),
    discarded: Boolean(tab.discarded),
    groupId: tab.groupId ?? null,
    url: tab.url ?? '',
    title: tab.title ?? '',
  };
}

export function snapshotPresentationMeta(_args, value) {
  return {
    tabId: value?.tabId ?? null,
    url: value?.url ?? null,
    title: value?.title ?? null,
    mode: value?.mode ?? null,
    truncated: Boolean(value?.truncated),
    truncatedBy: value?.truncatedBy ?? null,
    elementCount: value?.elementCount ?? null,
    snapshotId: value?.snapshotId ?? null,
    ...(value?.settleState && { settleState: value.settleState }),
    ...(value?.hints && { hints: value.hints }),
    ...(value?.timing && {timing:value.timing}),
    ...(value?.reads && {
      reads: value.reads, characters: value.text.length, continued: value.continued,
      partial: value.partial, diff: value.diff,
      ...(value.cursor && { nextCursor: value.cursor }),
    }),
  };
}

// Only the status and scope leave the host. No input, AX labels or object ids.
export function actionVerification(args, value, goals = [], metConditions) {
  if (!value.plan && value.resultKnown !== false) {
    if (value.batch) {
      for (const [i,item] of value.batch.items.entries()) {
        if (['verified','skipped'].includes(item.status)) goals.push({step:i+1,scope:'checked'});
      }
    } else if (value.fields) {
      for (const [i,item] of value.fields.entries()) {
        if (item.status === 'completed') goals.push({step:1,field:i+1,scope:'value'});
      }
    } else if (value.verified) {
      const scope = value.editor ? 'document' : value.localRange ? 'range' :
        ['select','choose'].includes(args.action) ? 'selection' :
        ['selectText','focus'].includes(args.action) ? args.action : 'value';
      goals.push({step:1,scope});
    }
  }
  const beforeNavigation = ['navigate','reload','back','forward'].includes(args.steps?.at(-1)?.action);
  const conditions = metConditions ?? (value.settled || value.matched ? [1] : []);
  return { goals, ...(conditions.length && {conditions}),
    at:beforeNavigation ? 'beforeNavigation' : value.pressedEnter ? 'beforeEnter' : 'readback',
    state: goals.length ? 'verified' : 'unknown', outcome:'unknown' };
}

export function actPresentationMeta(_args, value) {
  return {
    tabId: value?.tabId ?? null,
    action: value?.action ?? null,
    ...(value?.observation && { observation: snapshotPresentationMeta(null, value.observation) }),
    ...(value?.settled && { settled: true }),
    ...(value?.delivery && { delivery: value.delivery }),
    ...(value?.readyWaitMs !== undefined && {readyWaitMs:value.readyWaitMs}),
    ...(value?.finalVerified && { finalVerified: true }),
    ...(value?.verification && { verification:value.verification }),
    ...(value?.observationError && { observationError:value.observationError }),
    ...(value?.parts && {parts:value.parts}),
    ...(value?.verified === true && { verified: true }),
    ...(value?.autoObserved === true && { autoObserved: true }),
    ...((value?.editorVerified || (value?.verified && value?.editor)) && { editorVerified: true }),
    ...(value?.navigated && { navigated: true }),
    ...(value?.resultKnown === false && { resultKnown: false }),
    ...(value?.batch && { batch: value.batch }),
    url: value?.url ?? null,
    title: value?.title ?? null,
    refsInvalidated: Boolean(value?.refsInvalidated),
    originAuthorizationRequired: value?.originAuthorizationRequired ?? null,
    originBlocked: Boolean(value?.originBlocked),
  };
}

export function tabsPresentationMeta(args, value) {
  const tabs = Array.isArray(value?.tabs) ? value.tabs.map((tab) => ({ ...tabMeta(tab), owned: Boolean(tab.owned) })) : null;
  return {
    action: typeof args?.action === 'string' ? args.action : null,
    ...(Number.isInteger(value?.tabId) ? { tabId: value.tabId } : {}),
    ...(value?.refsInvalidated === true ? { refsInvalidated: true } : {}),
    ...(value?.invalidatedSnapshotId && { invalidatedSnapshotId: value.invalidatedSnapshotId }),
    tabs,
    tab: tabMeta(value?.tab),
    count: tabs ? tabs.length : null,
    groupId: value?.groupId ?? null,
  };
}

export function downloadPresentationMeta(args, value) {
  const downloads = Array.isArray(value?.downloads)
    ? value.downloads.slice(0, 50).map((item) => ({ filename: item.filename ?? null, bytes: item.bytes ?? null, modifiedAt: item.modifiedAt ?? null }))
    : null;
  return {
    action: value?.action ?? (typeof args?.action === 'string' ? args.action : null),
    downloadDirectory: value?.downloadDirectory ?? null,
    id: value?.id ?? null,
    filename: value?.filename ?? null,
    bytes: value?.bytes ?? null,
    moved: Boolean(value?.moved),
    browserRecordMayBeStale: Boolean(value?.browserRecordMayBeStale),
    count: value?.count ?? (downloads ? downloads.length : null),
    downloads,
  };
}

export function screenshotPresentationMeta(_args, value) {
  return {
    tabId: value?.tabId ?? null,
    url: value?.url ?? null,
    title: value?.title ?? null,
    width: value?.width ?? null,
    height: value?.height ?? null,
    fullPage: Boolean(value?.fullPage),
    ...(value?.viewId && { interactive: true, cssWidth: value.cssWidth, cssHeight: value.cssHeight }),
  };
}
