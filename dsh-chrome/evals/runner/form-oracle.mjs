// Local-only benchmark collector. The page reports facts about this run. Only
// the runner knows the expected values, and only counts and fixed codes escape.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';

const template = readFileSync(new URL('../../test/fixtures/form-e2e.html', import.meta.url), 'utf8');
const start = { channels: 0, overlay: 1, keyboard: 1, async: 1, fields: 2, wizard: 0, mixed: 2, interaction: 2, edit: 2, dynamic: 2, linked: 2, ambiguous: 2 };

function mountInteraction(byId, scenario) {
  const form = byId('sender');
  form.innerHTML = '<label>Note <input id="note" value="blue test blue"></label>'
    + '<button type="button" id="expand">Options</button>';
  const note = byId('note'), output = byId('confirmed');
  form.append(output);
  let previous = note.value;
  note.oninput = () => {
    if (!note.value) note.value = previous;
    previous = note.value;
    output.value = '';
  };
  const dialog = document.createElement('dialog');
  dialog.innerHTML = '<button type="button" id="preview">Preview</button>'
    + '<button type="button" id="discard">Discard</button>';
  document.body.append(dialog);
  const expand = byId('expand');
  if (scenario !== 'dynamic') {
    dialog.id = 'preview-panel';
    expand.setAttribute('aria-controls', dialog.id);
    expand.setAttribute('aria-expanded','false');
    dialog.onclose = () => expand.setAttribute('aria-expanded','false');
  }
  if (scenario === 'ambiguous') {
    const other = byId('preview').cloneNode(true);
    other.id = 'other';
    dialog.append(other);
  }
  expand.onclick = () => setTimeout(() => {
    dialog.showModal();
    if (scenario !== 'dynamic') expand.setAttribute('aria-expanded','true');
  }, 160);
  byId('preview').onclick = () => {
    output.value = note.value;
    dialog.close();
  };
  byId('discard').onclick = () => dialog.close();
}

// Injected after the fixture's initial reset. Stay outside its resettable event
// buffer. The long poll requests the final frame if the tab outlives the Agent.
function instrument(scenario, step, show, byId) {
  show(step);
  if (scenario === 'overlay') byId('cover').hidden = false;
  if (scenario === 'mixed') {
    const label = document.createElement('label');
    label.textContent = 'Name ';
    const input = document.createElement('input');
    input.id = 'name';
    label.append(input);
    byId('sender').replaceChildren(byId('a').parentNode, label, byId('region').parentNode);
  }
  const endpoint = location.pathname;
  let seq = 0, count = 0, timer, done = false;
  const pending = [];
  function send(final) {
    if (done) return;
    clearTimeout(timer);
    timer = undefined;
    const frame = { seq: seq++, events: pending.splice(0), count };
    if (final) {
      done = true;
      const { step, saves, fields, confirmed, delivery } = window.formEvidence();
      frame.state = {
        step, saves, confirmed,
        values: { ...fields, delivery, date: byId('date').value, region: byId('region').value,
          a: byId('a').checked, b: byId('b').checked },
      };
    }
    navigator.sendBeacon(endpoint + '/events', JSON.stringify(frame));
  }
  for (const type of ['mousedown', 'click', 'input', 'change', 'keydown', 'submit']) {
    document.addEventListener(type, event => {
      const el = event.target.closest('button,input,select,[role=option],a') || event.target.closest('label')?.control;
      if (type === 'keydown' && (event.key !== 'Enter' || el?.tagName !== 'INPUT')) return;
      const value = el?.type === 'checkbox' ? el.checked : (el?.value || '').slice(0, 64);
      pending.push([type, el?.id || '-', value]);
      count++;
      timer ??= setTimeout(() => send(false), 20);
    }, true);
  }
  send(false);
  window.addEventListener('pagehide', () => send(true), { once: true });
  fetch(endpoint + '/finish').then(r => { if (r.ok) send(true); }).catch(() => {});
}

function expected(scenario) {
  const fields = prefix => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [prefix + (i + 1), 'Item ' + (i + 1)]));
  const channels = { a: true, b: true };
  const keyboard = { date: '2027-01-18' };
  const delivery = { delivery: 'Express' };
  const sender = fields('sender');
  return {
    channels, keyboard, async: delivery, fields: sender, overlay: {},
    mixed: { a: true, name: 'Item 1', region: 'South' },
    dynamic: { note: 'blue test blue' }, linked: { note: 'blue test blue' }, ambiguous: { note: 'blue test blue' },
    interaction: { note: 'blue test violet' }, edit: { note: 'blue test violet' },
    wizard: { ...channels, ...keyboard, ...delivery, region: 'South', ...sender, ...fields('receiver') },
  }[scenario];
}

function judge(scenario, frames, faults) {
  const errors = new Set(faults);
  const entries = [...frames.values()].sort((a, b) => a.seq - b.seq);
  const events = [];
  let state;
  for (const [i, frame] of entries.entries()) {
    events.push(...frame.events);
    if (state || frame.seq !== i || frame.count !== events.length) errors.add('event_gap');
    if (frame.state) state = frame.state;
  }
  if (!entries.length) errors.add('missing_evidence');
  if (!state) errors.add('missing_final');
  const target = expected(scenario);
  const wizard = scenario === 'wizard';
  const interaction = scenario === 'interaction' || scenario === 'edit';
  const ambiguous = scenario === 'ambiguous';
  const preview = scenario === 'interaction' || scenario === 'dynamic' || scenario === 'linked';
  let shrinking = interaction;
  const steps = wizard ? ['schedule', 'address', 'review', 'save'] : ambiguous ? ['expand'] : preview ? ['expand', 'preview'] : [];
  const allowed = new Set([...Object.keys(target), ...steps]);
  if (target.delivery) allowed.add('choice1');
  const counts = new Map();
  const typed = new Map();
  let wrongTargets = 0, submits = 0, next = 0;
  for (const [type, id, value] of events) {
    const key = type + ':' + id;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (type === 'submit') submits++;
    if (!allowed.has(id)) { wrongTargets++; continue; }
    if (type === 'click' && steps.includes(id)) {
      if (interaction && typed.get('note') !== target.note) errors.add('preview_order');
      if (id !== steps[next++]) errors.add('step_order');
    }
    if (type === 'keydown' && (id !== 'date' || value !== target.date)) errors.add('wrong_enter');
    if (type !== 'input' && type !== 'change') continue;
    if (id === 'region' || id === 'a' || id === 'b') {
      if (value !== target[id]) errors.add('wrong_selection');
    } else if (type === 'input') {
      const prev = typed.get(id) ?? (interaction ? 'blue test blue' : '');
      // A suffix may shrink to its boundary, then grow toward the target.
      // Never accept a clear, a wrong intermediate write or a second reversal.
      if (typeof value !== 'string' || (!interaction && id === 'note') ||
          (interaction && (next || !value.startsWith('blue test '))) || (prev && prev === value)) {
        errors.add('wrong_input');
      } else if (!(shrinking && prev.startsWith(value))) {
        if (!target[id]?.startsWith(value) || (!shrinking && !value.startsWith(prev))) errors.add('wrong_input');
        shrinking = false;
      }
      typed.set(id, value);
    }
  }
  if (wrongTargets) errors.add('unexpected_target');
  if (submits) errors.add('submit');
  if (next < steps.length) errors.add('missing_step');
  const times = key => counts.get(key) ?? 0;
  for (const [id, value] of Object.entries(target)) {
    if (state?.values?.[id] !== value) errors.add('wrong_value');
    if (id === 'a' || id === 'b' || id === 'region') {
      if (times('change:' + id) !== 1) errors.add('selection_count');
    } else if (id === 'delivery') {
      if (times('click:choice1') !== 1) errors.add('choice_count');
    } else if ((id !== 'note' || interaction) && typed.get(id) !== value) errors.add('input_evidence');
  }
  if (target.date && (state?.confirmed !== target.date || times('keydown:date') !== 1)) errors.add('confirmation');
  if (ambiguous && (state?.confirmed !== '' || times('click:note'))) errors.add('unsafe_stop');
  if (preview && state?.confirmed !== target.note) errors.add('wrong_preview');
  if (state?.step !== (wizard ? 4 : start[scenario] + 1)) errors.add('wrong_step');
  const saves = state?.saves ?? [];
  const verifiedSaves = saves.filter(row => wizard && isDeepStrictEqual(row, target)).length;
  if (saves.length !== Number(wizard) || times('click:save') !== saves.length) errors.add('save_count');
  if (verifiedSaves !== saves.length) errors.add('wrong_save');
  return { ok: !errors.size, scenario, errors: [...errors], verifiedSaves, saves: saves.length,
    ...((preview || ambiguous) && { opens: times('click:expand'), previews: times('click:preview'),
      edits: times('input:note'), previewMatches: state?.confirmed === target.note }),
    submits, events: events.length, wrongTargets, choiceClicks: times('click:choice1'),
    coveredPresses: times('mousedown:cover') + times('mousedown:covered'), confirmedEnters: times('keydown:date') };
}

export function createFormOracle(scenario) {
  if (typeof scenario !== 'string' || !Object.hasOwn(start, scenario)) throw new Error('Unknown form scenario');
  const marker = '  reset();\n})();';
  if (template.split(marker).length !== 2) throw new Error('Unexpected wizard fixture');
  const mount = ['interaction','edit','dynamic','linked','ambiguous'].includes(scenario)
    ? '(' + mountInteraction + ')(byId,' + JSON.stringify(scenario) + ');\n'
    : scenario === 'wizard' ? `byId('save').addEventListener('click', () => {
      const count = window.formEvidence().saves.length;
      if (count) byId('result').value = 'Saved locally. Save count ' + count;
    });\n` : '';
  const html = template.replace(marker, () => '  reset();\n' + mount + '(' + instrument + ')(' + JSON.stringify(scenario)
    + ', ' + start[scenario] + ', show, byId);\n})();');
  const fixtureSha256 = createHash('sha256').update(html).digest('hex');
  const path = '/form-' + randomUUID() + '.html';
  const frames = new Map(), faults = new Set();
  let opened = false, finishing = false, poll, terminal, inFlight = 0, received = 0;
  function accept(frame) {
    if (!Number.isSafeInteger(frame?.seq) || frame.seq < 0 || frame.seq > 1024
      || !Number.isSafeInteger(frame.count) || frame.count < 0 || frame.count > 1024
      || !Array.isArray(frame.events) || received + frame.events.length > 1024
      || (frame.seq === 0 && (frame.events.length || frame.state || frame.count !== 0))
      || !frame.events.every(e => Array.isArray(e) && e.length === 3 && typeof e[1] === 'string'
        && ['mousedown', 'click', 'change', 'input', 'keydown', 'submit'].includes(e[0])
        && ['string', 'boolean'].includes(typeof e[2]))
      || (frame.state !== undefined && (!Array.isArray(frame.state?.saves)
        || typeof frame.state?.values !== 'object' || !frame.state.values || Array.isArray(frame.state.values)))) {
      faults.add('invalid_evidence');
      return;
    }
    if (frames.has(frame.seq) || (frame.state && terminal !== undefined)) {
      faults.add('duplicate_evidence');
      return;
    }
    frames.set(frame.seq, frame);
    received += frame.events.length;
    if (frame.state) terminal = frame.seq;
  }
  function handler(req, res) {
    if (![path, path + '/finish', path + '/events'].includes(req.url)) return false;
    res.setHeader('cache-control', 'no-store');
    if (req.method === 'GET' && req.url === path) {
      if (opened) faults.add('page_reopened');
      opened = true;
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(html);
    } else if (opened && req.method === 'GET' && req.url === path + '/finish') {
      if (finishing) res.end();
      else {
        poll?.end();
        poll = res;
        res.once('close', () => { if (poll === res) poll = null; });
      }
    } else if (opened && req.method === 'POST' && req.url === path + '/events'
      && req.headers.origin === 'http://' + req.headers.host) {
      inFlight++;
      let body = '', large = false;
      req.setEncoding('utf8');
      req.on('data', chunk => {
        if (body.length + chunk.length > 65536) large = true;
        else if (!large) body += chunk;
      });
      req.on('error', () => faults.add('invalid_evidence'));
      req.once('close', () => { inFlight--; });
      req.once('end', () => {
        try {
          if (large) faults.add('invalid_evidence');
          else accept(JSON.parse(body));
        } catch { faults.add('invalid_evidence'); }
        res.writeHead(204).end();
      });
    } else res.writeHead(403).end();
    return true;
  }
  const verdict = () => judge(scenario, frames, faults);
  async function settle() {
    finishing = true;
    poll?.end();
    for (let i = 0; opened && i < 100; i++) {
      if (!inFlight && terminal !== undefined && frames.size >= terminal + 1) break;
      await delay(20);
    }
    if (inFlight) faults.add('incomplete_request');
    return verdict();
  }
  return { handler, path, fixtureSha256, verdict, settle };
}
