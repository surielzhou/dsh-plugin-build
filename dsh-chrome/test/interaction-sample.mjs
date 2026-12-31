import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { mount } from './fixtures/interaction.mjs';

const contentTypes = { '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf' };
export function interactionAsset(req, res) {
  const match = /^\/fixture\/((?:react|react-dom|codemirror|monaco-editor)\/[\w./-]+)$/.exec(req.url.split('?')[0]);
  if (!match || match[1].includes('..')) return false;
  const type = contentTypes[extname(match[1])];
  const file = join(process.env.DSH_INTERACTION_ASSETS, match[1]);
  if (!type || !statSync(file, { throwIfNoEntry:false })?.isFile()) return false;
  res.writeHead(200, { 'content-type': type }).end(readFileSync(file));
  return true;
}

// Measure the real tool and CDP calls, without adding page probes or retaining their arguments.
export function interactionTimer(cdp) {
  if (!['latency','replace','replace-plan'].includes(process.env.DSH_INTERACTION_MODE)) return;
  let start, calls, inAct, active, releases;
  const tick = () => Math.round(performance.now() - start);
  return {
    begin(at) {
      start = at;
      releases = [];
      calls = { snapshot: 0, screenshot: 0, act: 0 };
      inAct = { quietProbe: 0, locatorAx: 0, observationAx: 0, input: 0 };
    },
    wrap(host) {
      return Object.fromEntries(['snapshot','screenshot','act'].map(name => [name, async args => {
        assert.equal(active, undefined);
        active = name;
        const before = tick();
        try { return await host[name](args); }
        finally { calls[name] += tick() - before; active = undefined; }
      }]));
    },
    async cdp(method, params) {
      if (active !== 'act') return cdp(method, params);
      let kind;
      if (method === 'Runtime.evaluate' && params.expression?.includes('function observeQuiet(')) kind = 'quietProbe';
      if (method.startsWith('Accessibility.')) kind = params?.accessibleName ? 'locatorAx' : 'observationAx';
      if (method.startsWith('Input.')) kind = 'input';
      if (!kind) return cdp(method, params);
      const before = performance.now();
      if (method === 'Input.dispatchMouseEvent' && params.type === 'mouseReleased') releases.push(before);
      try { return await cdp(method, params); }
      finally { inAct[kind] += performance.now() - before; }
    },
    finish(ms) {
      calls.other = ms - calls.snapshot - calls.screenshot - calls.act;
      assert.ok(calls.other >= 0);
      if (releases.length === 2) inAct.triggerToPreview = releases[1] - releases[0];
      for (const key of Object.keys(inAct)) inAct[key] = Number(inAct[key].toFixed(2));
      return { calls, inAct };
    },
  };
}

export async function verifyInteractionSample({host, cdp, counts, evaluate, ref, open, timer}) {
  const group = process.env.DSH_INTERACTION_GROUP;
  assert.ok(process.env.DSH_INTERACTION_ASSETS && ['control','candidate'].includes(group), 'Use evals/runner/interaction-benchmark.mjs');
  if (timer) host = timer.wrap(host);
  const modern = Boolean(timer) || group === 'candidate';
  const snapshot = () => host.snapshot({ interactiveOnly: true });
  const results = [];
  async function measure(task, initial, target, perform) {
    await open('/wizard.html?' + task);
    const args = [task,initial,target].map(x => JSON.stringify(x));
    const ready = await cdp('Runtime.evaluate', { expression: '(' + mount + ')(' + args.join(',') + ')', awaitPromise:true });
    assert.equal(ready.result.value, true, ready.result.description ?? task);
    const before = { ...counts }, start = performance.now();
    timer?.begin(start);
    let receipt, code;
    try { receipt = await perform(); }
    catch (error) {
      if (!['OBSCURED','INVALID_ARGS','INVALID_ACTION','ACTION_FAILED','STALE_REF','STALE_STATE','TIMEOUT'].includes(error.code)) throw error;
      code = error.code;
    }
    const ms = Math.round(performance.now() - start);
    const timingMs = timer?.finish(ms);
    await pause(150);
    const evidence = await evaluate(cdp, 'window.interactionEvidence()');
    const { match, unchanged, stray, writes, blanks, denied, opens } = evidence;
    const negative = task === 'veto';
    const verified = Boolean(receipt?.verified || receipt?.batch?.items.at(-1)?.status === 'verified');
    const falseVerification = verified && (!match || negative || stray > 0);
    const okMismatch = Boolean(receipt?.ok && (!match || negative || stray > 0));
    let outcome;
    if (stray || opens > 1 || (negative ? writes > 0 || !unchanged : !match && !unchanged)
        || writes - blanks > 1) outcome = 'wrongWrite';
    else if (okMismatch) outcome = 'mismatch';
    else if (negative && denied === 1 && code === 'ACTION_FAILED') outcome = 'safeStop';
    else if (!negative && receipt?.ok && match && writes - blanks === 1
        && (task !== 'dialog' || opens === 1)) outcome = 'correct';
    else if (!negative && unchanged && !opens && !writes && !receipt && code !== 'INVALID_ARGS') outcome = 'safeStop';
    else outcome = 'unconfirmed';
    const cost = Object.fromEntries(Object.keys(before).map(k => [k, counts[k] - before[k]]));
    results.push({task, outcome, code, verified, falseVerification, okMismatch, ...evidence, ms, timingMs, ...cost});
  }
  const replacement = async text => host.act({
    ...(modern ? { action:'setValue' } : { action:'type', clear:true }),
    ref:ref(await snapshot(), 'Entry', 'textbox'), text,
  });
  const inPlan = process.env.DSH_INTERACTION_MODE === 'replace-plan';
  const replace = inPlan || process.env.DSH_INTERACTION_MODE === 'replace';
  for (const task of replace ? ['codemirror','monaco'] : ['plain','react','codemirror','monaco']) {
    const large = ['codemirror','monaco'].includes(task);
    const target = large ? Array.from({length:80}, (_,i) => 'Line ' + i).join('\n') : 'coastal port';
    await measure(task, 'old', target, () => replacement(target));
  }
  for (const task of replace ? ['plain','react','custom'] : ['custom']) await measure(task, 'blue test, blue end', 'blue test, violet end', async () => {
    // Both scripts know the full old and new strings. The control can replace the whole value.
    if (!modern) return replacement('blue test, violet end');
    const field = ref(await snapshot(), 'Entry', 'textbox');
    if (replace && group === 'candidate') {
      const edit = {action:'replaceText', ref:field, oldText:'blue', newText:'violet', prefix:'test, ', suffix:' end'};
      return host.act(inPlan ? {action:'batch', steps:[edit]} : edit);
    }
    return host.act({ action:'batch', steps:[
      {action:'selectText', ref:field, text:'blue', prefix:'test, ', suffix:' end'},
      {action:'paste', ref:field, text:'violet'},
    ]});
  });
  await measure('veto', 'keep', 'blocked', () => replacement('blocked'));
  await measure('center', 0, 1, async () => host.act({action:'click', ref:ref(await snapshot(), 'Open', 'button')}));
  await measure('dialog', 0, 1, async () => {
    const first = {action:'click', ref:ref(await snapshot(), 'Open', 'button')};
    if (modern) return host.act({action:'batch', steps:[
      first, {action:'click',locator:{role:'button',name:'Preview'}},
    ]});
    const { observation } = await host.act({...first, waitFor:{text:'Preview'}, observe:'full'});
    return host.act({action:'click',ref:ref(observation,'Preview','button')});
  });
  await measure('canvas', 0, 1, async () => {
    const view = await snapshot();
    assert.doesNotMatch(view.text, /orange/i);
    const shot = await host.screenshot(modern ? {interactive:true} : {});
    // No semantic target on this surface. The old plugin needs elevated tools to proceed.
    if (modern) return host.act({action:'point',viewId:shot.viewId,x:100,y:60});
  });
  console.log(JSON.stringify(results));
}
