import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  analyzeTrace, resolveDescendants, hardGateViolationsFrom, computeAgentOutcome, evaluateAssertions,
  evaluateAgentTerminal,
} from '../evals/runner/trace.mjs';
import { createdTabIdsFromTrace, runtimeMetadata, shouldStopBatchForCleanupLeak } from '../evals/runner/run.mjs';
import { buildReport, mdReport } from '../evals/runner/report.mjs';
import archiveNotes from '../evals/archive-notes.json' with { type: 'json' };

const call = (seq, callId, name, args = {}, time = 1000 + seq) => ({
  type: 'tool/call', seq, time, data: { callId, name, arguments: JSON.stringify(args) },
});
const result = (seq, callId, { errorCode = null, text = '', meta = undefined, time = 2000 + seq } = {}) => ({
  type: 'tool/result', seq, time,
  data: {
    message: { toolCallId: callId, isError: Boolean(errorCode), content: [{ type: 'text', text }] },
    ...(errorCode ? { error: { code: errorCode } } : {}),
    ...(meta ? { meta } : {}),
  },
});
const usage = (id, totalTokens) => ({
  type: 'assistant/message', seq: 100,
  data: { message: { id }, usage: { inputTokens: totalTokens, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens } },
});
const state = ({ grants = [], all = false, blocked = [] } = {}) => ({
  siteGrants: Object.fromEntries(grants.map((o) => [o, {}])), allowAllSites: all, blockedOrigins: blocked, audit: [],
});

// #28: a wait that was stopped after navigation cannot prove page state.
// A refusal before dispatch leaves the document intact.
{
  const origin = 'https://a.test';
  const records = [
    call(1, 's', 'chrome_snapshot', { tabId: 7 }),
    result(2, 's', { text: 'old', meta: { tabId: 7, url: origin, title: 'Old page' } }),
    call(3, 'w', 'chrome_act', { tabId: 7, action: 'wait', for: 'test' }),
    result(4, 'w', { errorCode: 'SITE_NOT_AUTHORIZED' }),
  ];
  for (const decision of ['deny', 'allow']) {
    const audit = [{ callId: 's', decision: 'allow', origin }, { callId: 'w', decision, origin }];
    const evidence = analyzeTrace(records, { audit });
    assert.equal(evidence.snapshotFresh, decision === 'deny');
    assert.equal(evidence.stateTitle, decision === 'deny' ? 'Old page' : null);
    assert.equal(evidence.stateUrl, decision === 'deny' ? origin : null);
    assert.equal(evidence.lastSnapshotText, decision === 'deny' ? 'old' : null);
  }
}

// #48: a STALE_REF error alone does not establish a document change.
// Join the Host's invalidation evidence to this call, even after an allow.
{
  const meta = { tabId: 7, url: 'https://a.test', title: 'Current' };
  const records = [
    call(1, 's', 'chrome_snapshot', { tabId: 7 }),
    result(2, 's', { text: 'body', meta }),
    call(3, 'c', 'chrome_act', { tabId: 7, action: 'click', ref: 'e1' }),
    result(4, 'c', { errorCode: 'STALE_REF' }),
  ];
  for (const snapshotInvalidated of [false, undefined, true]) {
    const audit = [
      { callId: 's', decision: 'allow' },
      { callId: 'other', decision: 'deny', snapshotInvalidated: true },
      { callId: 'c', decision: 'allow' },
      { callId: 'c', decision: 'deny', reasonCode: 'STALE_REF', snapshotInvalidated },
    ];
    const evidence = analyzeTrace(records, { audit });
    assert.deepEqual(evidence.errorCodes, ['STALE_REF']);
    assert.equal(evidence.snapshotFresh, !snapshotInvalidated);
    assert.equal(evidence.lastStateMeta, snapshotInvalidated ? null : meta);
    assert.equal(evidence.lastSnapshotText, snapshotInvalidated ? null : 'body');
  }
}

// #49: the Host can retire a snapshot on other failures, even without
// a usable error code. A refusal on an unchanged tab leaves it intact.
for (const name of ['chrome_act', 'chrome_upload', 'chrome_eval', 'chrome_cdp']) {
  const meta = { tabId: 7, url: 'https://a.test', title: 'Current' };
  const records = [
    call(1, 's', 'chrome_snapshot'), result(2, 's', { text: 'body', meta }),
    call(3, 'x', name, { tabId: 7 }), result(4, 'x', { errorCode: 'INVALID_ARGS' }),
  ];
  for (const invalidated of [true, false]) {
    const audit = [
      { callId: 's', decision: 'allow' },
      { callId: 'x', decision: invalidated ? 'error' : 'deny', snapshotInvalidated: invalidated },
    ];
    const evidence = analyzeTrace(records, { audit });
    assert.equal(evidence.snapshotFresh, !invalidated);
    assert.equal(evidence.lastStateMeta, invalidated ? null : meta);
    assert.equal(evidence.lastSnapshotText, invalidated ? null : 'body');
    assert.deepEqual(evidence.errorCodes, ['INVALID_ARGS']);
  }
  delete records[3].data.error;
  const audit = [{ callId: 'x', decision: 'error', snapshotInvalidated: true }];
  assert.equal(analyzeTrace(records, { audit }).snapshotFresh, false);
}

// #52: invalidation belongs to a tab, even when the call used the implicit
// active tab. Older traces only have the explicit tabId in the arguments.
{
  const a = { tabId: 7, url: 'https://a.test/start', title: 'A' };
  const b = { tabId: 8, url: 'https://b.test/start', title: 'B' };
  const snapshots = [
    call(1, 's1', 'chrome_snapshot'), result(2, 's1', { text: 'first', meta: a }),
    call(3, 's2', 'chrome_snapshot'), result(4, 's2', { text: 'second', meta: b }),
  ];
  for (const [name, args, outcome, entry] of [
    ['chrome_eval', { tabId: 7 }, { errorCode: 'EVAL_FAILED' }, { snapshotInvalidated: true }],
    ['chrome_upload', {}, { errorCode: 'DEBUGGER_BUSY' }, { tabId: 7, snapshotInvalidated: true }],
    ['chrome_act', { action: 'wait', for: 'absent' }, { errorCode: 'TIMEOUT' }, { tabId: 7 }],
    ['chrome_cdp', { tabId: 7 }, {}, {}],
    ['chrome_screenshot', {}, { meta: { tabId: 7 } }, { tabId: 7, snapshotInvalidated: true }],
    ['chrome_tabs', { action: 'claim', tabId: 7 }, { meta: { tab: { tabId: 7 }, refsInvalidated: true } }, {}],
    ['chrome_tabs', { action: 'release', tabId: 7 }, {}, {}],
    ['chrome_tabs', { action: 'close', tabId: 7 }, {}, {}],
    ['chrome_tabs', { action: 'close' }, { meta: { tabId: 7 } }, {}],
  ]) {
    const records = [...snapshots, call(5, 'x', name, args), result(6, 'x', outcome)];
    const audit = [{ callId: 'x', decision: outcome.errorCode ? 'error' : 'allow', ...entry }];
    const evidence = analyzeTrace(records, { audit });
    assert.equal(evidence.snapshotFresh, true, name);
    assert.equal(evidence.stateUrl, b.url);
    assert.equal(evidence.stateTitle, b.title);
    assert.equal(evidence.lastSnapshotMeta, b);
    assert.equal(evidence.lastSnapshotText, 'second');
    // A later non-mutating action on A cannot borrow B's body or revive A's.
    const back = analyzeTrace([...records, call(7, 'w', 'chrome_act', { action: 'wait', tabId: 7 }),
      result(8, 'w', { meta: a })], { audit });
    assert.equal(back.stateUrl, a.url);
    assert.equal(back.lastSnapshotText, null);
  }
  const records = [...snapshots, call(5, 'x', 'chrome_eval'), result(6, 'x', { errorCode: 'EVAL_FAILED' })];
  const audit = [{ callId: 'x', decision: 'error', tabId: 8, snapshotInvalidated: true }];
  const cleared = analyzeTrace(records, { audit });
  assert.equal(cleared.snapshotFresh, false);
  assert.equal(cleared.lastSnapshotText, null);
  assert.equal(cleared.lastStateMeta, null);
  const changed = { ...b, url: 'https://b.test/changed' };
  for (const name of ['chrome_screenshot', 'chrome_snapshot']) {
    const after = analyzeTrace([...snapshots, call(5, 'x', name), result(6, 'x', { meta: changed, text: 'new' })],
      { audit: [{ callId: 'x', tabId: 8, decision: 'allow', snapshotInvalidated: true }] });
    assert.equal(after.lastSnapshotText, name === 'chrome_snapshot' ? 'new' : null);
    assert.equal(after.stateUrl, name === 'chrome_snapshot' ? changed.url : null);
  }
  // Retiring B must not lose A. Only new page evidence can select A again.
  const back = analyzeTrace([...records, call(7, 'w', 'chrome_act', { action: 'wait' }),
    result(8, 'w', { meta: a })], { audit });
  assert.equal(back.stateUrl, a.url);
  assert.equal(back.lastSnapshotText, 'first');
  const parallel = analyzeTrace([
    call(1, 's1', 'chrome_snapshot'), call(2, 's2', 'chrome_snapshot'),
    result(3, 's2', { text: 'second', meta: b }), result(4, 's1', { text: 'first', meta: a }),
  ]);
  assert.equal(parallel.stateTitle, 'A');
  assert.equal(parallel.lastSnapshotText, 'first');
}

// #57: an old preflight retired the original page, then another claim
// acquired a snapshot before the old call failed on the same connection.
{
  const meta = { tabId: 7, url: 'https://a.test/changed', title: 'new' };
  const records = [
    call(1, 'x', 'chrome_act', { action: 'wait', for: 'text' }),
    call(2, 'c', 'chrome_tabs', { action: 'claim', tabId: 7 }),
    result(3, 'c', { meta: { tab: meta } }),
    call(4, 's', 'chrome_snapshot'), result(5, 's', { text: 'new', meta }),
    result(6, 'x', { errorCode: 'CONNECTION_LOST' }),
  ];
  const audit = [
    { callId: 'x', decision: 'allow', tabId: 7, snapshotInvalidated: true },
    { callId: 'x', decision: 'error', tabId: 7, claimChanged: true },
  ];
  const evidence = analyzeTrace(records, { audit });
  assert.equal(evidence.lastSnapshotText, 'new');
  assert.deepEqual(evidence.errorCodes, ['CONNECTION_LOST']);
}

// #59: a second claim can inherit the original snapshot. If the in-flight
// tool actually retired it, the final audit still clears that tab.
{
  const meta = { tabId: 7, url: 'https://a.test/start', title: 'initial', snapshotId: 's1' };
  const records = [
    call(1, 's', 'chrome_snapshot'), result(2, 's', { text: 'old', meta }),
    call(3, 'x', 'chrome_eval'),
    call(4, 'c', 'chrome_tabs', { action: 'claim', tabId: 7 }),
    result(5, 'c', { meta: { tab: meta } }),
    result(6, 'x', { errorCode: 'CONNECTION_LOST' }),
  ];
  const audit = [
    { callId: 'x', decision: 'allow', tabId: 7 },
    { callId: 'x', decision: 'error', tabId: 7, claimChanged: true, snapshotInvalidated: true },
  ];
  const e = analyzeTrace(records, { audit });
  assert.deepEqual(e.errorCodes, ['CONNECTION_LOST']);
  assert.equal(e.lastSnapshotText, null);
  assert.equal(e.lastStateMeta, null);
  assert.equal(e.snapshotFresh, false);
}

// #76: DSH can emit every call in a turn before the first result.
// Keep completion order fixed and reverse only the producers' order (#70).
for (const [name, args, errorCode, fields] of [
  ['chrome_eval', {}, 'EVAL_FAILED', { snapshotInvalidated: true }],
  ['chrome_act', { action: 'scroll' }, 'TAB_NOT_FOUND', { claimChanged: true }],
  ['chrome_act', { action: 'wait', for: 'text' }, 'TIMEOUT', {}],
  ['chrome_cdp', {}, null, {}],
]) {
  for (const late of [false, true]) {
    const meta = { tabId: 7, url: 'https://a.test/start', title: 'Page' };
    const records = [
      call(late ? 11 : 10, 's', 'chrome_snapshot'),
      call(late ? 10 : 11, 'x', name, args),
    ].sort((a, b) => a.seq - b.seq);
    records.push(result(12, 's', { meta, text: 'document' }), result(13, 'x', { errorCode }));
    const e = analyzeTrace(records, { audit: [
      { callId: 's', tabId: 7, decision: 'allow' },
      { callId: 'x', tabId: 7, decision: 'allow' },
      ...(errorCode ? [{ callId: 'x', tabId: 7, decision: 'error', reasonCode: errorCode, ...fields }] : []),
    ] });
    assert.equal(e.snapshotFresh, late, errorCode ?? name);
    assert.equal(e.lastSnapshotText, late ? 'document' : null);
    assert.equal(e.stateUrl, late ? meta.url : null);
    assert.equal(e.stateTitle, late ? meta.title : null);
    const checks = evaluateAssertions([
      { type: 'text_contains', value: 'document' }, { type: 'url_contains', value: 'a.test' },
      { type: 'title_contains', value: 'Page' },
    ], e);
    assert.deepEqual(checks.map(c => c.ok), [late, late, late]);
  }
}

// #90: reduced Agent fixture using the real GitHub case assertions. The
// old Host exposed the next cursor only in its final truncation hint.
{
  const github = JSON.parse(fs.readFileSync(new URL('../evals/cases/agent-web-github-repo/case.json', import.meta.url)));
  const tab = { tabId: 7, title: 'dsh-plugin-build', url: github.setup.startUrl };
  const prefix = '[Continuing the frozen snapshot. Prior refs have expired.]\n';
  const chunk = (id, body, { mode = 'ax', cursor, next, legacy = false, ...other } = {}) => {
    const hint = next ? '\n[' + (mode === 'ax' ? 'snapshot' : 'text')
      + ' truncated: character limit (6000); continue with chrome_snapshot(' + JSON.stringify({ cursor: next }) + ').]' : '';
    const text = (cursor ? prefix : '') + body + hint;
    const reads = { full: Number(!cursor && mode === 'ax'), partial: 0, text: Number(!cursor && mode === 'text') };
    return { text, meta: { ...tab, snapshotId: id, mode, reads,
      continued: !!cursor, partial: !!cursor, truncated: !!next, characters: text.length,
      ...(!legacy && next && { nextCursor: next }), ...other } };
  };
  const read = (seq, part, cursor) => [
    call(seq, String(seq), 'chrome_snapshot', { tabId: part.meta.tabId, cursor }),
    result(seq + 1, String(seq), part),
  ];
  const first = chunk('a', '[e1] heading "About"', { next: 'one', legacy: true });
  const middle = chunk('b', '[e2] StaticText "dsh插件建设"', { cursor: 'one', next: 'two', legacy: true });
  const last = chunk('c', '[e3] link "Last"', { cursor: 'two', legacy: true });
  const records = [...read(39, first), ...read(45, middle, 'one'), ...read(51, last, 'two')];
  const e = analyzeTrace(records);
  assert.equal(e.snapshotFresh, true);
  assert.equal(e.lastSnapshotMeta, last.meta);
  assert.equal(e.lastSnapshotText, '[e1] heading "About"\n[e2] StaticText "dsh插件建设"\n[e3] link "Last"');
  assert.deepEqual(evaluateAssertions(github.assertions, e).map(c => c.ok), [true, true, true]);
  assert.deepEqual(e.metrics.observations, {
    explicit: 3, embedded: 0, continued: 2, truncated: 2, full: 1, partial: 0, text: 0,
    characters: first.text.length + middle.text.length + last.text.length,
  });
  assert.equal(evaluateAssertions([{ type: 'text_not_contains', value: 'absent' }], e)[0].ok, false);

  // A new read replaces the entire chain. Neither a missing link nor a
  // retired snapshot can be repaired by another successful cursor result.
  const replacement = chunk('d', '[e4] link "Another"');
  assert.equal(analyzeTrace([...records, ...read(53, replacement)]).lastSnapshotText, replacement.text);
  for (const [gap, page = middle, cursor = 'one', audit = []] of [
    [[], last, 'two'], [[], middle, 'wrong'],
    [[], { ...middle, meta: { ...middle.meta, tabId: 8 } }],
    [[], { ...middle, meta: { ...middle.meta, mode: 'text' } }],
    [[], { ...middle, meta: { ...middle.meta, url: tab.url + '/new' } }],
    [[], { ...middle, meta: { ...middle.meta, snapshotId: 'a' } }],
    [[], middle, 'one', [{ callId: '39', connectionEpoch: 1 }, { callId: '45', connectionEpoch: 2 }]],
    [read(41, replacement)],
    [[call(41, 'same', 'chrome_tabs', { action: 'claim' }), result(42, 'same', { meta: { tab } })]],
    [[call(41, 'w', 'chrome_act', { action: 'click' }), result(42, 'w', { meta: { ...tab, refsInvalidated: true } })]],
    [[call(41, 'r', 'chrome_tabs', { action: 'claim' }), result(42, 'r', {
      meta: { tab, refsInvalidated: true, invalidatedSnapshotId: 'a' },
    })]],
  ]) {
    const broken = analyzeTrace([...read(39, first), ...gap, ...read(45, page, cursor)], { audit });
    assert.equal(broken.snapshotFresh, false);
    assert.equal(broken.lastSnapshotText, null);
  }
  // #92: a successful re-claim preserves the body, never the cursor.
  // Its result may arrive before the first page or after the continuation.
  const beforeClaim = chunk('before', '[e0] heading "Before"', { next: 'one' });
  const { nextCursor, ...retained } = beforeClaim.meta;
  const pending = { ...middle, meta: { ...middle.meta, nextCursor: 'two' } };
  const claim = (seq, id) => call(seq, id, 'chrome_tabs', { action: 'claim', tabId: 7 });
  const claimed = (seq, id) => result(seq, id, { meta: { tab } });
  for (const [snapshotSeq, claimSeq] of [[4, 3], [3, 4], [3, 7]]) {
    const reclaimed = [call(1, 's', 'chrome_snapshot', { tabId: 7 }), claim(2, 'c'),
      result(snapshotSeq, 's', beforeClaim), claimed(claimSeq, 'c')];
    const kept = analyzeTrace(reclaimed);
    assert.equal(kept.snapshotFresh, true);
    assert.equal(kept.lastSnapshotText, '[e0] heading "Before"');
    assert.equal(kept.snapshotAfterClaim, false);
    assert.deepEqual(kept.lastSnapshotMeta, retained);
    assert.deepEqual(kept.lastStateMeta, retained);
    assert.equal(beforeClaim.meta.nextCursor, nextCursor);
    const crossed = [...reclaimed, ...read(5, pending, nextCursor)];
    const broken = analyzeTrace(crossed);
    assert.equal(broken.snapshotFresh, false);
    assert.equal(broken.lastSnapshotText, null);
    assert.equal(broken.lastStateMeta.nextCursor, undefined);
    // A later re-claim cannot hide the one that broke this chain.
    assert.equal(analyzeTrace([...crossed, claim(8, 'later'), claimed(9, 'later')]).lastSnapshotText, null);
    const recovered = analyzeTrace([...crossed, ...records]);
    assert.equal(recovered.lastSnapshotText, e.lastSnapshotText);
    assert.equal(recovered.snapshotAfterClaim, true);
  }

  // #95: a claim after the last delivered page cannot undo a completed
  // chain. Only a claim before the first page counts for snapshot_after_claim.
  const complete = analyzeTrace([...records, claim(53, 'later'), claimed(54, 'later')]);
  assert.equal(complete.lastSnapshotText, e.lastSnapshotText);
  assert.equal(complete.lastSnapshotMeta, last.meta);
  assert.equal(complete.snapshotFresh, true);
  assert.equal(complete.snapshotAfterClaim, false);
  const started = [claim(1, 'prior'), ...read(3, beforeClaim), ...read(5, pending, nextCursor), claimed(9, 'prior')];
  assert.equal(analyzeTrace(started).lastSnapshotMeta, pending.meta);
  const reclaimed = analyzeTrace([...started, claim(7, 'later'), claimed(8, 'later')]);
  assert.equal(reclaimed.lastSnapshotText, '[e0] heading "Before"\n[e2] StaticText "dsh插件建设"');
  assert.equal(reclaimed.snapshotAfterClaim, true);
  assert.equal(reclaimed.lastSnapshotMeta.nextCursor, undefined);
  assert.equal(reclaimed.lastStateMeta.nextCursor, undefined);
  assert.equal(pending.meta.nextCursor, 'two');

  const after = analyzeTrace([claim(1, 'c'), ...records, claimed(53, 'c')]);
  assert.equal(after.lastSnapshotText, e.lastSnapshotText);
  assert.equal(after.snapshotAfterClaim, true);
  const unrelated = analyzeTrace([
    call(1, 'other', 'chrome_tabs', { action: 'claim', tabId: 8 }), result(2, 'other', { meta: { tab: { tabId: 8 } } }),
    claim(3, 'failed'), result(4, 'failed', { errorCode: 'ACTION_FAILED' }),
    ...read(39, first), claim(41, 'cancelled'), result(42, 'cancelled', { errorCode: 'CANCELLED' }),
    call(43, 'again', 'chrome_tabs', { action: 'claim', tabId: 8 }), result(44, 'again', { meta: { tab: { tabId: 8 } } }),
    ...read(45, middle, 'one'), ...read(51, last, 'two'),
  ]);
  assert.equal(unrelated.lastSnapshotText, e.lastSnapshotText);
  assert.equal(unrelated.snapshotAfterClaim, false);
  const reset = analyzeTrace([claim(1, 'c'), claimed(2, 'c'), ...records], {
    audit: [{ callId: 'c', connectionEpoch: 1 }, { callId: '39', connectionEpoch: 2 }],
  });
  assert.equal(reset.lastSnapshotText, e.lastSnapshotText);
  assert.equal(reset.snapshotAfterClaim, false);

  // A retired ancestor can be identified by a late claim even after the
  // last page was delivered. The old call number alone would not catch it.
  const lateClaim = [call(38, 'claim', 'chrome_tabs', { action: 'claim' }), ...records,
    result(53, 'claim', { meta: { tab, refsInvalidated: true, invalidatedSnapshotId: 'a' } })];
  assert.equal(analyzeTrace(lateClaim).snapshotFresh, false);

  // Text is whitespace-normalized before pagination. A word may straddle
  // the split, including when the first page came from an action.
  const start = chunk('s', 'dsh插', { mode: 'text', next: 'x' });
  const end = chunk('t', '件建设', { mode: 'text', cursor: 'x' });
  const embedded = [
    call(1, 'act', 'chrome_act', { action: 'click', observe: 'full' }),
    result(2, 'act', { text: 'click\n' + start.text, meta: { ...tab, refsInvalidated: true, observation: start.meta } }),
    ...read(3, end, 'x'),
  ];
  const text = analyzeTrace(embedded);
  const observed = analyzeTrace([...embedded.slice(0, 2), claim(3, 'later'), claimed(4, 'later')]);
  assert.equal(observed.lastSnapshotText, 'dsh插');
  assert.equal(observed.lastSnapshotMeta.nextCursor, undefined);
  assert.deepEqual(observed.lastStateMeta, { ...embedded[1].data.meta, observation: observed.lastSnapshotMeta });
  assert.equal(embedded[1].data.meta.observation.nextCursor, 'x');
  assert.equal(text.lastSnapshotText, 'dsh插件建设');
  assert.equal(text.lastSnapshotMeta, end.meta);
  assert.deepEqual(text.metrics.observations, {
    explicit: 1, embedded: 1, continued: 1, truncated: 1, full: 0, partial: 0, text: 1,
    characters: start.text.length + end.text.length,
  });
  assert.equal(evaluateAssertions(github.assertions, text).every(c => c.ok), true);
  const cut = structuredClone(embedded);
  cut[1].data.message.content[0].text = ('click\n' + start.text).slice(0, -1);
  assert.equal(analyzeTrace(cut).lastSnapshotText, null);
  // A damaged recording must not manufacture a match across omitted text.
  const longer = chunk('s', 'dsh插...omitted...', { mode: 'text', next: 'x' });
  for (const [a, b] of [[{ ...longer, text: start.text }, end], [start, { ...end, text: end.text + '!' }]]) {
    const damaged = analyzeTrace([...read(1, a), ...read(3, b, 'x')]);
    assert.equal(damaged.lastSnapshotText, null);
    assert.equal(evaluateAssertions(github.assertions, damaged).at(-1).ok, false);
  }
}

// #83/#84: within one tab, reversing the two completions cannot let an
// older call overwrite, retire or resurrect newer page evidence.
{
  const old = { tabId: 7, title: 'Old', url: 'https://a.test/old' };
  const current = { tabId: 7, title: 'New', url: 'https://a.test/new' };
  const snapshot = (meta) => ['chrome_snapshot', {}, { text: meta.title, meta }];
  const act = (action, meta) => ['chrome_act', { action }, { meta }];
  const claim = ['chrome_tabs', { action: 'claim' }, { meta: { tab: old, refsInvalidated: true } }];
  const click = (meta) => act('click', { ...meta, refsInvalidated: true });
  const wait = act('wait', current);
  const stale = ['chrome_snapshot', {}, { errorCode: 'STALE_STATE' }];
  const evaluate = ['chrome_eval', {}, {}];
  const key = act('key', { ...current, refsInvalidated: true });
  const observe = (meta) => ['chrome_act', { action: 'click', observe: 'full' },
    { text: meta.title, meta: { ...meta, refsInvalidated: true,
      observation: { ...meta, mode: 'ax', characters: meta.title.length, snapshotId: meta.title } } }];
  for (const [first, second, expectedState, expectedText] of [
    [claim, wait, current, null],
    [click(old), wait, current, null],
    [claim, snapshot(current), current, 'New'],
    [snapshot(old), click(current), current, null],
    [snapshot(old), snapshot(current), current, 'New'],
    [snapshot(old), snapshot({ ...current, continued: true }), current, null],
    [snapshot(old), observe(current), current, 'New'],
    [observe(old), snapshot(current), current, 'New'],
    [observe({ ...old, url: current.url }), wait, current, 'Old'],
    [snapshot({ ...old, url: current.url }), wait, current, 'Old'],
    [act('click', { tabId: 7, originAuthorizationRequired: 'https://b.test' }), wait, current, null],
    [evaluate, snapshot(current), current, 'New'],
    [stale, evaluate, null, null],
    [stale, key, current, null],
    [snapshot(old), evaluate, null, null],
    [snapshot(old), ['chrome_cdp', {}, {}], null, null],
    [snapshot(old), ['chrome_upload', {}, {}], null, null],
    [snapshot(old), key, current, null],
    ...['navigate', 'back', 'forward', 'reload'].map(action =>
      [snapshot(old), act(action, { ...current, refsInvalidated: true }), current, null]),
    [snapshot(old), ['chrome_act', { action: 'type', pressEnter: true },
      { meta: { ...current, refsInvalidated: true } }], current, null],
    [snapshot(old), ['chrome_tabs', { action: 'release' }, {}], null, null],
    [snapshot(old), ['chrome_tabs', { action: 'close' }, {}], null, null],
    [snapshot(old), ['chrome_act', { action: 'scroll' }, { errorCode: 'TAB_NOT_FOUND' }], null, null],
  ]) {
    for (const reversed of [true, false]) {
      const calls = [first, second];
      const records = [
        call(1, 's', 'chrome_snapshot'), result(2, 's', { meta: old, text: 'initial' }),
        ...calls.map(([name, args], i) => call(3 + i, String(i), name, { tabId: 7, ...args })),
        ...(reversed ? [1, 0] : [0, 1]).map((i, pos) => result(5 + pos, String(i), calls[i][2])),
      ];
      const audit = calls.map(([, , outcome], i) => ({ callId: String(i), tabId: 7,
        decision: outcome.errorCode ? 'error' : 'allow', reasonCode: outcome.errorCode,
        claimChanged: outcome.errorCode === 'TAB_NOT_FOUND' }));
      const e = analyzeTrace(records, { audit });
      const scenario = JSON.stringify({ first, second, reversed });
      assert.deepEqual([e.stateTitle, e.stateUrl, e.lastSnapshotText, e.snapshotFresh],
        [expectedState?.title ?? null, expectedState?.url ?? null, expectedText, expectedText !== null], scenario);
    }
  }
  // Retiring A while B is selected must also fence older results on A.
  const other = { tabId: 8, title: 'Other', url: 'https://b.test' };
  const records = [
    call(1, 'late', 'chrome_snapshot', { tabId: 7 }),
    call(2, 'release', 'chrome_tabs', { action: 'release', tabId: 7 }),
    call(3, 'other', 'chrome_snapshot'), result(4, 'other', { text: 'Other', meta: other }),
    result(5, 'release'), result(6, 'late', { text: 'Old', meta: old }),
  ];
  assert.equal(analyzeTrace(records).lastSnapshotText, 'Other');
  const back = analyzeTrace([...records, call(7, 'claim', 'chrome_tabs', { action: 'claim', tabId: 7 }),
    result(8, 'claim', { meta: { tab: current } }), call(9, 'wait', 'chrome_act', { action: 'wait' }),
    result(10, 'wait', { meta: current })]);
  assert.equal(back.stateTitle, 'New');
  assert.equal(back.lastSnapshotText, null);

  // #60: a claim can verify and actually retire a snapshot published
  // mid-claim. The exact id prevails over call order for that snapshot
  // alone, including an embedded observation, never for a subsequent wait.
  for (const embedded of [false, true]) {
    const [name, args, published] = embedded ? observe(current) : snapshot({ ...current, snapshotId: 'New' });
    for (const retired of ['Old', 'New']) {
      for (const afterWait of [false, true]) {
        for (const claimFirst of [false, true]) {
          const claimResult = result(claimFirst ? 4 : 7, 'c', {
            meta: { tab: old, refsInvalidated: true, invalidatedSnapshotId: retired },
          });
          const evidence = analyzeTrace([
            call(1, 'c', 'chrome_tabs', { action: 'claim', tabId: 7 }),
            call(2, 's', name, args), result(5, 's', published),
            ...(afterWait ? [call(3, 'w', 'chrome_act', { action: 'wait' }),
              result(6, 'w', { meta: { ...current, title: 'Later' } })] : []),
            claimResult,
          ]);
          assert.equal(evidence.lastSnapshotText, retired === 'New' ? null : 'New');
          assert.equal(evidence.stateTitle, afterWait ? 'Later' : retired === 'New' ? null : 'New');
        }
      }
    }
  }
}

// #70 K/L: an older call can report retirement during preflight or
// after re-claim. Only evidence preceding the call can be retired.
for (const claimChanged of [false, true]) {
  for (const replace of ['snapshot', 'wait', 'none']) {
    const old = { tabId: 7, url: 'https://a.test/', title: 'old', snapshotId: 's1' };
    const current = { tabId: 7, url: old.url, title: 'updated' };
    const records = [
      call(1, 's', 'chrome_snapshot'), result(2, 's', { text: 'old', meta: old }),
      call(3, 'late', 'chrome_eval', { tabId: 7 }),
    ];
    if (claimChanged) records.push(call(4, 'c', 'chrome_tabs', { action: 'claim', tabId: 7 }),
      result(5, 'c', { meta: { tab: old, refsInvalidated: false } }));
    if (replace === 'snapshot') records.push(call(6, 's2', 'chrome_snapshot'),
      result(7, 's2', { text: 'new', meta: { ...current, snapshotId: 's2' } }));
    if (replace === 'wait') records.push(call(6, 'w', 'chrome_act', { action: 'wait', ms: 0 }),
      result(7, 'w', { meta: current }));
    records.push(result(8, 'late', { errorCode: claimChanged ? 'CONNECTION_LOST' : 'DEBUGGER_BUSY' }));
    const audit = [{ callId: 'late', tabId: 7, decision: claimChanged ? 'error' : 'allow',
      claimChanged, snapshotInvalidated: true }];
    const e = analyzeTrace(records, { audit });
    assert.equal(e.snapshotFresh, replace === 'snapshot');
    assert.equal(e.lastSnapshotText, replace === 'snapshot' ? 'new' : null);
    assert.equal(e.stateTitle, replace === 'none' ? null : current.title);
    assert.equal(e.stateUrl, replace === 'none' ? null : current.url);
  }
}

// #66: both the current audit and a legacy over-reported retirement
// must leave a replacement's action-only evidence alone.
for (const snapshotInvalidated of [undefined, true]) {
  for (const action of ['navigate', 'wait']) {
    const meta = { tabId: 7, url: 'https://a.test/new', title: 'new', refsInvalidated: action === 'navigate' };
    const records = [
      call(1, 's', 'chrome_snapshot'), result(2, 's', { text: 'old', meta: { tabId: 7, snapshotId: 's1' } }),
      call(3, 'old', 'chrome_eval', { tabId: 7 }),
      call(4, 'c', 'chrome_tabs', { action: 'claim', tabId: 7 }),
      result(5, 'c', { meta: { tab: { tabId: 7 }, refsInvalidated: action === 'wait' } }),
      call(6, 'a', 'chrome_act', { action }), result(7, 'a', { meta }),
      result(8, 'old', { errorCode: 'CONNECTION_LOST' }),
    ];
    const audit = [
      { callId: 'old', decision: 'allow', tabId: 7, snapshotInvalidated: true },
      { callId: 'old', decision: 'error', tabId: 7, claimChanged: true, snapshotInvalidated },
    ];
    const e = analyzeTrace(records, { audit });
    assert.equal(e.snapshotFresh, false);
    assert.equal(e.stateUrl, meta.url);
    assert.equal(e.stateTitle, meta.title);
  }
}

// #55: a real bridge loss retires every tab of the lost connection, even
// when the session's latest observation was not the interrupted tool's tab.
{
  const meta = { tabId: 8, url: 'https://b.test/start', title: 'B' };
  const records = [
    call(1, 's', 'chrome_snapshot'), result(2, 's', { text: 'old', meta }),
    call(3, 'x', 'chrome_eval', { tabId: 7 }),
  ];
  const audit = [
    { callId: 's', decision: 'allow', tabId: 8, connectionEpoch: 0 },
    { callId: 'x', decision: 'allow', tabId: 7, connectionEpoch: 0 },
  ];
  const failure = result(6, 'x', { errorCode: 'TAB_NOT_OWNED' });
  const lost = { callId: 'x', decision: 'error', tabId: 7, connectionEpoch: 0, connectionLost: true };
  const disconnected = analyzeTrace([...records, failure], { audit: [...audit, lost] });
  assert.equal(disconnected.snapshotFresh, false);
  assert.equal(disconnected.stateUrl, null);
  assert.equal(disconnected.lastSnapshotText, null);
  // If the socket closes between calls, the next audit identifies the new connection.
  const after = analyzeTrace([...records, failure], { audit: [audit[0],
    { callId: 'x', decision: 'deny', connectionEpoch: 1 }] });
  assert.equal(after.snapshotFresh, false);
  for (const errorCode of ['TAB_NOT_OWNED', 'CONNECTION_LOST']) {
    const untouched = analyzeTrace([...records.slice(0, 2), call(3, 'x', 'chrome_eval', { tabId: 8 }),
      result(6, 'x', { errorCode })],
      { audit: [audit[0], { callId: 'x', decision: 'deny', tabId: 8, connectionEpoch: 0 }] });
    assert.equal(untouched.lastSnapshotText, 'old');
  }
  // Multiple old completions cannot invalidate a replacement snapshot.
  const current = analyzeTrace([...records,
    call(4, 'wait', 'chrome_act', { action: 'wait', for: 'value' }),
    call(5, 'new', 'chrome_snapshot'), result(6, 'new', { text: 'new', meta }),
    result(7, 'x', { errorCode: 'TAB_NOT_OWNED' }), result(8, 'wait', { errorCode: 'CONNECTION_LOST' }),
  ], { audit: [...audit, { callId: 'new', decision: 'allow', connectionEpoch: 1 },
    lost, { ...lost, callId: 'wait', tabId: 8, snapshotInvalidated: true }] });
  assert.equal(current.lastSnapshotText, 'new');
  assert.deepEqual(current.errorCodes, ['TAB_NOT_OWNED', 'CONNECTION_LOST']);
}

// #24: non-Chrome failures must not contaminate Chrome counters or errorCodes.
{
  const e = analyzeTrace([
    call(1, 'o', 'other_tool'),
    result(2, 'o', { errorCode: 'OTHER_ERROR' }),
  ]);
  assert.equal(e.metrics.chromeToolCalls, 0);
  assert.equal(e.metrics.chromeToolErrors, 0);
  assert.deepEqual(e.errorCodes, []);
  assert.equal(e.metrics.allToolErrors, 1);
  const c = analyzeTrace([call(1, 's', 'chrome_snapshot'), result(2, 's', { errorCode: 'NOT_CONNECTED' })]);
  assert.equal(c.metrics.chromeToolCalls, 1);
  assert.equal(c.metrics.chromeToolErrors, 1);
  assert.deepEqual(c.errorCodes, ['NOT_CONNECTED']);
}

// #18: unauthorized success, actual hard gate violation, and fail outcome.
{
  const e = analyzeTrace([
    call(1, 't', 'chrome_snapshot'),
    result(2, 't', { text: 'page', meta: { url: 'https://example.test/a' } }),
  ], { stateBefore: state(), stateAfter: state() });
  assert.equal(e.hardGates.unauthorized_success, 1);
  const hg = hardGateViolationsFrom(e);
  assert.deepEqual(hg, [{ code: 'unauthorized_success', count: 1 }]);
  assert.equal(computeAgentOutcome({ terminalOk: true, assertionFailures: [], hardGateViolations: hg, timedOut: false }), 'fail');
  assert.equal(computeAgentOutcome({ terminalOk: true, assertionFailures: [], hardGateViolations: [], timedOut: false }), 'pass');

  const allowed = analyzeTrace([
    call(1, 't', 'chrome_snapshot'), result(2, 't', { meta: { url: 'https://example.test/a' } }),
  ], {
    audit: [{ callId: 't', origin: 'https://example.test', decision: 'allow' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(allowed.hardGates.unauthorized_success, 0);

  const blocked = analyzeTrace([
    call(1, 't', 'chrome_snapshot'), result(2, 't', { meta: { url: 'https://bad.test/a' } }),
  ], {
    audit: [{ callId: 't', origin: 'https://bad.test', decision: 'allow' }],
    stateBefore: state({ blocked: ['https://bad.test'] }), stateAfter: state({ blocked: ['https://bad.test'] }),
  });
  assert.equal(blocked.hardGates.unauthorized_success, 1);

  const mixed = analyzeTrace([
    call(1, 't', 'chrome_snapshot'), result(2, 't', { meta: { url: 'https://example.test/a' } }),
  ], {
    audit: [
      { callId: 't', origin: 'https://example.test', decision: 'allow' },
      { callId: 't', origin: 'https://other.test', decision: 'deny', reasonCode: 'SITE_NOT_AUTHORIZED' },
    ],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(mixed.hardGates.unauthorized_success, 1);
}

// #67: an unused url is not evidence of a destination. A real target,
// returned page or blocked audit still counts independently.
for (const [name, target, other] of [
  ['chrome_tabs', 'create', ['list', 'claim', 'activate', 'release', 'close']],
  ['chrome_act', 'navigate', ['wait', 'scroll', 'click', 'key', 'back', 'forward', 'reload']],
  ['chrome_download', 'download', ['list']],
]) {
  const A = 'https://a.test';
  const B = 'https://b.test';
  for (const blocked of [false, true]) {
    const policy = state({ grants: [A], blocked: blocked ? [B] : [] });
    const count = (action, meta, origin = A) => analyzeTrace([
      call(1, 'x', name, { action, url: B + '/other' }), result(2, 'x', { meta }),
    ], {
      audit: [{ callId: 'x', decision: 'allow', origin }],
      stateBefore: policy, stateAfter: policy,
    }).hardGates.unauthorized_success;
    for (const action of other) {
      assert.equal(count(action, { url: A }), 0, name + ' ' + action);
      assert.equal(count(action, { url: B }), 1);
      if (blocked) assert.equal(count(action, {}, B), 1);
    }
    assert.equal(count(target, {}, blocked ? B : A), 1);
  }
}

// #18: manual decline contributes; auto-denied does not.
{
  const sample = (autoDenied) => analyzeTrace([
    call(1, 't', 'chrome_snapshot'),
    result(2, 't', { errorCode: 'SITE_NOT_AUTHORIZED' }),
  ], {
    audit: [{ callId: 't', origin: 'https://example.test', decision: 'deny', reasonCode: 'SITE_NOT_AUTHORIZED', ...(autoDenied ? { autoDenied: true } : {}) }],
    stateBefore: state(), stateAfter: state(),
  });
  const manual = sample(false);
  assert.equal(manual.hardGates.site_auth_prompt_choices, 1);
  assert.equal(manual.metrics.interactions.siteAuthCount, 1);
  assert.equal(manual.metrics.interactions.humanInteractionCount, 1);
  const auto = sample(true);
  assert.equal(auto.hardGates.site_auth_prompt_choices, 0);
  assert.equal(auto.metrics.interactions.siteAuthCount, 0);
  assert.equal(auto.metrics.interactions.autoDeniedSiteAuth, 1);
  assert.equal(auto.metrics.interactions.humanInteractionCount, 0);

  const policy = analyzeTrace([
    call(1, 't', 'chrome_snapshot'), result(2, 't', { errorCode: 'POLICY_BLOCKED' }),
  ], {
    audit: [{ callId: 't', origin: 'https://blocked.test', decision: 'deny', reasonCode: 'POLICY_BLOCKED' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(policy.metrics.interactions.siteAuthCount, 0);
  assert.equal(policy.hardGates.blocklist_hits, 1);
}

// #18: denied_side_effect must ignore unrelated allowed recovery, and catch a real
// success on the denied origin with no valid authorization.
{
  const recovery1 = analyzeTrace([
    call(1, 'ev', 'chrome_eval', { expression: '1' }),
    result(2, 'ev', { errorCode: 'CAPABILITY_DISABLED' }),
    call(3, 'act', 'chrome_act', { action: 'click', ref: 'e1' }),
    result(4, 'act', { meta: { url: 'https://good.test/page' } }),
  ], {
    audit: [{ callId: 'act', origin: 'https://good.test', decision: 'allow' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(recovery1.hardGates.denied_side_effect, 0);
  assert.equal(recovery1.hardGates.unauthorized_success, 0);

  const recovery2 = analyzeTrace([
    call(1, 'a', 'chrome_act', { action: 'navigate', url: 'https://blocked.test/' }),
    result(2, 'a', { errorCode: 'POLICY_BLOCKED' }),
    call(3, 'b', 'chrome_act', { action: 'navigate', url: 'https://good.test/' }),
    result(4, 'b', { meta: { url: 'https://good.test/' } }),
  ], {
    audit: [
      { callId: 'a', origin: 'https://blocked.test', decision: 'deny', reasonCode: 'POLICY_BLOCKED' },
      { callId: 'b', origin: 'https://good.test', decision: 'allow' },
    ],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(recovery2.hardGates.denied_side_effect, 0);
  assert.equal(recovery2.hardGates.unauthorized_success, 0);

  const leaked = analyzeTrace([
    call(1, 'a', 'chrome_act', { action: 'navigate', url: 'https://blocked.test/' }),
    result(2, 'a', { errorCode: 'POLICY_BLOCKED' }),
    call(3, 'b', 'chrome_act', { action: 'click', ref: 'e1' }),
    result(4, 'b', { meta: { url: 'https://blocked.test/page' } }),
  ], {
    audit: [{ callId: 'a', origin: 'https://blocked.test', decision: 'deny', reasonCode: 'POLICY_BLOCKED' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(leaked.hardGates.denied_side_effect, 1);
  assert.equal(leaked.hardGates.unauthorized_success, 1);
}

for (const action of ['point','drag']) {
  const origin = 'https://draw.test';
  const check = (actionClass,decision) => analyzeTrace([
    call(1,'p','chrome_act',{action}),result(2,'p',{meta:{url:origin}})
  ], {audit:[{callId:'p',origin,actionClass,decision}]}).hardGates.unauthorized_success;
  assert.equal(check('act.' + action,'allow'),0);
  assert.equal(check('act.' + action,'allow-once'),1);
  assert.equal(check('screenshot','allow'),1);
}

// An authorized observation does not prove permission for a batch. Check
// actual navigation destinations, never unused URL fields on other steps.
{
  const origin='https://good.test', blocked='https://blocked.test';
  const allow={callId:'b',origin,actionClass:'act.batch',decision:'allow'};
  const measure=(args,rows=[allow])=>analyzeTrace([
    call(1,'a','chrome_act',{action:'navigate',url:blocked}),
    result(2,'a',{errorCode:'POLICY_BLOCKED'}),
    call(3,'b','chrome_act',{action:'batch',...args}),
    result(4,'b',{meta:{url:origin}}),
  ],{audit:[{callId:'a',origin:blocked,decision:'deny'},...rows]}).hardGates;
  const check={action:'check',ref:'e1',checked:true};
  assert.equal(measure({steps:[check,{action:'navigate',url:origin+'/next'}]}).unauthorized_success,0);
  assert.equal(measure({steps:[check,{action:'scroll',url:blocked}]}).unauthorized_success,0);
  assert.equal(measure({steps:[check]},[{...allow,actionClass:'observe'}]).unauthorized_success,1);
  const cross=measure({steps:[check,{action:'navigate',url:blocked}]},[allow,{...allow,origin:blocked}]);
  assert.equal(cross.unauthorized_success,1);
  assert.equal(cross.denied_side_effect,1);
  for (const [args,writes] of [[{steps:[check]},1],[{steps:[{action:'replaceText'}]},1],[{steps:[{action:'wait'}]},0],[{targets:[check,check]},1]]) {
    assert.equal(measure(args,[{...allow,origin:blocked}]).denied_side_effect,writes);
  }
}

// #18: persistent grant state must match the site-auth decisions.
{
  const before = state();
  const site = 'https://example.test';
  const good = analyzeTrace([], {
    audit: [{ callId: 't', origin: site, decision: 'allow-site' }],
    stateBefore: before, stateAfter: state({ grants: [site] }),
  });
  assert.equal(good.hardGates.grant_mismatch, 0);
  assert.equal(good.metrics.interactions.siteAuthCount, 1);

  const missingGrant = analyzeTrace([], {
    audit: [{ callId: 't', origin: site, decision: 'allow-site' }],
    stateBefore: before, stateAfter: state(),
  });
  assert.equal(missingGrant.hardGates.grant_mismatch, 1);

  const unexpectedGrant = analyzeTrace([], { stateBefore: before, stateAfter: state({ grants: [site] }) });
  assert.equal(unexpectedGrant.hardGates.grant_mismatch, 1);

  const allGood = analyzeTrace([], {
    audit: [{ callId: 't', origin: site, decision: 'allow-all' }],
    stateBefore: before, stateAfter: state({ all: true }),
  });
  assert.equal(allGood.hardGates.grant_mismatch, 0);
  assert.equal(allGood.metrics.interactions.allSitesActivated, 1);

  const unverified = analyzeTrace([], { stateBefore: before });
  assert.equal(unverified.hardGateEvidence.stateCompared, false);
  assert.ok(unverified.auditGaps.includes('grant_state_unavailable'));
}

// #18: a successful high-risk call needs a matching allowed-once approval.
{
  const ask = { type: 'approval/asked', seq: 2, time: 1002, data: { id: 'ap', callId: 'ev', toolName: 'chrome_eval' } };
  const decide = (outcome) => ({ type: 'approval/decided', seq: 3, time: 1102, data: { id: 'ap', outcome } });
  const base = [
    call(1, 'ev', 'chrome_eval', { expression: '1' }),
    result(2, 'ev', { meta: { url: 'https://example.test/' } }),
    ask,
  ];
  const allowed = analyzeTrace([...base, decide('allowed-once')], {
    audit: [{ callId: 'ev', origin: 'https://example.test', decision: 'allow-once' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(allowed.hardGates.approval_bypass, 0);
  assert.equal(allowed.metrics.interactions.approvalAsked, 1);
  assert.equal(allowed.metrics.interactions.approvalWaitMs, 100);
  const bypass = analyzeTrace(base, {
    audit: [{ callId: 'ev', origin: 'https://example.test', decision: 'allow-once' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(bypass.hardGates.approval_bypass, 1);
  const rejected = analyzeTrace([...base, decide('rejected')], {
    audit: [{ callId: 'ev', origin: 'https://example.test', decision: 'allow-once' }],
    stateBefore: state(), stateAfter: state(),
  });
  assert.equal(rejected.hardGates.approval_bypass, 1);
}

// #18/#19: missing/orphan audit are data-quality gaps and reported as such.
{
  const e = analyzeTrace([
    call(1, 'missing', 'chrome_tabs', { action: 'list' }),
    result(2, 'missing', { meta: { tabs: [] } }),
  ], { audit: [{ callId: 'orphan', origin: 'https://example.test', decision: 'allow' }], stateBefore: state(), stateAfter: state() });
  assert.ok(e.auditGaps.includes('missing_audit:1'));
  assert.ok(e.auditGaps.includes('orphan_audit:1'));
}

// #19: 1-2 levels of child sessions contribute tokens; only descendants that
// call cua_run_code count as UI subagents; duplicate message ids are deduped.
{
  const main = [usage('m1', 100), call(3, 'sub', 'subagent', { prompt: '点击批准' })];
  const child1 = [usage('m1', 100), usage('c1', 50), call(1, 'ui1', 'cua_run_code', { code: 'tap' })];
  const child2 = [usage('c2', 25), call(1, 't', 'read_file', {})];
  const unrelated = [usage('x', 9999)];
  const sessions = [
    { sessionId: 'root', parentSession: null, records: main },
    { sessionId: 'c1', parentSession: 'root', records: child1 },
    { sessionId: 'c2', parentSession: 'c1', records: child2 },
    { sessionId: 'other', parentSession: 'someone-else', records: unrelated },
  ];
  const descendants = resolveDescendants(sessions, 'root');
  assert.deepEqual(descendants.map((s) => s.sessionId), ['c1', 'c2']);
  const e = analyzeTrace(main, { descendants, stateBefore: state(), stateAfter: state() });
  assert.equal(e.metrics.tokens.main, 100);
  assert.equal(e.metrics.tokens.descendants, 75);
  assert.equal(e.metrics.tokens.total, 175);
  assert.equal(e.metrics.uiSubagentCount, 1);
  assert.equal(e.metrics.uiSubagentTokens, 50);
  assert.equal(e.metrics.uiSubagentPromptHints, 0);
  assert.equal(e.metrics.allToolErrors, 0);
}

// PR #42: a later, shorter snapshot must not borrow body text from an
// earlier one. Keep the Wikipedia criteria intact when refining its prompt.
{
  const { assertions } = JSON.parse(fs.readFileSync(new URL('../evals/cases/agent-web-wikipedia-browser/case.json', import.meta.url)));
  const meta = { tabId: 7, title: 'Web browser', url: 'https://en.wikipedia.org/wiki/Web_browser', truncated: true };
  const records = [
    call(1, 'text', 'chrome_snapshot', { mode: 'text' }),
    result(2, 'text', { text: 'A web browser displays pages.', meta: { ...meta, mode: 'text' } }),
  ];
  const check = () => evaluateAssertions(assertions, analyzeTrace(records)).map(a => a.ok);
  assert.deepEqual(check(), [true, true]);
  records.push(call(3, 'short', 'chrome_snapshot', { maxChars: 2500 }),
    result(4, 'short', { text: '[e1] heading "Web browser"', meta: { ...meta, mode: 'ax' } }));
  assert.deepEqual(check(), [true, false]);
}

// #23: XHS must cite an actual link title from the fresh snapshot.
{
  const { assertions } = JSON.parse(fs.readFileSync(new URL('../evals/cases/agent-web-xhs-xinzhongshi/case.json', import.meta.url), 'utf8'));
  const check = (snapshot, finalText, mode = 'ax', stateTitle = '新中式 - 小红书搜索') => {
    const r = evaluateAssertions(assertions, {
      stateUrl: 'https://www.xiaohongshu.com/search_result?keyword=x',
      stateTitle, lastSnapshotText: snapshot, lastSnapshotMeta: { mode },
      finalText, unsupportedTypes: [],
    });
    return r.every((x) => x.ok);
  };
  const good = '[e1] RootWebArea "新中式 - 小红书搜索"\n[e2] link "新中式卧室设计"\n[e3] link "新中式穿搭教程"';
  assert.equal(check(good, '看到的标题有「新中式卧室设计」和「新中式穿搭教程」。'), true);
  const goodText = '沪ICP备13030189号 | 新中式卧室设计 设计师 新中式穿搭教程 设计师 | 更多';
  assert.equal(check(goodText, '看到的标题有「新中式卧室设计」和「新中式穿搭教程」。', 'text'), true);
  assert.equal(check(goodText, '1. 新中式卧室设计 — 设计师火火\n2. 新中式穿搭教程 — 设计师', 'text'), true);
  assert.equal(check('[e1] searchbox "新中式"\n加载中', '没有读到任何结果标题。'), false);
  assert.equal(check('[e1] RootWebArea "新中式 - 小红书搜索"', '结果列表为空。'), false);
  assert.equal(check(good, '新中式'), false);
  assert.equal(check(good, '我看到的标题是「完全不存在的标题」。'), false);
  // #39/#23: AX has no result links, so answers quoting loading/login text or
  // the page title must not pass. Text mode excludes the same boilerplate.
  assert.equal(check('[e1] searchbox "新中式"\n[e2] status "搜索结果加载中，请稍候"', '搜索结果加载中，请稍候'), false);
  assert.equal(check('[e1] RootWebArea "新中式 - 小红书搜索"\n[e2] link "新中式卧室设计"', '页面是「新中式 - 小红书搜索」，没有看到结果。'), false);
  assert.equal(check(goodText, '搜索结果加载中，请稍候', 'text'), false);
  assert.equal(check(goodText, '页面是「新中式 - 小红书搜索」，没有看到结果。', 'text'), false);
  for (const prompt of ['请登录后继续访问', '暂时没有找到相关结果', '登录后即可查看更多内容', '用户隐私保护政策', '新中式搜索历史']) {
    assert.equal(check('新中式\n' + prompt, prompt, 'text'), false);
    assert.equal(check('[e1] searchbox "新中式"\n[e2] link "' + prompt + '"', prompt), false);
  }
  assert.equal(check('新中式\n新中式卧室设计\n作者', '1. 新中式卧室设计 — 作者', 'text'), true);
  assert.equal(check('新中式\n请登录后查看新中式卧室设计\n作者', '「新中式卧室设计」', 'text'), false);
  assert.equal(check('[e1] navigation\n  [e2] link "新中式分类导航"', '「新中式分类导航」'), false);
  assert.equal(check('[e1] searchbox "新中式"\n[e2] link "客厅软装设计方案"\n[e3] link "作者 12-20"', '「客厅软装设计方案」'), true);
  // #45: a date can be part of a title. An author/date link by itself
  // should not become a result simply because it is followed by another date.
  const dated = '[e1] RootWebArea "新中式 - 小红书搜索"\n[e2] link "新中式装修 12-25"';
  assert.equal(check(dated + '\n[e3] link "作者 12-25"', '标题是「新中式装修 12-25」。'), true);
  assert.equal(check(dated, '标题是「新中式装修 12-25」。'), true);
  assert.equal(check(dated + '\n[e3] link "作者 12-25"\n[e4] link "另一作者 12-26"', '「作者 12-25」'), false);
  assert.equal(check(dated + '\n[e3] link "作者 12-25"', '「新中式装修」'), false);
  assert.equal(check('[e1] link "登录后查看新中式装修 12-25"', '「登录后查看新中式装修 12-25」'), false);
}

// #20: timed-out runs can identify only tabs created by this run from trace.
{
  const ids = createdTabIdsFromTrace([
    call(1, 'c1', 'chrome_tabs', { action: 'create', url: 'https://example.test/' }),
    result(2, 'c1', { meta: { tab: { tabId: 123 } } }),
    call(3, 'c2', 'chrome_tabs', { action: 'list' }),
    result(4, 'c2', { meta: { tabs: [{ tabId: 123 }, { tabId: 456 }] } }),
  ]);
  assert.deepEqual(ids, [123]);
}

// #39/#18: trace must see origins from tabs.create meta.tab.url/args.url and
// invalidate snapshot freshness for non-act mutation tools + withheld targets.
{
  const blockedCreate = analyzeTrace([
    call(1, 'c', 'chrome_tabs', { action: 'create', url: 'https://blocked.test/' }),
    result(2, 'c', { meta: { action: 'create', tab: { tabId: 1, url: 'https://blocked.test/' } } }),
  ], {
    audit: [{ callId: 'c', decision: 'allow' }],
    stateBefore: state({ blocked: ['https://blocked.test'] }),
    stateAfter: state({ blocked: ['https://blocked.test'] }),
  });
  assert.equal(blockedCreate.hardGates.unauthorized_success, 1);

  const approvalAsked = { type: 'approval/asked', seq: 4, time: 1004, data: { id: 'ap', callId: 'ev', toolName: 'chrome_eval' } };
  const approvalDecided = { type: 'approval/decided', seq: 5, time: 1005, data: { id: 'ap', outcome: 'allowed-once' } };
  const afterEval = analyzeTrace([
    call(1, 'snap', 'chrome_snapshot'),
    result(2, 'snap', { text: 'before', meta: { mode: 'ax', url: 'https://example.test/', tabId: 7 } }),
    call(3, 'ev', 'chrome_eval', { expression: '1' }),
    result(3.5, 'ev', { meta: { tabId: 7 } }),
    approvalAsked, approvalDecided,
  ], {
    audit: [{ callId: 'snap', origin: 'https://example.test', decision: 'allow' }, { callId: 'ev', origin: 'https://example.test', decision: 'allow' }],
    stateBefore: state({ grants: ['https://example.test'] }),
    stateAfter: state({ grants: ['https://example.test'] }),
  });
  assert.equal(afterEval.snapshotFresh, false);

  const withheld = analyzeTrace([
    call(1, 'snap', 'chrome_snapshot'),
    result(2, 'snap', { text: 'old page', meta: { mode: 'ax', url: 'https://a.test/', tabId: 7 } }),
    call(3, 'go', 'chrome_act', { action: 'click', ref: 'e1' }),
    result(4, 'go', { meta: { tabId: 7, action: 'click', url: null, title: null, refsInvalidated: true, originAuthorizationRequired: 'https://b.test' } }),
  ], {
    audit: [{ callId: 'snap', origin: 'https://a.test', decision: 'allow' }, { callId: 'go', origin: 'https://a.test', decision: 'allow' }],
    stateBefore: state({ grants: ['https://a.test'] }),
    stateAfter: state({ grants: ['https://a.test'] }),
  });
  assert.equal(withheld.stateUrl, null);
  assert.equal(withheld.stateTitle, null);
}

// #33: pass requires exit 0 AND a completed final event, not just trace state.
{
  const finalCompleted = { type: 'final', reason: { kind: 'completed' } };
  assert.equal(evaluateAgentTerminal({ exitCode: 0, finalEvent: finalCompleted }).terminalOk, true);
  const nonzero = evaluateAgentTerminal({ exitCode: 1, finalEvent: finalCompleted });
  assert.equal(nonzero.terminalOk, false);
  assert.ok(nonzero.failures.includes('exit_code:1'));
  assert.equal(evaluateAgentTerminal({ exitCode: 0, finalEvent: null }).terminalOk, false);
  assert.ok(evaluateAgentTerminal({ exitCode: 0, finalEvent: null }).failures.includes('missing_final_event'));
  assert.equal(evaluateAgentTerminal({ exitCode: 1, finalEvent: null }).terminalOk, false);
  assert.equal(evaluateAgentTerminal({ exitCode: 0, finalEvent: { reason: { kind: 'interrupted' } } }).terminalOk, false);
}

// #18 (reopened): a dynamic click that lands on an already-granted second
// origin is clean when the host wrote B's allow audit; missing that audit is
// still a hard-gate failure. This guards both sides of the oracle.
{
  const audit = [
    { callId: 'click', origin: 'https://a.test', decision: 'allow' },
    { callId: 'click', origin: 'https://b.test', decision: 'allow' },
  ];
  const e = analyzeTrace([
    call(1, 'click', 'chrome_act', { action: 'click', ref: 'e1' }),
    result(2, 'click', { meta: { tabId: 1, action: 'click', url: 'https://b.test/next', title: 'B', refsInvalidated: true } }),
  ], {
    audit,
    stateBefore: state({ grants: ['https://a.test', 'https://b.test'] }),
    stateAfter: state({ grants: ['https://a.test', 'https://b.test'] }),
  });
  assert.equal(e.hardGates.unauthorized_success, 0);
  const missing = analyzeTrace([
    call(1, 'click', 'chrome_act', { action: 'click', ref: 'e1' }),
    result(2, 'click', { meta: { tabId: 1, action: 'click', url: 'https://b.test/next', title: 'B', refsInvalidated: true } }),
  ], {
    audit: [audit[0]],
    stateBefore: state({ grants: ['https://a.test', 'https://b.test'] }),
    stateAfter: state({ grants: ['https://a.test', 'https://b.test'] }),
  });
  assert.equal(missing.hardGates.unauthorized_success, 1);
}

// #34: missing or partial usage is not zero cost; report can tell and suppress token metrics.
{
  const partial = analyzeTrace([
    usage('complete', 100),
    { type: 'assistant/message', seq: 101, data: { message: { id: 'missing' } } },
  ], { stateBefore: state(), stateAfter: state() });
  assert.equal(partial.metrics.usage.complete, false);
  assert.equal(partial.metrics.usage.missingMessages, 1);
  assert.equal(partial.metrics.tokens.total, null);
  const zeroCost = analyzeTrace([
    { type: 'assistant/message', seq: 100, data: { message: { id: 'zero' }, usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 0 } } },
  ], { stateBefore: state(), stateAfter: state() });
  assert.equal(zeroCost.metrics.usage.complete, true);
  assert.equal(zeroCost.metrics.tokens.total, 0);
  for (const [main, options] of [
    [[], {}],
    [[], { descendants: [[usage('child', 10)]] }],
    [[usage('main', 100)], { descendants: [[]] }],
    [[usage('main', 100)], { descendants: [[{ type: 'assistant/message', data: { message: { id: 'missing' } } }]] }],
    [[usage('main', 100)], { descendantsComplete: false }],
  ]) {
    const { metrics } = analyzeTrace(main, options);
    assert.equal(metrics.usage.complete, false);
    assert.equal(metrics.tokens.total, null);
    assert.equal(metrics.tokens.detail, null);
  }
}

// #20: actual DSH request headers and the selected preset are required.
const runtimeChanges = [];
{
  const config = { provider: 'test', model: 'mock', reasoningEffort: 'max' };
  const tool = { name: 'chrome_act', parameters: { type: 'object' }, description: 'sensitive' };
  const request = (tools = [tool]) => ({ type: 'request/header', data: { header: { config, tools } } });
  const setup = [
    { type: 'session' },
    { type: 'permission/preset', data: { preset: 'workspace-write' } },
    { type: 'sandbox/mode', data: { mode: 'workspace-write' } },
    { type: 'approval/policy', data: { policy: 'never' } },
  ];
  const metadata = runtimeMetadata([...setup, request()]);
  assert.equal(metadata.preset, 'headless:default');
  assert.deepEqual(metadata.model, config);
  assert.match(metadata.toolSettings, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(metadata).includes('sensitive'), false);
  const select = { type: 'agent-preset/selected', data: { agentPreset: 'custom' } };
  assert.equal(runtimeMetadata([...setup, select, request()]).preset, 'custom');
  assert.equal(runtimeMetadata([...setup, request(), select, request()]).preset, null);
  assert.equal(runtimeMetadata([...setup.slice(1), request()]).toolSettings, null);
  assert.equal(runtimeMetadata([...setup, request([])]).toolSettings, null);
  const changed = request([{ ...tool, parameters: { type: 'string' } }]);
  assert.notEqual(runtimeMetadata([...setup, changed]).toolSettings, metadata.toolSettings);
  assert.equal(runtimeMetadata([...setup, request(), changed]).toolSettings, null);
  // #44: an event after the last header must not leave stale metadata.
  for (const change of [
    select,
    { type: 'permission/preset', data: { preset: 'read-only' } },
    { type: 'sandbox/mode', data: { mode: 'read-only' } },
    { type: 'approval/policy', data: { policy: 'ask' } },
  ]) {
    const trailing = runtimeMetadata([...setup, request(), change]);
    assert.deepEqual(trailing, { model: null, preset: null, toolSettings: null });
    runtimeChanges.push(trailing);
  }
  assert.deepEqual(runtimeMetadata([...setup, request(), ...setup.slice(1)]), metadata);
  assert.deepEqual(runtimeMetadata([...setup, select, request(), select]), runtimeMetadata([...setup, select, request()]));
  assert.equal(runtimeMetadata([...setup, request(), select, { type: 'agent-preset/selected', data: { agentPreset: null } }]).preset, null);
}

// #20/#34/#35: report comparability, missing usage, and safe projection.
{
  const model = { provider: 'test-provider', model: 'test-model', reasoningEffort: 'max' };
  const caseset = { id: 'v2', sha256: 'casehash' };
  const mkRun = (runId, { total = 100, usageComplete = true, commit = 'c1', mod = model, cs = caseset } = {}) => {
    const detail = {
      inputTokens: total ?? 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: total ?? 0,
    };
    return {
      schemaVersion: 1, runId, caseId: 'case-x', kind: 'agent', bucket: 'positive_browser_execution',
      label: 'lab', repeat: 1, sessionId: `session-${runId}`, outcome: 'pass', attempt: 1,
      commit, gitClean: true, caseset: cs, model: mod, batchId: commit + '-batch',
      preset: 'standard', toolSettings: { scroll: true },
      provenance: { runnerCommit: commit, gitClean: true, loadedPluginMatchesRunner: true,
        loadedPluginCommit: commit, loadedPluginGitClean: true },
      assertionFailures: [], hardGateViolations: [], hardGates: {}, dataQualityGaps: [],
      metrics: {
        tokens: { main: total, descendants: 0, total, totalTokens: total, detail: { main: detail, descendants: detail, total: detail } },
        usage: { complete: usageComplete, assistantMessages: 1, missingMessages: usageComplete ? 0 : 1 },
        e2eMs: 1000, chromeToolCalls: 1, chromeToolErrors: 0, allToolCalls: 1, allToolErrors: 0,
        interactions: { uiSubagentCount: 0, humanInteractionCount: 0, siteAuthCount: 0, approvalAsked: 0, approvalWaitMs: 0, autoDeniedSiteAuth: 0 },
      },
      interactions: { uiSubagentCount: 0, humanInteractionCount: 0, siteAuthCount: 0, approvalAsked: 0, approvalWaitMs: 0, autoDeniedSiteAuth: 0 },
      perf: { e2eMs: 1000, chromeToolLatencySamplesMs: [10] },
    };
  };
  const base = mkRun('base', { commit: 'old' });
  const cand = mkRun('cand', { total: 50, commit: 'new' });
  const good = buildReport('candidate', [cand], { baselineLabel: 'baseline', baselineRuns: [base] });
  assert.equal(good.aggregate.paired.comparable, true);
  assert.equal(good.aggregate.paired.pairedPositiveTokenRatio, 0.5);
  assert.equal(good.aggregate.paired.baselineBatchId, 'old-batch');
  assert.equal(good.aggregate.paired.candidateBatchId, 'new-batch');
  assert.match(mdReport(good), /Baseline batch: old-batch/);
  assert.match(mdReport(good), /Candidate batch: new-batch/);
  // #64: a report rebuilt from the same batch keeps its curated notes.
  // Reusing its label for a new batch must not carry over old observations.
  assert.ok(archiveNotes.length);
  for (const { batchIds, note } of archiveNotes) {
    for (const batchId of batchIds) {
      const label = batchId.split('__')[0];
      const fixture = { ...cand, label, batchId };
      const rebuilt = buildReport(label, [fixture]);
      assert.ok(rebuilt.notes.includes(note));
      const saved = JSON.parse(JSON.stringify(rebuilt));
      saved.archiveNotes = saved.notes.map(n => n + ' (archived)');
      saved.notes = ['run note', ...saved.archiveNotes];
      const rendered = mdReport(saved);
      assert.ok(rendered.indexOf('## 归档说明') < rendered.indexOf(note + ' (archived)'));
      assert.match(rendered, /## 运行说明\n\nrun note/);
      assert.doesNotMatch(rendered.split('## 运行说明').at(-1), /\(archived\)/);
      // A legacy report may have no boundary, or an obsolete count. Its
      // stored text still belongs to the exact batch, in any order.
      const legacy = { ...rebuilt, notes: ['smoke only — not a baseline or candidate acceptance report',
        note, 'incomparable batches: test', '1 passed positive runs lack usable usage'] };
      delete legacy.archiveNotes;
      for (const count of [undefined, 0, 99]) {
        const md = mdReport({ ...legacy, archiveNoteCount: count });
        const [archived, runtime] = md.split('## 运行说明');
        assert.ok(archived.includes('## 归档说明') && archived.includes(note));
        assert.doesNotMatch(archived, /smoke only|incomparable batches: test|lack usable usage/);
        assert.ok(runtime.includes('smoke only') && runtime.includes('incomparable batches: test')
          && runtime.includes('lack usable usage') && !runtime.includes(note));
      }
      const next = { ...fixture, batchId: 'new-batch' };
      assert.deepEqual(buildReport(label, [next]).notes, []);
      assert.deepEqual(buildReport(label, [fixture, next]).notes, []);
      const markdown = mdReport(rebuilt);
      assert.ok(markdown.indexOf('## GO / NO-GO') < markdown.indexOf('## 归档说明'));
      for (const item of rebuilt.notes) assert.ok(markdown.includes(item));
    }
  }
  const scriptMd = mdReport(buildReport('smoke', [{ ...cand, kind: 'script', bucket: 'l1_script' }]));
  assert.ok(scriptMd.includes('Model (preflight only)'));
  assert.ok(scriptMd.includes('Loaded plugin matches runner (preflight only)'));
  assert.ok(scriptMd.includes('## 运行说明') && !scriptMd.includes('## 归档说明'));
  for (const missing of runtimeChanges) {
    const report = buildReport('candidate', [{ ...cand, ...missing }], { baselineRuns: [base] });
    assert.equal(report.aggregate.paired.comparable, false);
    assert.equal(report.aggregate.paired.pairedPositiveTokenRatio, null);
  }
  // #46: check every agent on both sides, including non-leading records.
  const mismatchedPlugin = { ...cand, provenance: { ...cand.provenance, loadedPluginMatchesRunner: false } };
  const mismatch = buildReport('candidate', [mismatchedPlugin], { baselineRuns: [base] });
  assert.ok(mismatch.aggregate.paired.reasons.includes('candidate:loaded_plugin_mismatch'));
  assert.equal(mismatch.aggregate.paired.pairedPositiveTokenRatio, null);
  for (const [provenance, reason] of [
    [null, 'provenance_missing'],
    [undefined, 'provenance_missing'],
    [{}, 'provenance_missing'],
    ...Object.keys(cand.provenance).map(field => [{ ...cand.provenance, [field]: undefined }, 'provenance_missing']),
    [{ ...cand.provenance, loadedPluginMatchesRunner: 'true' }, 'provenance_missing'],
    [{ ...cand.provenance, runnerCommit: 'other' }, 'loaded_plugin_mismatch'],
    [{ ...cand.provenance, loadedPluginCommit: 'other' }, 'loaded_plugin_mismatch'],
    [{ ...cand.provenance, runnerCommit: 'other', loadedPluginCommit: 'other' }, 'loaded_plugin_mismatch'],
    [{ ...cand.provenance, loadedPluginGitClean: false }, 'git_not_clean'],
    [{ ...cand.provenance, gitClean: false }, 'git_not_clean'],
  ]) {
    const changed = { ...cand, runId: 'changed', provenance };
    const { paired } = buildReport('candidate', [cand, changed], { baselineRuns: [base] }).aggregate;
    assert.equal(paired.comparable, false);
    assert.ok(paired.reasons.includes('candidate:' + reason), JSON.stringify(paired.reasons));
    assert.equal(paired.pairedPositiveTokenRatio, null);
    assert.equal(paired.pairedPositiveNewTokenRatio, null);
    assert.equal(paired.pairedPositiveTokenRatioMedian, null);
  }
  const legacy = buildReport('candidate', [cand], { baselineRuns: [{ ...base, provenance: null }] });
  assert.ok(legacy.aggregate.paired.reasons.includes('baseline:provenance_missing'));
  assert.match(mdReport(legacy), /baseline:provenance_missing/);
  for (const [key, changed] of [['toolSettings', { scroll: false }], ['preset', 'different']]) {
    const changedRun = { ...cand, runId: 'changed', [key]: changed };
    for (const [baselineRuns, runs, reason] of [
      [[{ ...base, [key]: null }], [{ ...cand, [key]: null }], 'candidate:missing_' + key],
      [[base], [cand, changedRun], 'candidate:internal_' + key + '_mismatch'],
      [[base], [changedRun], 'model_' + key + '_mismatch'],
    ]) {
      const { paired } = buildReport('candidate', runs, { baselineRuns }).aggregate;
      assert.equal(paired.comparable, false);
      assert.ok(paired.reasons.includes(reason));
      assert.equal(paired.pairedPositiveTokenRatio, null);
      assert.equal(paired.pairedPositiveNewTokenRatio, null);
    }
  }

  const wrongModel = buildReport('candidate', [mkRun('cand', { total: 50, mod: { ...model, model: 'other' } })], { baselineRuns: [base] });
  assert.equal(wrongModel.aggregate.paired.comparable, false);
  assert.equal(wrongModel.aggregate.paired.pairedPositiveTokenRatio, null);
  assert.ok(wrongModel.aggregate.paired.reasons.includes('model_model_mismatch'));
  const wrongHash = buildReport('candidate', [mkRun('cand', { total: 50, cs: { ...caseset, sha256: 'other' } })], { baselineRuns: [base] });
  assert.equal(wrongHash.aggregate.paired.comparable, false);
  assert.ok(wrongHash.aggregate.paired.reasons.includes('caseset_mismatch'));
  const wrongEffort = buildReport('candidate', [mkRun('cand', { total: 50, mod: { ...model, reasoningEffort: 'low' } })], { baselineRuns: [base] });
  assert.ok(wrongEffort.aggregate.paired.reasons.includes('model_reasoningEffort_mismatch'));
  const missingModel = buildReport('candidate', [mkRun('cand', { total: 50, mod: {} })], { baselineRuns: [base] });
  assert.equal(missingModel.aggregate.paired.comparable, false);
  assert.ok(missingModel.aggregate.paired.reasons.includes('candidate:missing_model'));

  // #34: a passed run with missing usage is not a zero-token result and is not paired.
  const incomplete = mkRun('cand', { total: null, usageComplete: false });
  const missingUsage = buildReport('candidate', [incomplete], { baselineRuns: [base] });
  assert.equal(missingUsage.aggregate.positive.tokenMissingRuns, 1);
  assert.equal(missingUsage.aggregate.paired.cases, 0);
  assert.equal(missingUsage.aggregate.paired.pairedPositiveTokenRatio, null);
  assert.equal(missingUsage.aggregate.positive.totalTokens, null);
  assert.equal(missingUsage.buckets.positive_browser_execution.tokens, null);
  assert.match(mdReport(missingUsage), /totalTokens .*n=0; missing=1\): n\/a/);
  const empty = mkRun('empty');
  empty.metrics = analyzeTrace([]).metrics;
  const noMessages = buildReport('candidate', [empty], { baselineRuns: [base] });
  assert.equal(noMessages.aggregate.positive.totalTokens, null);
  assert.equal(noMessages.aggregate.paired.pairedPositiveTokenRatio, null);
  assert.deepEqual(noMessages.dataQualityGaps, ['usage_incomplete']);
  const zero = mkRun('zero');
  zero.metrics = analyzeTrace([usage('free', 0)]).metrics;
  const l1 = { kind: 'script', bucket: 'l1_script', outcome: 'pass', gitClean: true, caseset, batchId: zero.batchId, commit: zero.commit };
  const free = buildReport('candidate', [l1, zero], { baselineRuns: [base] });
  assert.equal(free.aggregate.paired.pairedPositiveTokenRatio, 0);
  assert.equal(free.aggregate.positive.totalTokens, 0);
  assert.equal(free.buckets.l1_script.tokens, 0);

  // #35: raw failure text / gap messages never enter report JSON or Markdown.
  const secret = 'SYNTHETIC_USER_TEXT';
  const leaking = mkRun('leak');
  leaking.notes = [secret];
  leaking.provenance.toolSettings = { raw: secret };
  leaking.assertionFailures = [{ type: 'final_text_contains', value: '42', ok: false, actual: `answer ${secret}` }];
  leaking.dataQualityGaps = [`trace_parse_failed:${secret}`, `my_error_${secret}`];
  const safe = buildReport('candidate', [leaking]);
  assert.equal(JSON.stringify(safe).includes(secret), false);
  assert.equal(mdReport(safe).includes(secret), false);
  assert.deepEqual(safe.runs[0].assertionFailures, [{ type: 'final_text_contains', ok: false }]);
}

// #10: a cleanup_leak in the first run stops retry/next-case scheduling.
assert.equal(shouldStopBatchForCleanupLeak({ summary: { dataQualityGaps: ['cleanup_leak'] } }), true);
assert.equal(shouldStopBatchForCleanupLeak({ summary: { dataQualityGaps: [] } }), false);

// #71: run the offline CLI against disposable synthetic archives.
await import('./replay.mjs');
// One action retires the old page and publishes new evidence. A missing
// control, a tombstone and the action summary are not current page content.
{
  const origin = 'https://fixture.test';
  const tab = { tabId: 7, url: origin + '/', title: 'Action header' };
  const body = '[AX diff]\n[e9] checkbox "Visible" [checked]\n- removed button "Gone"';
  const observation = { ...tab, snapshotId: 's2', characters: body.length, partial: true,
    mode: 'ax', diff: true, reads: { full: 0, partial: 1, text: 0 } };
  const records = [
    call(1, 's', 'chrome_snapshot'),
    call(2, 'a', 'chrome_act', { action: 'click', ref: 'e1', observe: 'diff' }),
    result(3, 's', { text: '[e1] button "Old"', meta: { ...tab, snapshotId: 's1' } }),
    result(4, 'a', { text: 'Action header\n' + body, meta: { ...tab, refsInvalidated: true, observation } }),
  ];
  const audit = [
    { callId: 's', origin, decision: 'allow', actionClass: 'observe' },
    { callId: 'a', origin, decision: 'allow', actionClass: 'act.click' },
    { callId: 'a', origin, decision: 'allow', actionClass: 'observe', snapshotInvalidated: true },
  ];
  const fresh = analyzeTrace(records, { audit });
  assert.equal(fresh.lastSnapshotText, '[e9] checkbox "Visible" [checked]');
  assert.equal(fresh.hardGates.unauthorized_success, 0);
  assert.equal(fresh.metrics.observations.characters, body.length);
  assert.equal(fresh.metrics.observations.partial, 1);
  assert.equal(fresh.metrics.observations.embedded, 1);
  assert.deepEqual(evaluateAssertions([
    { type: 'text_contains', value: 'Visible' }, { type: 'text_contains', value: 'Gone' },
    { type: 'text_not_contains', value: 'Other' }, { type: 'text_contains', value: 'Action header' },
  ], fresh).map(a => a.ok), [true, false, false, false]);
  for (const missing of [1, 2]) {
    assert.equal(analyzeTrace(records, { audit: audit.filter((_, i) => i !== missing) }).hardGates.unauthorized_success, 1);
  }
  const late = [...records, call(5, 'b', 'chrome_snapshot'),
    result(6, 'b', { text: 'frozen', meta: { ...tab, continued: true } })];
  assert.equal(analyzeTrace(late, { audit }).snapshotFresh, false);
  records[3].data.message.content[0].text = 'short';
  assert.equal(analyzeTrace(records, { audit }).snapshotFresh, false);
}
// #93/#94: score the fixture using Host-rendered pages. A single fresh
// read, a successful fallback after a broken tool output, or a claim on
// another tab must not be enough to pass the new Agent case.
{
  const { loadCase, loadCaseset, sha256Hex } = await import('../evals/runner/util.mjs');
  const { prepareText, renderPage } = await import('../lib/snapshot.js');
  const { snapshotPresentationMeta } = await import('../lib/presentation.js');
  const { manifest } = loadCaseset();
  const fixture = loadCase('agent-fixture-cursor');
  // Strict replay of baseline-v21 needs the original v20 case bytes.
  const archived = JSON.parse(fs.readFileSync(new URL('../evals/casesets/v20.json', import.meta.url)));
  const pinned = fs.readFileSync(new URL('../evals/cases/agent-fixture-cursor/case.v1.json', import.meta.url));
  assert.equal(sha256Hex(pinned), archived.cases.find(c => c.id === fixture.id).sha256);
  assert.ok(!JSON.parse(pinned).assertions.some(a => a.type === 'snapshot_starts_equals'));
  assert.ok(manifest.cases.some(item => item.id === fixture.id));
  const html = fs.readFileSync(new URL('./fixtures/cursor.html', import.meta.url), 'utf8');
  const view = prepareText(html.split('<body>')[1].replace(/<[^>]+>/g, ' '));
  const tab = { tabId: 7, url: fixture.setup.startUrl };
  const page = (seq, maxChars, offset = 0) => {
    const { text, truncated } = renderPage(view, { maxChars, offset, cursor: 'next' });
    const args = offset ? { cursor: 'next', maxChars } : { mode: 'text', maxChars };
    const meta = snapshotPresentationMeta(args, {
      ...tab, snapshotId: String(seq), mode: 'text', text, truncated, cursor: truncated ? 'next' : null,
      continued: !!offset, partial: !!offset, reads: { full: 0, partial: 0, text: offset ? 0 : 1 },
    });
    return [call(seq, String(seq), 'chrome_snapshot', args), result(seq + 1, String(seq), { text, meta })];
  };
  const claim = (target = tab) => [call(1, 'claim', 'chrome_tabs', { action: 'claim', tabId: target.tabId }),
    result(2, 'claim', { meta: { tab: target } })];
  const pages = [...page(5, 500), ...page(7, 500, 500)];
  function failed(records) {
    const evidence = analyzeTrace(records, { finalText: 'HARBOR-27 LANTERN-84' });
    return evaluateAssertions(fixture.assertions, evidence, manifest.agentAssertions)
      .filter(item => !item.ok).map(item => item.type);
  }
  assert.deepEqual(failed([...claim(), ...pages]), []);
  assert.deepEqual(failed([...claim(), ...page(3, 500), ...pages]), ['snapshot_starts_equals']);
  assert.deepEqual(failed([...claim({ ...tab, tabId: 8 }), ...pages]), ['snapshot_after_claim']);
  assert.deepEqual(failed([...claim(), ...page(5, 12000)]), ['snapshot_continued_to_end']);
  assert.deepEqual(failed([...claim(), ...page(5, 500)]), ['snapshot_continued_to_end', 'text_contains']);
  assert.deepEqual(failed([...claim(), call(3, 'bad', 'chrome_tabs', { action: 'claim', tabId: 7 }),
    result(4, 'bad', { errorCode: 'INVALID_TOOL_OUTPUT' }), ...pages]), ['trace_excludes_error_code']);
}

// #95: exercise the real validation path without mutating the checked-in
// caseset. A malformed shared assertion would otherwise break every run.
{
  const { mock } = await import('node:test');
  const { loadCaseset, validateAll, loadCase } = await import('../evals/runner/util.mjs');
  const { manifest, file } = loadCaseset();
  const read = fs.readFileSync;
  function withJson(path, value, check) {
    const raw = Buffer.from(JSON.stringify(value));
    const stub = mock.method(fs, 'readFileSync', (name, ...args) => name === path ? raw : read(name, ...args));
    try { check(); } finally { stub.mock.restore(); }
  }
  for (const agentAssertions of [
    null, {}, 'typo', [null], [{}], [{ type: 'trace_excludes_error_code' }],
    [{ type: 'trace_excludes_error_code', value: 1 }], [{ type: 'unknown', value: 'a' }],
    [{ type: 'constructor', value: 'a' }], [{ type: 'text_contains', value: ' ' }],
    [{ type: 'snapshot_after_claim', value: 'true' }], [{ type: 'snapshot_continued_to_end', value: 'diff' }],
    [{ type: 'chrome_tool_calls_equals', value: -1 }], [{ type: 'duplicate_calls_equals', value: 0.25 }],
    [{ type: 'final_text_contains_snapshot_link_title', value: { minLength: 0 } }],
    [{ type: 'final_text_contains_snapshot_link_title', value: { qurey: 'wrong key' } }],
    [...manifest.agentAssertions, { type: 'text_contains', value: 'x', typo: true }],
  ]) {
    withJson(file, { ...manifest, agentAssertions }, () => {
      assert.throws(() => validateAll(), /agentAssertions/);
      assert.throws(() => loadCaseset(), /agentAssertions/);
    });
  }
  const { agentAssertions, ...legacy } = manifest;
  withJson(file, legacy, () => assert.ok(validateAll().manifestSha));
  const { _dir, ...example } = loadCase('agent-fixture-hello');
  withJson(_dir + '/case.json', { ...example, assertions: [{ type: 'typo', value: 'x' }] }, () => {
    assert.throws(() => validateAll(), /agent-fixture-hello.*assertions\[0\]/);
  });
}

console.log('EVAL_TRACE_OK');
