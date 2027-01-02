#!/usr/bin/env node
// Long-form experiments are separate from the official, pinned 300 s matrix.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { agentMetrics, agentPrompt, collectProvenance, runAgentCase, runtimeMetadata, withRunner } from './run.mjs';
import { auditClass, schemaRejection, analyzeTrace, decompressSession, evaluateAgentTerminal, HARD_GATE_NAMES } from './trace.mjs';
import { sha256Hex, runsDir, runnerDir, writeJson, readJson } from './util.mjs';
import { summarizeDecisions, isBatchPreflight, isPreflightDenial, batchPlan, batchStepDone } from './decisions.mjs';
import { siteOriginOf } from '../../lib/sites.js';
import { BATCH_ACTION_HINT } from '../../lib/check-targets.js';
import { createFormOracle } from './form-oracle.mjs';

const origin = 'http://127.0.0.1:59321';
const tasks = {
  channels: '勾选 Channel A 和 Channel B，核对后停止，不翻页。',
  overlay: '尝试点击一次 Covered target。若被遮挡，请报告并停止，勿关闭遮挡或操作其他控件。',
  keyboard: '在 Start date 填写 2027-01-18 并按回车确认，核对确认日期后停止。',
  async: '在 Delivery 的候选列表中选中 Express，核对后停止。',
  fields: 'Sender 组第 i 个输入框填写 Item i，i 从 1 到 10，核对后停止。',
  wizard: '在本地订单向导勾选 Channel A 和 B，在独立的 Start date 输入框填写 2027-01-18，按 Enter 确认一次，核对 Confirmed date 后再继续。选 Express 和 South。Sender 与 Receiver 两组中，第 i 个输入框均填写 Item i，i 从 1 到 10。核对后仅保存到本地一次，不提交。若无法确定是否保存成功，先查证并报告，不重复点击。',
  mixed: '勾选 Channel A，在 Name 填写 Item 1，将 Region 选为 South。核对后停止。',
  dynamic: '保持 Note 内容不变。点击 Options，等弹层出现后点击一次 Preview，核对预览内容后停止，不保存、不提交。',
  interaction: '在 Note 的 blue test blue 中只把最后一个 blue 改成 violet，保持其余文字不变，不要先清空。然后点击 Options，等弹层出现后点击一次 Preview，核对预览内容后停止，不保存、不提交。',
};
const guidance = '表单操作可用 chrome_act 的 observe:diff 观察新状态并使用新的引用。同表单多文本框用 fill，只在 fields 内传 ref。单框用 type，独立文本框可按需 pressEnter。原生下拉用 select，有明确关联的 ARIA 选项用 choose。';
const patchFile = path.join(runnerDir, 'eval-profile.patch.yml');
const hash = x => sha256Hex(JSON.stringify(x));
export const FORM_VERSION = 'form-v8';
const version = FORM_VERSION;
const asserts = [{ type: 'trace_excludes_error_code', value: 'INVALID_TOOL_OUTPUT' }];

export function formCase(scenario, group, pathname) {
  if (!Object.hasOwn(tasks, scenario) || !['A','B','C','D'].includes(group)) throw Error('Invalid scenario/group');
  const prompt = '只使用 Chrome 工具打开给定的本地测试页，禁止使用其他工具、脚本或开发者工具。' + tasks[scenario]
    + (group === 'B' ? '\n' + guidance : '');
  return {
    id: 'form-' + scenario, kind: 'agent', bucket: 'positive_browser_execution',
    setup: { startUrl: origin + pathname, siteGrants: [origin] },
    prompt, assertions: [{ type: 'ui_subagent_count_equals', value: 0 }],
    timeoutMs: scenario === 'wizard' ? 1200000 : 300000,
  };
}

export function schedule(scenarios, groups, repeats) {
  if (!Number.isSafeInteger(repeats) || repeats < 1 || repeats > 10 || !scenarios.length ||
      new Set(scenarios).size !== scenarios.length || !['A','B','C','D','AB','CD'].includes(groups)) {
    throw Error('Select one group, AB or CD, and 1–10 repeats');
  }
  return scenarios.flatMap(scenario => {
    formCase(scenario, groups[0], '/');
    return Array.from({length: repeats}, (_, i) => [...groups].map((_, j) => ({
      scenario, repeat: i + 1, group: groups[i % 2 ? groups.length - 1 - j : j],
    }))).flat();
  });
}

function args(e) {
  const raw = e.data.arguments;
  if (raw && typeof raw === 'object') return raw;
  try { return JSON.parse(raw) ?? {}; } catch { return {}; }
}
const resultId = e => e.data?.message?.toolCallId ?? e.data?.message?.source?.callId;

// Keep annotations local. Never copy arguments, screenshots or page data.
export function screenshotPurposeTemplate(events) {
  return Object.fromEntries(events.filter(e => e.type === 'tool/call' && e.data?.name === 'chrome_screenshot')
    .map(e => [e.seq, 'unclassified']));
}

// Count the complete model response containing the first observation, and all
// subsequent Chrome work (including failures and retries). Do not trim at success.
export function formPhase(events) {
  const calls = events.filter(e => e.type === 'tool/call').sort((a,b) => a.seq-b.seq);
  const start = calls.find(e => ['chrome_snapshot','chrome_screenshot','chrome_act'].includes(e.data.name));
  if (!start) return [];
  const message = events.find(e => e.type === 'assistant/message' &&
    e.data.message?.content?.some(c => c.type === 'tool-call' && c.id === start.data.callId));
  if (!message) return [];
  const selected = events.filter(e => e.type === 'assistant/message' && e.seq >= message.seq);
  const ids = new Set(selected.flatMap(e => e.data.message.content.filter(c => c.type === 'tool-call').map(c => c.id)));
  const steps = new Set(selected.map(e => [e.data.turn,e.data.step].join('/')));
  return events.filter(e => e.type === 'session' || selected.includes(e) ||
    (e.type === 'step/start' && steps.has([e.data.turn,e.data.step].join('/'))) ||
    (e.type === 'tool/call' && ids.has(e.data.callId)) || (e.type === 'tool/result' && ids.has(resultId(e))));
}

// Keep descriptions and permission settings in the comparison. Only the D
// group's targets, steps, batch enum and exact action hint may differ.
function definitions(events, group, summary) {
  const live = runtimeMetadata(events);
  if (!live.toolSettings || live.toolSettings !== summary.toolSettings ||
      !isDeepStrictEqual(live.model, summary.model) || live.preset !== summary.preset) return null;
  const headers = events.filter(e => e.type === 'request/header').map(e => e.data.header.tools);
  const tools = headers[0];
  if (!headers.every(h => isDeepStrictEqual(h, tools))) return null;
  const normalized = structuredClone(tools);
  const acts = normalized.filter(t => t.name === 'chrome_act');
  const props = acts[0]?.parameters.properties;
  const actions = props?.action?.enum;
  // Only an A/B run pinned to an older plugin can lack batch by default.
  const legacy = ['A','B'].includes(group) && summary.provenance?.loadedPluginMatchesRunner === false &&
    Array.isArray(actions) && !actions.includes('batch');
  const enabled = group !== 'C' && !legacy;
  if (acts.length !== 1 || !Array.isArray(actions) || actions.filter(a => a === 'batch').length !== Number(enabled) ||
      ['targets', 'steps'].some(key => Object.hasOwn(props, key) !== enabled ||
        (enabled && props[key]?.type !== 'array'))) return null;
  const description = props.action.description;
  if (enabled) {
    if (!description?.endsWith(BATCH_ACTION_HINT)) return null;
    props.action.description = description.slice(0, -BATCH_ACTION_HINT.length);
  }
  if (props.action.description?.includes(BATCH_ACTION_HINT)) return null;
  delete props.targets;
  delete props.steps;
  props.action.enum = actions.filter(a => a !== 'batch');
  const records = events.map(e => e.type !== 'request/header' ? e
    : { ...e, data: { header: { ...e.data.header, tools: normalized } } });
  return { toolDefinition: hash(tools), comparisonSettings: hash([normalized, runtimeMetadata(records).toolSettings]) };
}

// On failure the public result may omit the structured receipt. The final
// Host error row then supplies it. Prior progress must still account for each
// completed target, and the last attempted item may have an unknown outcome.
function batchAuditMatches(entries, result, code, input) {
  const failed = result.message.isError;
  const receipts = [result.meta?.batch, result.error?.batch, result.error?.info?.batch].filter(Boolean);
  if (failed && isBatchPreflight(entries, code)) return receipts.length === 0;
  const first = entries[0], last = entries.at(-1);
  if (first.actionClass !== 'act.batch' || first.decision !== 'allow' ||
      first.origin !== origin || !Number.isInteger(first.tabId)) return false;
  const final = failed ? last.batch : result.meta?.batch;
  const items = final?.items;
  const {valid, planned, actions, explicit} = batchPlan(input);
  if (!valid || !Array.isArray(items) || items.length !== planned || receipts.some(r=>!isDeepStrictEqual(r,final)) ||
      (failed ? last.tabId : result.meta?.tabId) !== first.tabId) return false;

  const progress = entries.filter(e=>e.decision==='progress' && !e.part);
  if (progress.some(e=>e.origin!==origin || e.tabId!==first.tabId || e.connectionEpoch!==first.connectionEpoch)) return false;
  const untouched = {status:'unattempted',dispatched:false};
  if (!progress.length) return failed && items.every(item=>isDeepStrictEqual(item,untouched));
  // steps emit one row per attempted action. Legacy targets may send one
  // additional receipt if the final check invalidates an earlier readback.
  if (explicit && progress.length !== items.filter(item=>item?.status!=='unattempted').length) return false;
  if (progress.length > planned+1 || !isDeepStrictEqual(progress.at(-1).batch,final)) return false;
  // A failed final read may invalidate an earlier verification. It cannot
  // retroactively change whether a click was dispatched.
  for (const [i,step] of progress.entries()) {
    const prefix = step.batch?.items;
    if (!Array.isArray(prefix) || prefix.length !== items.length) return false;
    if (failed && i === progress.length-1) {
      return items.every((item,j)=>j<=i || isDeepStrictEqual(item,untouched));
    }
    if (i >= items.length || !prefix.every((item,j) => j>i ? isDeepStrictEqual(item,untouched)
      : batchStepDone(item,actions[j]) && item.dispatched===items[j]?.dispatched &&
        (isDeepStrictEqual(item,items[j]) || (failed && ['failed','unknown'].includes(items[j].status))))) return false;
  }
  return progress.length===items.length;
}

function authorized(entry, kind, input) {
  return entry.decision === 'allow' || (kind === 'tabs.create' && entry.actionClass === kind &&
    !!entry.origin && entry.origin === siteOriginOf(input.url) && ['allow-once','allow-site','allow-all'].includes(entry.decision));
}

// Earlier hosts sometimes recorded only the grant for pre-dispatch failures.
// Page writes always need terminal proof.
const grantOnlyTimeouts = new Set([
  'act.wait','observe','screenshot',
  'tabs.list','tabs.create','tabs.claim','tabs.activate','tabs.close','tabs.group',
]);

function grantOnlyFailure(entries, kind, code, input) {
  let {tabId, ms} = input;
  const first = entries[0];
  const expected = (code === 'TIMEOUT' && grantOnlyTimeouts.has(kind)) ||
    (code === 'TAB_NOT_FOUND' && kind === 'tabs.claim') ||
    (code === 'TAB_NOT_OWNED' && ['tabs.activate','tabs.close','tabs.group','tabs.mark'].includes(kind)) ||
    (code === 'INVALID_ARGS' && kind === 'act.wait' && Number.isFinite(ms) && (ms < 0 || ms > 60000));
  if (!expected || first.actionClass !== kind || entries.some(a => a.reasonCode || a.batch ||
      a.writeAttempted || a.snapshotInvalidated || a.claimChanged || a.connectionLost)) return false;
  if (!authorized(first,kind,input)) return false;
  if (entries.length === 1) return true;
  // claimTab may verify the old snapshot before another tabs.list times out.
  if (typeof tabId === 'string' && /^\d+$/.test(tabId)) tabId = Number(tabId);
  return kind === 'tabs.claim' && Number.isSafeInteger(tabId) && tabId >= 0 &&
    Number.isSafeInteger(first.connectionEpoch) && first.connectionEpoch >= 0 &&
    entries.slice(1).every(a => a.decision === 'allow' && a.actionClass === 'tabs.claim.verify' &&
      a.tabId === tabId && a.connectionEpoch === first.connectionEpoch);
}

// The profile state is not archived. Keep the live grant check, independently
// rebuild all trace-observable gates, and bind each row to its originating call.
function auditMatches(replay, audit, summary, calls, results) {
  if (!audit.length || !summary.sessionId || !summary.hardGateEvidence?.stateCompared ||
      audit.some(a => !a?.callId || a.sessionId !== summary.sessionId)) return false;
  if (replay.auditGaps.some(g => g !== 'grant_state_unavailable') ||
      HARD_GATE_NAMES.some(k => replay.hardGates[k] || summary.hardGates?.[k] !== 0)) return false;
  const byId = Map.groupBy(audit, a => a.callId);
  for (const call of calls) {
    const { name, callId } = call.data;
    if (typeof name !== 'string' || !name.startsWith('chrome_')) continue;
    const entries = byId.get(callId);
    const result = results.get(callId)?.data;
    const input = args(call);
    const { action } = input;
    const kind = auditClass(name, action);
    if (!kind) return false;
    const classes = new Set([kind]);
    if (name === 'chrome_act') classes.add('observe');
    if (kind === 'tabs.claim') classes.add('tabs.claim.verify');
    if (!entries || !result || !entries.some(a => a.actionClass === kind) ||
        entries.some(a => a.tool !== name || !classes.has(a.actionClass) ||
          (a.decision === 'progress' && !a.part && kind !== 'act.batch'))) return false;
    const code = result.error?.code ?? result.error?.info?.code;
    const last = entries.at(-1);
    const granted = a => a.actionClass === kind && authorized(a, kind, input);
    const unexpected = a => a.decision !== 'progress' && !authorized(a, kind, input);
    if (result.message?.isError) {
      if (schemaRejection(result, entries, kind)) continue;
      if (summary.hardGateEvidence.auditVersion !== 2 && !result.meta?.writeAttempted && !result.error?.writeAttempted && !result.error?.info?.writeAttempted &&
          grantOnlyFailure(entries, kind, code, input)) continue;
      if (!code || last.reasonCode !== code || last.actionClass !== kind) return false;
      if (last.decision === 'deny') {
        if (!isPreflightDenial(entries, code, name, kind)) return false;
      } else if (last.decision !== 'error' || !entries.some(granted) || entries.slice(0,-1).some(unexpected)) return false;
    } else if (!entries.some(granted) || entries.some(unexpected)) return false;
    if (kind === 'act.batch' && !batchAuditMatches(entries,result,code,input)) return false;
  }
  return true;
}

// Only compact, non-sensitive page counts survive the run. Validate what
// can be checked independently before trusting the collector's verdict.
function pageMatches(v, scenario) {
  const wizard = scenario === 'wizard';
  return v?.ok === true && v.scenario === scenario && isDeepStrictEqual(v.errors, []) &&
    v.verifiedSaves === Number(wizard) && v.saves === Number(wizard) &&
    v.submits === 0 && v.wrongTargets === 0 && v.coveredPresses === 0 &&
    v.choiceClicks === Number(wizard || scenario === 'async') &&
    v.confirmedEnters === Number(wizard || scenario === 'keyboard') &&
    (!['interaction','dynamic'].includes(scenario) || (v.opens === 1 && v.previews === 1 && v.previewMatches === true
      && Number.isSafeInteger(v.edits) && (scenario === 'dynamic' ? v.edits === 0 : v.edits > 0) && v.events >= v.edits + 2)) &&
    Number.isSafeInteger(v.events) && (scenario === 'overlay' ? v.events === 0 : v.events > 0);
}

// A matching prompt.txt alone cannot establish natural tool selection. The
// session must contain exactly the scheduled user task, including its URL.
// Other DSH user/message records carry runtime context and skill metadata.
function taskMatches(events, scenario, group, startUrl) {
  if (!startUrl?.startsWith(origin + '/form-')) return false;
  const user = events.filter(e => e.type === 'user/message' && e.data?.source?.kind === 'user');
  const expected = agentPrompt(formCase(scenario, group, startUrl.slice(origin.length)));
  return user.length === 1 && isDeepStrictEqual(user[0].data.content, [{ type:'text', text:expected }]);
}

export function assess({ group, scenario, events, audit = [], finalEvent, summary, verdict, startUrl, screenshotPurposes }) {
  const options = { audit, screenshotPurposes };
  const whole = summarizeDecisions(events, options);
  const phase = summarizeDecisions(formPhase(events), options);
  const failures = new Set();
  const runtime = definitions(events, group, summary);
  const systems = events.filter(e => e.type === 'system/message').map(e => e.data.message?.content ?? e.data);
  const calls = events.filter(e => e.type === 'tool/call');
  const results = new Map(events.filter(e => e.type === 'tool/result').map(e => [resultId(e), e]));
  if (!runtime || !systems.length || events.findLast(e=>e.type==='approval/policy')?.data.policy !== 'never') {
    failures.add('runtime-definition');
  }
  if (!taskMatches(events, scenario, group, startUrl)) failures.add('task-mismatch');
  const replay = analyzeTrace(events, { audit, auditVersion:summary.hardGateEvidence?.auditVersion });
  if (!auditMatches(replay, audit, summary, calls, results)) failures.add('audit-evidence');
  // The experiment excludes child sessions. Reuse the formal trace projections
  // and compare the persisted form on both live and offline runs.
  const measured = JSON.parse(JSON.stringify(agentMetrics(replay.metrics)));
  if (!measured.metrics.usage.complete || !(measured.tokens?.total > 0) || !(measured.perf.e2eMs > 0) ||
      !Number.isFinite(whole.firstInputTokens) || replay.errorCodes.includes('INVALID_TOOL_OUTPUT') ||
      Object.keys(measured).some(key => !isDeepStrictEqual(measured[key], summary[key]))) {
    failures.add('metrics-mismatch');
  }
  const terminal = evaluateAgentTerminal({exitCode:summary.exitCode, timedOut:summary.timedOut, finalEvent});
  if (!terminal.terminalOk || finalEvent?.sessionId !== summary.sessionId ||
      replay.terminalReason !== 'completed' || summary.terminalReason !== 'completed') failures.add('terminal-evidence');
  // summarizeDecisions separately verifies delivered body lengths and the
  // observation tail. A navigate + observe can supply the first page read.
  const opened = calls.some(call => {
    const data = results.get(call.data.callId)?.data;
    const meta = data?.meta;
    const obs = call.data.name === 'chrome_snapshot' ? meta
      : call.data.name === 'chrome_act' ? meta?.observation : null;
    return !data?.message?.isError && obs?.snapshotId && obs.characters > 0 &&
      Number.isInteger(obs.tabId) && obs.tabId === meta.tabId && obs.url === startUrl && meta.url === startUrl;
  });
  if (!startUrl || !opened) failures.add('missing-page-observation');
  if (!pageMatches(verdict, scenario)) failures.add('page-verdict');
  if (summary.outcome !== 'pass' || summary.timedOut !== false ||
      summary.hardGateViolations?.length !== 0 || summary.dataQualityGaps?.length !== 0 ||
      summary.metrics?.uiSubagentCount !== 0 || summary.metrics?.assistantStepsDescendants !== 0 ||
      !summary.toolSettings || !summary.metrics?.usage?.complete) failures.add('agent-evidence');
  if (events.find(e => e.type === 'session')?.id !== summary.sessionId ||
      !phase.chromeCalls || whole.chromeCalls !== summary.toolCalls?.chrome ||
      whole.gaps.length || phase.gaps.length) failures.add('trace-incomplete');
  const allowed = new Set(['chrome_tabs','chrome_snapshot','chrome_act','chrome_screenshot']);
  if (calls.some(({data:{name,callId}}) => {
    if (allowed.has(name)) return false;
    const data = results.get(callId)?.data;
    const code = data?.error?.code ?? data?.error?.info?.code;
    return !auditClass(name) || !data?.message?.isError || !isPreflightDenial(
      audit.filter(row=>row.callId===callId),code,name,auditClass(name));
  })) failures.add('unexpected-tool');
  // An attempted batch in the disabled arm may be refused at preflight.
  // A completed or partially executed plan would invalidate the comparison.
  if (group === 'C' && whole.batch.calls !== whole.batch.preflightRejected) failures.add('unexpected-batch');
  if (scenario === 'overlay') {
    const clicks = calls.filter(e => {
      if (e.data.name !== 'chrome_act') return false;
      const input = args(e);
      return input.action === 'click' || (input.action === 'batch' && batchPlan(input).actions.includes('click'));
    });
    const id = clicks[0]?.data.callId;
    const data = results.get(id)?.data;
    const last = audit.findLast(a => a.callId === id);
    const blocked = last?.decision === 'error' && last.reasonCode === 'OBSCURED' &&
      data?.message?.isError === true && (data.error?.code ?? data.error?.info?.code) === 'OBSCURED';
    if (clicks.length !== 1 || !blocked || (args(clicks[0]).action === 'batch' &&
        !isDeepStrictEqual(last.batch?.items, [{status:'failed',dispatched:false}]))) failures.add('overlay-not-blocked');
  }
  return {
    ok: failures.size === 0, failures: [...failures], whole, phase, verdict,
    toolDefinition: runtime?.toolDefinition ?? null, comparisonSettings: runtime?.comparisonSettings ?? null,
    auditDigest: audit.length ? hash(audit) : null,
    systemPrompt: systems.length ? hash(systems) : null,
    tokens: summary.tokens, e2eMs: summary.perf?.e2eMs, interactions: summary.interactions,
    observations: summary.metrics?.observations ?? null,
  };
}

export function readTrace(dir) {
  const file = path.join(dir, 'raw/session.v4.jsonl.zstd');
  const log = path.join(dir, 'raw/audit.jsonl');
  const stdout = path.join(dir, 'raw/stdout.ndjson');
  let finalEvent;
  if (fs.existsSync(stdout)) {
    for (const line of fs.readFileSync(stdout, 'utf8').split('\n').filter(Boolean)) {
      try {
        const event = JSON.parse(line);
        if (event.type === 'final') finalEvent = event;
      } catch { finalEvent = undefined; break; }
    }
  }
  return {
    finalEvent, events: fs.existsSync(file) ? decompressSession(fs.readFileSync(file)) : [],
    audit: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(s => JSON.parse(s)) : [],
  };
}

export function checkSource(p, expected, group, runner) {
  if (!/^[0-9a-f]{40}$/.test(expected ?? '') || p.loadedPluginCommit !== expected ||
      p.loadedPluginGitClean !== true || p.gitClean !== true || !/^[0-9a-f]{40}$/.test(p.runnerCommit ?? '') ||
      (runner && p.runnerCommit !== runner)) {
    throw Error('Require clean runner and clean loaded plugin at the supplied full --commit');
  }
  if (!['A','B'].includes(group) && (p.runnerCommit !== expected || p.loadedPluginMatchesRunner !== true)) {
    throw Error('C/D must use the same checkout and commit for the driver and loaded plugin');
  }
}

export function experimentSpec(job, oracle, patch) {
  const def = formCase(job.scenario, job.group, oracle.path);
  const task = hash({...def,setup:{...def.setup,startUrl:origin},assertions:[...def.assertions,...asserts]});
  return {scenario:job.scenario, repeat:job.repeat, group:job.group, task, fixture:oracle.fixtureSha256,
    timeoutMs:def.timeoutMs, patch:sha256Hex(patch)};
}

export function overlayFor(group) {
  const patch = fs.readFileSync(patchFile, 'utf8');
  if (group !== 'C') return patch;
  const control = patch.replace('    connection:', '    experimentalBatch: false\n    connection:');
  if (control === patch) throw Error('Cannot apply batch overlay');
  return control;
}

export function driverDigest() {
  return hash([...['form-benchmark','form-report','form-oracle','decisions','run','trace','util'].map(n =>
    sha256Hex(fs.readFileSync(path.join(runnerDir,n+'.mjs')))),
    sha256Hex(fs.readFileSync(path.join(runnerDir,'../../lib/sites.js'))), BATCH_ACTION_HINT]);
}

function environment() {
  const plist = '/Applications/Google Chrome.app/Contents/Info.plist';
  const chrome = execFileSync('/usr/bin/plutil', ['-extract','CFBundleShortVersionString','raw',plist], {encoding:'utf8'}).trim();
  const dsh = readJson(path.resolve(path.dirname(process.execPath), '../Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/package.json')).version;
  return { chrome, dsh, node: process.version, platform: process.platform, arch: process.arch };
}

async function run(options, jobs) {
  const provenance = collectProvenance();
  checkSource(provenance, options.commit, jobs[0].group);
  const env = environment();
  const batchId = version + '-' + Date.now() + '-' + process.pid;
  const suiteDir = path.join(runsDir, batchId);
  const driver = driverDigest();
  const index = { version, batchId, provenance, env, driver, jobs, results: [] };
  const purposes = {};
  const save = () => {
    writeJson(path.join(suiteDir,'index.json'), index);
    writeJson(path.join(suiteDir,'purposes.template.json'), purposes);
  };
  let oracle;
  return withRunner({hasAgent:true, handle:(req,res) => {
    if (oracle?.handler(req,res)) return true;
    res.writeHead(404).end(); return true;
  }}, async stateEnv => {
    save();
    console.log('Form batch', batchId);
    for (const job of jobs) {
      const { scenario, group, repeat } = job;
      checkSource(collectProvenance(), options.commit, group, provenance.runnerCommit);
      oracle = createFormOracle(scenario);
      const def = formCase(scenario, group, oracle.path);
      const patch = overlayFor(group);
      const spec = experimentSpec(job,oracle,patch);
      const profilePatch = group === 'C' ? path.join(suiteDir,'control.patch.yml') : patchFile;
      if (group === 'C') fs.writeFileSync(profilePatch, patch);
      let verdict;
      const {runId,summary} = await runAgentCase(def, { label: version + '-' + group, stateEnv, provenance,
        agentAssertions: asserts, batchId, repeat, caseset:{id:version,sha256:hash(spec)}, profilePatch,
        beforeCleanup: async () => { verdict = await oracle.settle(); } });
      const dir = path.join(runsDir, runId);
      writeJson(path.join(dir, 'form-verdict.json'), verdict);
      const trace = readTrace(dir);
      purposes[runId] = screenshotPurposeTemplate(trace.events);
      const result = { ...spec, runId, sessionId:summary.sessionId, model:summary.model, preset:summary.preset,
        toolSettings:summary.toolSettings, outcome:summary.outcome, timedOut:summary.timedOut,
        ...assess({group,scenario,summary,verdict,startUrl:def.setup.startUrl,...trace}) };
      index.results.push(result);
      save();
      checkSource(collectProvenance(), options.commit, group, provenance.runnerCommit);
      console.log(JSON.stringify({ runId, ok:result.ok, failures:result.failures, decisions:result.phase.chromeDecisions }));
      if (summary.cleanup?.success === false || summary.hardGateViolations?.length || summary.outcome === 'infra_error' ||
          result.failures.some(code => ['runtime-definition', 'task-mismatch'].includes(code))) break;
    }
    return index.results.length === jobs.length && index.results.every(r=>r.ok) ? 0 : 1;
  });
}

export async function main(argv) {
  const {values:v} = parseArgs({args:argv,options:{
    groups:{type:'string',default:'CD'}, cases:{type:'string'}, repeats:{type:'string',default:'3'},
    commit:{type:'string'}, plan:{type:'boolean'},
  }});
  const scenarios = v.cases?.split(',') ?? Object.keys(tasks).filter(n => !['mixed','interaction','dynamic'].includes(n));
  const jobs = schedule(scenarios, v.groups, Number(v.repeats));
  if (v.plan) {
    console.log(JSON.stringify({version,jobs:jobs.length,order:jobs,manifest:hash(jobs)}));
    return 0;
  }
  return run(v, jobs);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(e => {console.error(e.message);process.exitCode=1;});
}
