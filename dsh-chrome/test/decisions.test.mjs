import assert from 'node:assert/strict';
import { summarizeDecisions } from '../evals/runner/decisions.mjs';

const call = (seq, id, args, name = 'chrome_act') => ({
  type: 'tool/call', seq, time: seq * 100, data: { name, callId: id, arguments: JSON.stringify(args) },
});
const message = (seq, ...calls) => ({
  type: 'assistant/message', seq, time: seq * 100, data: {
    turn: 1, step: seq, usage: { inputTokens: seq * 10 },
    message: { id: 'message-' + seq, content: [
      { type: 'text', text: 'private text' },
      ...calls.map(({ data }) => ({ type: 'tool-call', id: data.callId, name: data.name, arguments: data.arguments })),
    ] },
  },
});
const result = (seq, id, { text = '', meta, code } = {}) => ({
  type: 'tool/result', seq, time: seq * 100, data: {
    message: { toolCallId: id, isError: Boolean(code), content: [{ type: 'text', text }] },
    meta, ...(code && { error: { code } }),
  },
});
const start = step => ({ type: 'step/start', seq: step - 1, time: step * 100 - 25, data: { turn: 1, step } });

// Recover the same summary from delivery order, reverse order, duplicate
// messages, and missing message ids. A text reply is not a Chrome decision.
{
  const a = call(3, 'a', { action: 'fill', fields: [{ text: 'private field' }] });
  const b = call(4, 'b', { action: 'choose', option: 'private option' });
  const c = call(5, 'c', {}, 'other_tool');
  const d = call(10, 'd', { action: 'type', pressEnter: true });
  const e = call(14, 'e', { action: 'fill', fields: [] });
  const first = message(2, a, b, c);
  const second = message(9, d);
  delete second.data.message.id;
  const error = result(7, 'a', { code: 'INVALID_ARGS' });
  error.data.message.source = { callId: 'a' };
  delete error.data.message.toolCallId;
  const events = [
    start(2), first, a, b, c, result(6, 'b', { code: 'INVALID_ACTION' }), error, result(8, 'c'),
    start(9), second, d, result(11, 'd', { code: 'INVALID_ACTION' }),
    start(13), message(13, e), e, result(15, 'e', { code: 'STALE_REF' }), start(17), message(17),
  ];
  const s = summarizeDecisions(events);
  assert.deepEqual(s.gaps, []);
  assert.deepEqual(summarizeDecisions([second, ...events.toReversed(), { ...first, seq: 18 }]), s);
  assert.equal(s.assistantMessages, 4);
  assert.equal(s.chromeDecisions, 3);
  assert.equal(s.multiCallDecisions, 1);
  assert.equal(s.firstInputTokens, 20);
  assert.equal(s.stepToReplyMs, 100);
  assert.equal(s.chromeCalls, 4);
  assert.equal(s.chromeErrors, 4);
  assert.equal(s.chromeMs, 600);
  assert.deepEqual(s.actions, { fill: 2, choose: 1, type: 1 });
  assert.equal(s.form.attempts, 4);
  assert.equal(s.form.rejected, 3);
  assert.equal(s.form.recoveryDecisions, 2);
  assert.deepEqual(s.form.byAction.fill, { attempts: 2, rejected: 1, succeeded: 0, refetches: 0, invalidArgs: 1, invalidAction: 0 });
  assert.equal(s.form.byAction.pressEnter.invalidAction, 1);
  assert.equal(s.form.byAction.choose.invalidAction, 1);
  assert.doesNotMatch(JSON.stringify(s), /private/);
}

// Count rendered observation tails, not action labels, and separate explicit
// waiting from whole-action latency when a condition was supplied.
{
  const a = call(2, 'a', { cursor: 'private cursor' }, 'chrome_snapshot');
  const b = call(5, 'b', { action: 'click', observe: 'diff', waitFor: { text: 'private label' } });
  const c = call(8, 'c', { action: 'wait', ms: 10 });
  const d = call(9, 'd', { action: 'wait', for: 'private target' });
  const e = call(13, 'e', {}, 'chrome_screenshot');
  const f = call(16, 'f', { fullPage: true }, 'chrome_screenshot');
  const events = [
    message(1, a), a, result(3, 'a', { text: 'AX', meta: { characters: 2, continued: true, truncated: true,
      reads: { full: 0, partial: 0, text: 0 } } }),
    message(4, b), b, result(6, 'b', { text: 'private page title\nDiff!', meta: { observation: {
      characters: 5, reads: { full: 1, partial: 1, text: 0 },
    } } }),
    message(7, c, d), c, d, result(10, 'd'), result(11, 'c', { code: 'TIMEOUT' }),
    message(12, e), e, result(14, 'e'), message(15, f), f, result(17, 'f'),
  ];
  const s = summarizeDecisions(events, { screenshotPurposes: { 13: 'state', 16: 'private' } });
  assert.deepEqual(s.gaps, []);
  assert.deepEqual(s.observe, { none: 2, diff: 1, full: 0, other: 0 });
  assert.deepEqual(s.observations, { explicit: 1, embedded: 1, explicitChars: 2, embeddedChars: 5,
    continued: 1, truncated: 1, retruncated: 1, full: 1, partial: 1, text: 0 });
  assert.deepEqual(s.waits, { explicit: 2, embedded: 1, explicitMs: 300, embeddedMs: 100 });
  assert.deepEqual(s.screenshots, { total: 2, viewport: 1, fullPage: 1, ms: 200,
    state: 1, layout: 0, other: 0, unclassified: 1 });
  assert.equal(s.stepToReplyMs, null);
  assert.doesNotMatch(JSON.stringify(s), /private/);
  events[2].data.meta.characters = 100;
  events[5].data.meta.observation.characters = 3;
  const bad = summarizeDecisions(events);
  assert.deepEqual(bad.gaps, ['invalid_observation']);
  assert.equal(bad.observations.explicitChars + bad.observations.embeddedChars, 0);
  events[5].data.meta = {};
  assert.ok(summarizeDecisions(events).gaps.includes('mismatched_observation'));
}

// "Verified" and "skipped" are different, and errors without presentation
// metadata can only claim progress from the same session and call's receipt.
{
  const targets = [{ ref: 'e1' }, { ref: 'e2' }];
  const a = call(2, 'a', { action: 'batch', targets });
  const b = call(5, 'b', { action: 'batch', targets });
  const verified = { status: 'verified', dispatched: true };
  const skipped = { status: 'skipped', dispatched: false };
  const unknown = { status: 'unknown', dispatched: true };
  const unattempted = { status: 'unattempted', dispatched: false };
  const events = [
    { type: 'session', id: 'root' },
    message(1, a), a, result(3, 'a', { code: 'CANCELLED' }),
    message(4, b), b, result(6, 'b', { meta: { batch: { items: [verified, skipped] } } }),
  ];
  const summarize = items => summarizeDecisions(events, { audit: [
    { sessionId: 'root', callId: 'a', batch: { items } },
    { sessionId: 'sibling', callId: 'a', batch: { items: [verified, verified] } },
  ] });
  const s = summarize([unknown, unattempted]);
  assert.deepEqual(s.gaps, []);
  assert.equal(s.chromeDecisions, 2);
  assert.deepEqual(s.batch, { calls: 2, planned: 4, dispatched: 2, verified: 1, skipped: 1,
    interrupted: 1, replanned: 1, failed: 0, unknown: 1, unattempted: 1 });
  const undone = summarize([{ status: 'failed', dispatched: true }, verified]);
  assert.equal(undone.batch.failed, 1);
  assert.deepEqual(undone.gaps, []);
  assert.deepEqual(summarize([unattempted, verified]).gaps, ['invalid_batch_receipt']);
  assert.deepEqual(summarize([unknown]).gaps, ['incomplete_batch_receipt']);
  assert.deepEqual(summarizeDecisions(events).gaps, ['incomplete_batch_receipt']);
  events.at(-1).data.meta.batch.items = [unknown, unattempted];
  assert.deepEqual(summarize([verified, skipped]).gaps, ['inconsistent_batch_success']);
}

{
  const a = call(2, 'a', { action: '__proto__', observe: 'private' });
  const b = call(3, 'b', {}, 'chrome_private');
  const m = message(1, a, b);
  const r = result(4, 'a', { code: 'private' });
  const events = [m, a, b, r, result(5, 'b')];
  assert.deepEqual(summarizeDecisions(events).gaps, []);
  assert.doesNotMatch(JSON.stringify(summarizeDecisions(events)), /__proto__|private/);
  for (const [rows, gap] of [
    [[], 'missing_messages'], [[m], 'missing_call'], [[a, r], 'missing_block'], [[m, a], 'missing_result'],
    [[r], 'orphan_result'], [[...events, a], 'duplicate_call_id'], [[...events, r], 'duplicate_result_id'],
    [[...events, message(1, b)], 'conflicting_message'],
    [[m, a, { ...r, seq: 0 }], 'invalid_result_order'],
    [[m, call(2, 'a', {}, 'other_tool')], 'mismatched_tool'],
  ]) assert.ok(summarizeDecisions(rows).gaps.includes(gap), gap);
}
console.log('DECISIONS_OK');
