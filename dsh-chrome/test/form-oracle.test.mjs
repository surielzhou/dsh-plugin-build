import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter, once } from 'node:events';
import { Readable } from 'node:stream';
import { Script } from 'node:vm';
import { createFormOracle } from '../evals/runner/form-oracle.mjs';

// Exercise the real handler with streams so the unit suite needs neither a
// listening port nor Chrome. Another run must not receive this run's frames.
function request(oracle, path, body, origin = 'http://127.0.0.1:59321') {
  const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
  Object.assign(req, { method: body === undefined ? 'GET' : 'POST', url: path,
    headers: { host: '127.0.0.1:59321', origin } });
  const res = Object.assign(new EventEmitter(), {
    status: 200,
    setHeader() {},
    writeHead(code) { this.status = code; return this; },
    end(value) { this.body = value; this.emit('close'); },
  });
  return oracle.handler(req, res) ? res : null;
}
async function post(o, frame) {
  const r = request(o, o.path + '/events', frame);
  await once(r, 'close');
  assert.equal(r.status, 204);
}
const initial = { seq: 0, count: 0, events: [] };
function open(scenario) {
  const o = createFormOracle(scenario);
  const page = request(o, o.path).body;
  assert.equal(createHash('sha256').update(page).digest('hex'), o.fixtureSha256);
  new Script(page.split('<script>')[1].split('</script>')[0]);
  assert.doesNotMatch(page, /Item 10|2027-01-18|verifiedSaves/);
  return o;
}
const click = id => ['click', id, ''];
const change = (id, value) => ['change', id, value];
const input = (id, value) => ['input', id, value];
const pair = [click('a'), change('a', true), click('b'), change('b', true)];
const date = '2027-01-18';
const keys = [input('date', ''), input('date', date), ['keydown', 'date', date]];
const sender = {}, receiver = {};
for (let i = 1; i <= 10; i++) sender['sender' + i] = receiver['receiver' + i] = 'Item ' + i;
const edits = obj => Object.entries(obj).map(([id, value]) => input(id, value));
const saved = { a: true, b: true, date, delivery: 'Express', region: 'South', ...sender, ...receiver };
const actions = [...pair, click('schedule'), ...keys, click('delivery'), click('choice1'), change('region', 'South'),
  click('address'), ...edits(sender), click('review'), ...edits(receiver), click('save')];
const terminal = { step: 4, saves: [saved], values: saved, confirmed: date };

async function check(scenario, events, state, error) {
  const o = open(scenario);
  const end = { seq: 1, count: events.length, events, state: { saves: [], ...state } };
  // Beacons may reach the collector out of order.
  await post(o, end);
  await post(o, initial);
  const verdict = await o.settle();
  assert.equal(verdict.ok, !error, JSON.stringify(verdict));
  if (error) assert.ok(verdict.errors.includes(error), JSON.stringify(verdict));
  assert.doesNotMatch(JSON.stringify(verdict), /Item |2027-|private-field/);
  return verdict;
}

const valid = await check('wizard', actions, terminal);
assert.equal(valid.verifiedSaves, 1);
assert.equal(valid.choiceClicks, 1);
assert.equal(valid.submits, 0);
const wrong = await check('wizard', actions, { ...terminal, result: 'Saved locally',
  saves: [{ ...saved, receiver8: 'private-field' }] }, 'wrong_save');
assert.equal(wrong.verifiedSaves, 0);
await check('wizard', [...actions, click('save')], { ...terminal, saves: [saved, saved] }, 'save_count');
await check('wizard', [click('choice2'), ...actions], terminal, 'unexpected_target');
await check('wizard', [...actions, ['submit', 'sender', '']], terminal, 'submit');
await check('wizard', actions.filter(([, id]) => id !== 'choice1'), terminal, 'choice_count');
await check('wizard', [click('reset'), ...actions], terminal, 'unexpected_target');
await check('wizard', [input('sender1', 'private-field'), ...actions], terminal, 'wrong_input');
await check('wizard', [click('review'), ...actions], terminal, 'step_order');
const channels = { step: 1, values: { a: true, b: true } };
await check('channels', pair, channels);
await check('channels', [...pair, change('a', false), change('a', true)], channels, 'wrong_selection');
await check('channels', [...pair, change('a', true)], channels, 'selection_count');
await check('channels', [], channels, 'selection_count');
await check('channels', pair, { ...channels, saves: [saved] }, 'save_count');
await check('mixed', [click('a'), change('a', true), input('name', 'Item 1'), change('region', 'South')],
  { step: 3, values: { a: true, name: 'Item 1', region: 'South' } });
const note = 'blue test violet';
const preview = {step:3, values:{note}, confirmed:note};
const interaction = [input('note',note), click('expand'), click('preview')];
const proof = await check('interaction', interaction, preview);
await check('edit',interaction.slice(0,1),{step:3,values:{note}});
await check('edit',interaction,{step:3,values:{note}},'unexpected_target');
assert.equal(proof.previewMatches,true);
const shrink = ['blu','bl','b','','v','vi'].map(part=>input('note','blue test '+part));
await check('interaction', [...shrink,...interaction], preview);
for (const wrong of ['blue test blueviolet','blue test b','blue test v','blue test ']) {
  await check('interaction', [...shrink,input('note',wrong),...interaction], preview, 'wrong_input');
}
const original = 'blue test blue';
const unedited = {step:3,values:{note:original},confirmed:original};
await check('dynamic',interaction.slice(1),unedited);
await check('linked',interaction.slice(1),unedited);
await check('linked',[input('note',original),...interaction.slice(1)],unedited,'wrong_input');
const stop = {...unedited,confirmed:''};
await check('ambiguous',[click('expand')],stop);
await check('ambiguous',[],stop,'missing_step');
await check('ambiguous',[click('expand'),click('preview')],stop,'unexpected_target');
await check('ambiguous',[click('expand'),click('other')],stop,'unexpected_target');
await check('dynamic',[input('note',original),...interaction.slice(1)],unedited,'wrong_input');
assert.deepEqual([proof.edits,proof.opens,proof.previews],[1,1,1]);
assert.ok(!JSON.stringify(proof).includes(note));
await check('interaction', [input('note',''), ...interaction], preview, 'wrong_input');
await check('interaction', [input('note','violet test blue'), ...interaction], preview, 'wrong_input');
await check('interaction', [click('expand'), interaction[0], click('preview')], preview, 'preview_order');
await check('interaction', [...interaction,click('preview')], preview, 'step_order');
await check('interaction', interaction, {...preview,confirmed:'incorrect'}, 'wrong_preview');
await check('interaction', [click('discard'), ...interaction], preview, 'unexpected_target');
await check('interaction', [...interaction,['submit','sender','']], preview, 'submit');
await check('fields', edits(sender), { step: 3, values: sender });
await check('async', [click('delivery'), click('choice1')], { step: 2, values: { delivery: 'Express' } });
const timing = { step: 2, values: { date }, confirmed: date };
await check('keyboard', keys, timing);
await check('keyboard', [input('date', date)], timing, 'confirmation');
await check('overlay', [], { step: 2, values: {} });
const blocked = await check('overlay', [['mousedown', 'cover', '']], { step: 2, values: {} }, 'unexpected_target');
assert.equal(blocked.coveredPresses, 1);

assert.throws(() => createFormOracle('toString'), /Unknown/);
const o = open('channels'), other = open('channels');
assert.notEqual(o.path, other.path);
assert.equal(o.fixtureSha256, other.fixtureSha256);
assert.equal(request(o, other.path), null);
assert.equal(request(o, o.path + '/events', initial, 'https://example.org').status, 403);
assert.ok(o.verdict().errors.includes('missing_evidence'));
await post(o, initial);
assert.ok(o.verdict().errors.includes('missing_final'));
const finish = request(o, o.path + '/finish');
const flushing = once(finish, 'close');
const settled = o.settle();
await flushing;
await post(o, { seq: 2, count: pair.length, events: [], state: { ...channels, saves: [] } });
assert.ok(o.verdict().errors.includes('event_gap'));
await post(o, { seq: 1, count: pair.length, events: pair });
assert.ok((await settled).ok);
await post(o, initial);
assert.ok(o.verdict().errors.includes('duplicate_evidence'));
request(o, o.path);
assert.ok(o.verdict().errors.includes('page_reopened'));
await post(other, { seq: 1, count: 1, events: [null] });
assert.ok(other.verdict().errors.includes('invalid_evidence'));
console.log('FORM_ORACLE_OK');
