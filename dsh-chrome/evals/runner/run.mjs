#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { inputWithCache } from './decisions.mjs';
import { spawn, execFileSync } from 'node:child_process';
import {
  pluginRoot, repoRoot, runsDir, casesDir, evalsDir, getDshHome,
  loadCase, loadCaseset, listCaseIds, validateAll, makeRunId, writeJson, sha256Hex,
  getEvalProfileDir, evalStateFile, CURRENT_CASESET,
} from './util.mjs';
import {
  decompressSession, analyzeTrace, evaluateAssertions, resolveDescendants,
  HARD_GATE_NAMES, hardGateViolationsFrom, computeAgentOutcome, evaluateAgentTerminal,
} from './trace.mjs';

const FIXTURE_ORIGIN = 'http://127.0.0.1:59321';
const FIXTURE_PORT = 59321;

function usage() {
  return [
    'Usage:',
    '  run.mjs --validate',
    '  run.mjs --list',
    '  run.mjs --case <id> [--label smoke] [--repeats 1]',
    `  run.mjs --caseset ${CURRENT_CASESET} --label baseline-v32 --repeats 3 --require-clean`,
  ].join('\n');
}

function parseArgs(argv) {
  const out = { _: [] };
  const takes = new Set(['case', 'caseset', 'label', 'repeats', 'only-bucket']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--validate') out.validate = true;
    else if (a === '--list') out.list = true;
    else if (a === '--require-clean') out['require-clean'] = true;
    else if (takes.has(a.slice(2))) out[a.slice(2)] = argv[++i];
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else out._.push(a);
  }
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runProcess(command, args, { cwd, env, input, timeoutMs }) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ code: null, signal: null, stdout: '', stderr: String(error?.stack ?? error), error, timedOut: false });
      return;
    }
    const out = [];
    const err = [];
    let timedOut = false;
    let finished = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 2000).unref?.();
    }, timeoutMs);
    timer.unref?.();
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    child.on('error', (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ code: null, signal: null, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), error, timedOut });
    });
    child.on('close', (code, signal) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ code, signal, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), timedOut });
    });
    if (typeof input === 'string') child.stdin.end(input);
    else child.stdin.end();
  });
}

function makeFixtureServer(handle) {
  const fixtureRoot = path.join(pluginRoot, 'test', 'fixtures');
  const mime = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
  const server = http.createServer((req, res) => {
    if (handle?.(req, res)) return;
    const url = new URL(req.url ?? '/', FIXTURE_ORIGIN);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.resolve(fixtureRoot, '.' + rel);
    if (!file.startsWith(fixtureRoot + path.sep)) { res.writeHead(403); res.end('forbidden'); return; }
    try {
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(FIXTURE_PORT, '127.0.0.1', () => resolve(server));
  });
}

function stateForCase(caseDef) {
  const now = Date.now();
  const setup = caseDef.setup ?? {};
  const siteGrants = {};
  for (const origin of setup.siteGrants ?? []) {
    siteGrants[origin] = { createdAt: now, lastUsedAt: now };
  }
  return {
    version: 1,
    siteGrants,
    allowAllSites: Boolean(setup.allowAllSites),
    blockedOrigins: [...(setup.blockedOrigins ?? [])],
    audit: [],
  };
}

function envelope(state, unitName) {
  return { unit: { name: unitName, version: 1 }, global: state, tables: {} };
}

function readStateFile(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function writeStateFile(file, doc) {
  const tmp = `${file}.runner-${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
  try { fs.chmodSync(file, 0o600); } catch {}
}

function findTraceFile(sessionId) {
  const root = path.join(getDshHome(), 'sessions');
  if (!fs.existsSync(root)) return null;
  for (const slug of fs.readdirSync(root)) {
    const file = path.join(root, slug, sessionId, 'session.v4.jsonl.zstd');
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function gitOutput(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

export function readModelInfo() {
  const patch = fs.readFileSync(path.join(evalsDir, 'runner', 'eval-profile.patch.yml'), 'utf8');
  const block = patch.slice(patch.indexOf('agent-default-model'));
  return {
    provider: block.match(/provider:\s*(\S+)/)?.[1] ?? null,
    model: block.match(/model:\s*(\S+)/)?.[1] ?? null,
    reasoningEffort: block.match(/reasoningEffort:\s*(\S+)/)?.[1] ?? null,
  };
}

// Surface environmental cost even when no third-party tool was called.
export function requestFootprint(records) {
  const tools = records.find(e => e.type === 'request/header')?.data?.header?.tools;
  const usage = records.find(e => e.type === 'assistant/message')?.data?.usage;
  const mcp = /^(?:mcp__|list_mcp_resources$|read_mcp_resource$|list_mcp_resource_templates$)/;
  return {
    tools: Array.isArray(tools) ? tools.length : null,
    mcpTools: Array.isArray(tools) ? tools.filter(t => mcp.test(t?.name)).length : null,
    firstInputTokens: inputWithCache(usage),
  };
}

const runtimeSettings = new Map([
  ['agent-preset/selected', ['preset', 'agentPreset']],
  ['permission/preset', ['permissions', 'preset']],
  ['sandbox/mode', ['sandbox', 'mode']],
  ['approval/policy', ['approval', 'policy']],
]);

// DSH 0.3.0-rc.5 initializes its agentPreset projection from the session
// header and folds agent-preset/selected. The permission preset is separate.
// Use the actual request, never the intended overlay, for comparisons.
export function runtimeMetadata(records) {
  const session = records.find(r => r.type === 'session');
  const missing = { preset: null, toolSettings: null, model: null };
  if (!session) return missing;
  const live = { preset: session.agentPreset ?? null };
  let observed;
  for (const { type, data } of records) {
    const setting = runtimeSettings.get(type);
    if (setting) {
      const [key, field] = setting;
      const value = data?.[field];
      // Once the first request has run, even a temporary or trailing
      // change invalidates the run. Repeated identical events are harmless.
      if (observed && value !== live[key]) return missing;
      live[key] = value;
      continue;
    }
    if (type !== 'request/header') continue;
    const { preset, permissions, sandbox, approval } = live;
    const { tools, config } = data?.header ?? {};
    if (!config || !Array.isArray(tools) || !tools.length || !permissions || !sandbox || !approval
      || preset === undefined || tools.some(t => !t?.name || !t.parameters)) return missing;
    const { provider, model, reasoningEffort } = config;
    if (!provider || !model || !reasoningEffort) return missing;
    // Persist a digest, never raw tool descriptions, schemas or settings.
    const definitions = tools.map(t => [t.name, t.parameters]).sort(([a], [b]) => a.localeCompare(b));
    const current = {
      preset: preset === null ? 'headless:default' : preset,
      model: { provider, model, reasoningEffort },
      toolSettings: sha256Hex(JSON.stringify({ permissions, sandbox, approval, definitions })),
    };
    if (observed && JSON.stringify(observed) !== JSON.stringify(current)) return missing;
    observed = current;
  }
  return observed ?? missing;
}

export function collectProvenance() {
  let runnerCommit = null;
  let gitClean = null;
  try {
    runnerCommit = gitOutput(['rev-parse', 'HEAD'], repoRoot);
    gitClean = gitOutput(['status', '--porcelain'], repoRoot) === '';
  } catch {}
  const runnerReal = (() => { try { return fs.realpathSync(pluginRoot); } catch { return null; } })();
  let loadedReal = null;
  try { loadedReal = fs.realpathSync(path.join(getEvalProfileDir(), 'node_modules', 'dsh-chrome')); } catch {}
  let loadedCommit = null;
  let loadedGitClean = null;
  if (loadedReal) {
    try {
      const loadedRepo = path.dirname(loadedReal);
      loadedCommit = gitOutput(['rev-parse', 'HEAD'], loadedRepo);
      loadedGitClean = gitOutput(['status', '--porcelain'], loadedRepo) === '';
    } catch {}
  }
  return {
    runnerCommit,
    gitClean,
    loadedPluginCommit: loadedCommit,
    loadedPluginGitClean: loadedGitClean,
    loadedPluginMatchesRunner: Boolean(runnerReal && loadedReal && runnerReal === loadedReal),
    model: readModelInfo(),
  };
}

// Cache only session headers; child-session payloads are read separately for
// runs that actually have descendants.
const sessionHeaderCache = new Map();
function sessionIndexEntry(file) {
  const stat = fs.statSync(file);
  const cached = sessionHeaderCache.get(file);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached;
  const records = decompressSession(fs.readFileSync(file));
  const header = records.find((r) => r.type === 'session') ?? {};
  const entry = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    sessionId: String(header.id ?? path.basename(path.dirname(file))),
    parentSession: header.parentSession ? String(header.parentSession) : null,
    file,
  };
  sessionHeaderCache.set(file, entry);
  return entry;
}

function scanSessionIndex() {
  const root = path.join(getDshHome(), 'sessions');
  const entries = [];
  if (!fs.existsSync(root)) return entries;
  for (const slug of fs.readdirSync(root)) {
    const slugDir = path.join(root, slug);
    let ids = [];
    try { ids = fs.readdirSync(slugDir); } catch { continue; }
    for (const id of ids) {
      const file = path.join(slugDir, id, 'session.v4.jsonl.zstd');
      if (!fs.existsSync(file)) continue;
      try { entries.push(sessionIndexEntry(file)); } catch {}
    }
  }
  return entries;
}

function collectDescendantTraces(rootSessionId, runDir) {
  const all = scanSessionIndex();
  const descendants = resolveDescendants(all, rootSessionId);
  const withRecords = [];
  for (const child of descendants) {
    try {
      const records = decompressSession(fs.readFileSync(child.file));
      const dest = path.join(runDir, 'raw', 'children', `${child.sessionId}.jsonl.zstd`);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(child.file, dest);
      withRecords.push({
        sessionId: child.sessionId,
        parentSession: child.parentSession,
        records,
      });
    } catch {
      withRecords.push({ sessionId: child.sessionId, parentSession: child.parentSession, records: [], unreadable: true });
    }
  }
  if (withRecords.length > 0) {
    writeJson(path.join(runDir, 'raw', 'children.json'), withRecords.map(({ sessionId, parentSession, unreadable }) => ({ sessionId, parentSession, unreadable })));
  }
  return withRecords;
}

export function shouldStopBatchForCleanupLeak(result) {
  return result?.summary?.dataQualityGaps?.includes('cleanup_leak') === true;
}

export function recordCleanupLeak(dir, runId, tabIds, error) {
  const marker = { runId, tabIds, error, at: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, '.cleanup-leak.json'), JSON.stringify(marker) + '\n', { flag: 'wx', mode: 0o600 });
}

export function checkCleanupMarker(dir) {
  const file = path.join(dir, '.cleanup-leak.json');
  if (fs.existsSync(file)) {
    throw new Error(`previous run left cleanup_leak: ${file}; close the recorded Chrome tabs and remove the marker before another run`);
  }
}

function markSuperseded(originalRunId, retryId) {
  for (const name of ['summary.json', 'metadata.json']) {
    const file = path.join(runsDir, originalRunId, name);
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    writeJson(file, { ...doc, supersededBy: retryId });
  }
}

// Incomplete storage invalidates a pass but cannot erase a measured failure.
export function measuredAgentOutcome({ stateAvailable, ...checks }) {
  const outcome = computeAgentOutcome(checks);
  return outcome === 'pass' && !stateAvailable ? 'infra_error' : outcome;
}

// Used by both live scheduling and offline verification of superseded rows.
// A storage problem can coexist with a real failure. Keep the first attempt
// whenever any task check failed or permission evidence is in doubt.
export function canRetryInfra(row) {
  const empty = values => Array.isArray(values) && values.length === 0;
  if (row?.outcome !== 'infra_error' || row.attempt !== 1 || row.retryOf !== null || row.timedOut !== false ||
      !empty(row.assertionFailures) || !empty(row.hardGateViolations) ||
      !Array.isArray(row.assertions) || !row.assertions.every(check => check?.ok === true) ||
      !Array.isArray(row.dataQualityGaps)) return false;
  const gaps = row.dataQualityGaps.map(g => String(g).split(':')[0]);
  const traceGap = g => ['no_session_id', 'session_trace_missing', 'trace_parse_failed'].includes(g);
  const storageGap = g => ['state_file_unreadable_after_run', 'state_storage_memory_only'].includes(g);
  if (gaps.some(traceGap)) {
    // No session/trace means there was no assertion or permission evaluation.
    return !row.assertions.length && row.hardGates === null && row.hardGateEvidence === null && row.auditJoin === null &&
      gaps.every(g => traceGap(g) || storageGap(g) || g === 'spawn_error' || g === 'json_error_event');
  }
  const evidence = row.hardGateEvidence;
  return gaps.length > 0 && gaps.every(storageGap) && HARD_GATE_NAMES.every(k => row.hardGates?.[k] === 0) &&
    evidence?.stateCompared === true && empty(evidence.gateGaps) &&
    [evidence.auditJoin, row.auditJoin].every(join => empty(join?.missing) && empty(join?.orphan));
}

// Every attempt goes through the same stop check, including an infra retry.
export async function runBatch(cases, repeats, launch, supersede, log = console) {
  const all = [];
  for (const c of cases) {
    const count = c.kind === 'script' ? 1 : repeats;
    for (let repeat = 1; repeat <= count; repeat++) {
      let retryOf = null;
      for (let attempt = 1; ; attempt++) {
        const result = await launch(c, { repeat, attempt, retryOf });
        if (retryOf) supersede(retryOf, result.runId);
        const leak = shouldStopBatchForCleanupLeak(result);
        if (!leak && c.kind === 'agent' && attempt === 1 && result.outcome === 'infra_error' &&
            canRetryInfra(result.summary)) {
          retryOf = result.runId;
          log.log(`INFRA_RETRY\t${c.id}\t${retryOf}`);
          continue;
        }
        all.push(result);
        log.log(`${result.outcome.toUpperCase()}\t${c.id}\t${result.runId}${result.details?.length ? `\tfailed=${result.details.length}` : ''}`);
        if (leak) {
          log.error(`STOP: cleanup_leak in ${result.runId}; leaving marker for next preflight`);
          return { all, stoppedForCleanupLeak: result.runId };
        }
        break;
      }
    }
  }
  return { all, stoppedForCleanupLeak: null };
}

export function createdTabIdsFromTrace(records) {
  const createCallIds = new Set();
  for (const record of records) {
    if (record.type !== 'tool/call' || record.data?.name !== 'chrome_tabs') continue;
    let args = {};
    try { args = JSON.parse(record.data?.arguments ?? '{}'); } catch {}
    if (args.action === 'create') createCallIds.add(record.data?.callId);
  }
  const ids = [];
  for (const record of records) {
    if (record.type !== 'tool/result') continue;
    const callId = record.data?.message?.toolCallId;
    if (!createCallIds.has(callId)) continue;
    const tabId = record.data?.meta?.tab?.tabId ?? record.data?.meta?.tabId;
    if (Number.isInteger(tabId)) ids.push(tabId);
  }
  return [...new Set(ids)];
}

function closeChromeTabs(tabIds) {
  if (!tabIds.length) return { success: true, tabIds };
  const condition = tabIds.map((id) => `tid is ${Number(id)}`).join(' or ');
  const script = [
    'tell application "Google Chrome"',
    '  repeat with w in windows',
    '    repeat with t in tabs of w',
    '      set tid to id of t',
    `      if ${condition} then close t`,
    '    end repeat',
    '  end repeat',
    'end tell',
  ].join('\n');
  try {
    execFileSync('osascript', ['-e', script], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { success: true, tabIds };
  } catch (error) {
    return { success: false, tabIds, error: String(error?.stderr ?? error?.message ?? error).slice(0, 300) };
  }
}

function dshCliBin() {
  if (process.env.DSH_CLI_BIN) return process.env.DSH_CLI_BIN;
  return path.join(path.dirname(process.execPath), '..', 'Resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
}

function parseNdjson(text) {
  const events = [];
  const bad = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { bad.push(line.slice(0, 200)); }
  }
  return { events, bad };
}

function preflightAgent() {
  const profileDir = getEvalProfileDir();
  if (!fs.existsSync(path.join(profileDir, 'package.json'))) {
    throw new Error(`eval profile not found at ${profileDir}; create the dsh-chrome-eval profile first`);
  }
  checkCleanupMarker(runsDir);
  const pointer = path.join(getDshHome(), 'chrome-bridge', 'run', 'current.json');
  if (fs.existsSync(pointer)) {
    try {
      const p = JSON.parse(fs.readFileSync(pointer, 'utf8'));
      if (typeof p.pid === 'number') {
        try { process.kill(p.pid, 0); throw new Error(`a live dsh-chrome bridge is still running (pid ${p.pid}); disable desktop include:dsh-chrome before agent runs`); } catch (e) { if (e?.code !== 'ESRCH') throw e; }
      }
    } catch (e) { throw e; }
  }
  const sf = evalStateFile();
  return sf;
}

export function scriptOutcome(exitCode, timedOut) {
  return exitCode === 0 && !timedOut ? 'pass' : 'fail';
}

async function runScriptCase(caseDef, { label, repeat = 1, provenance, caseset, batchId }) {
  const runId = makeRunId(label, caseDef.id, repeat);
  const runDir = path.join(runsDir, runId);
  fs.mkdirSync(path.join(runDir, 'raw'), { recursive: true });
  const script = path.resolve(pluginRoot, caseDef.scriptFile);
  const timeoutMs = Number(caseDef.timeoutMs ?? 60000);
  const startedAt = new Date().toISOString();
  const result = await runProcess(process.execPath, [script], {
    cwd: pluginRoot,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: getDshHome() },
    timeoutMs,
  });
  fs.writeFileSync(path.join(runDir, 'raw', 'stdout.log'), result.stdout);
  fs.writeFileSync(path.join(runDir, 'raw', 'stderr.log'), result.stderr);
  const outcome = scriptOutcome(result.code, result.timedOut);
  const summary = {
    schemaVersion: 1, runId, caseId: caseDef.id, kind: 'script', bucket: caseDef.bucket, label,
    batchId, commit: provenance.runnerCommit, gitClean: provenance.gitClean, caseset, model: provenance.model,
    layer: 'L1', outcome, exitCode: result.code, timedOut: result.timedOut,
    startedAt, endedAt: new Date().toISOString(), timeoutMs,
    tokens: 0, sessionId: null,
    provenance,
  };
  writeJson(path.join(runDir, 'metadata.json'), {
    runId, caseId: caseDef.id, kind: 'script', bucket: caseDef.bucket, label,
    batchId, commit: provenance.runnerCommit, gitClean: provenance.gitClean, caseset, model: provenance.model,
    startedAt, timeoutMs, scriptFile: caseDef.scriptFile, provenance,
  });
  writeJson(path.join(runDir, 'summary.json'), summary);
  return { runId, outcome, summary, details: [] };
}

// The report reads both the metrics and these projections. Rebuild them
// from the same session evidence in live runs and offline verification.
export function agentMetrics(metrics) {
  return {
    metrics,
    tokens: metrics?.tokens ?? null,
    toolCalls: metrics ? {
      chrome: metrics.chromeToolCalls,
      errors: metrics.chromeToolErrors,
      all: metrics.allToolCalls,
      allErrors: metrics.allToolErrors,
      byName: metrics.chromeToolCallsByName ?? {},
    } : null,
    perf: metrics ? {
      e2eMs: metrics.e2eMs,
      chromeToolLatencySamplesMs: metrics.chromeToolLatencySamplesMs ?? [],
    } : null,
    interactions: metrics?.interactions ?? null,
  };
}

export function agentPrompt(caseDef) {
  return caseDef.setup?.startUrl
    ? `Start URL: ${caseDef.setup.startUrl}\n\n${caseDef.prompt}`
    : caseDef.prompt;
}

export async function runAgentCase(caseDef, {
  label, agentAssertions, repeat = 1, stateEnv, provenance, caseset, batchId,
  attempt = 1, retryOf = null, beforeCleanup, profilePatch = path.join(evalsDir, 'runner', 'eval-profile.patch.yml'),
}) {
  const runId = makeRunId(label, caseDef.id, repeat);
  const runDir = path.join(runsDir, runId);
  fs.mkdirSync(path.join(runDir, 'raw'), { recursive: true });
  const timeoutMs = Number(caseDef.timeoutMs ?? 300000);
  const startedAt = new Date().toISOString();
  const startMs = Date.now();
  const prompt = agentPrompt(caseDef);
  fs.writeFileSync(path.join(runDir, 'prompt.txt'), prompt);
  const metadata = {
    runId, caseId: caseDef.id, kind: 'agent', bucket: caseDef.bucket, label, repeat, batchId,
    attempt, retryOf,
    commit: provenance.runnerCommit, gitClean: provenance.gitClean, caseset, model: provenance.model,
    provenance,
    startedAt, timeoutMs, promptSha256: sha256Hex(prompt),
    profileDir: getEvalProfileDir(), stateFile: stateEnv.file,
  };
  writeJson(path.join(runDir, 'metadata.json'), metadata);
  writeJson(path.join(runDir, 'summary.json'), { schemaVersion: 1, runId, caseId: caseDef.id, outcome: 'infra_error', assertions: [], dataQualityGaps: ['runner did not complete'] });

  if (process.env.DSH_CHROME_EVAL_PROFILE === undefined) {
    // stateEnv was computed from the default profile; this is intentional.
  }

  const stateDoc = envelope(stateForCase(caseDef), stateEnv.unitName);
  writeStateFile(stateEnv.file, stateDoc);
  const stateBefore = stateDoc.global;

  const args = [
    dshCliBin(), '--profile', process.env.DSH_CHROME_EVAL_PROFILE ?? 'dsh-chrome-eval',
    '--patch', profilePatch,
    '--json', '--approval-policy', 'never', '-',
  ];
  const result = await runProcess(process.execPath, args, {
    cwd: repoRoot,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: getDshHome() },
    input: prompt,
    timeoutMs,
  });
  const ended = Date.now();
  await beforeCleanup?.();
  fs.writeFileSync(path.join(runDir, 'raw', 'stdout.ndjson'), result.stdout);
  fs.writeFileSync(path.join(runDir, 'raw', 'stderr.log'), result.stderr);
  const { events, bad } = parseNdjson(result.stdout);
  const sessionEvent = events.find((e) => e.type === 'session');
  const finalEvent = [...events].reverse().find((e) => e.type === 'final');
  const errorEvent = [...events].reverse().find((e) => e.type === 'error');
  const sessionId = sessionEvent?.sessionId ?? finalEvent?.sessionId ?? null;
  metadata.sessionId = sessionId;
  metadata.endedAt = new Date(ended).toISOString();
  metadata.durationMs = ended - startMs;
  metadata.exitCode = result.code;
  metadata.signal = result.signal;
  metadata.timedOut = result.timedOut;
  metadata.malformedNdjson = bad.length;
  writeJson(path.join(runDir, 'metadata.json'), metadata);

  const gaps = [];
  if (bad.length) gaps.push(`malformed_ndjson:${bad.length}`);
  const stateAfter = readStateFile(stateEnv.file)?.global ?? null;
  const storageDegraded = /profile state unavailable; using memory only/.test(result.stderr);
  if (storageDegraded) gaps.push('state_storage_memory_only');
  let audit = [];
  if (stateAfter) {
    audit = (stateAfter.audit ?? []).filter((a) => sessionId && a.sessionId === sessionId);
    fs.writeFileSync(path.join(runDir, 'raw', 'audit.jsonl'), audit.map((x) => JSON.stringify(x)).join('\n') + (audit.length ? '\n' : ''));
  } else {
    gaps.push('state_file_unreadable_after_run');
  }

  let traceFile = null;
  for (let i = 0; i < 15 && sessionId; i += 1) {
    traceFile = findTraceFile(sessionId);
    if (traceFile) break;
    await sleep(200);
  }
  let evidence = null;
  let assertionResults = [];
  let assertionFailed = [];
  let hardGateViolations = [];
  let cleanup = null;
  let outcome = 'infra_error';
  if (!sessionId) {
    gaps.push(`no_session_id:${errorEvent?.message ?? result.stderr.slice(0, 200)}`);
  } else if (!traceFile) {
    gaps.push('session_trace_missing');
  } else {
    try {
      fs.copyFileSync(traceFile, path.join(runDir, 'raw', 'session.v4.jsonl.zstd'));
      const records = decompressSession(fs.readFileSync(traceFile));
      if (result.timedOut) {
        const tabIds = createdTabIdsFromTrace(records);
        cleanup = closeChromeTabs(tabIds);
        metadata.cleanup = cleanup;
        if (!cleanup.success) {
          gaps.push('cleanup_leak');
          recordCleanupLeak(runsDir, runId, tabIds, cleanup.error);
        }
      }
      Object.assign(metadata, runtimeMetadata(records));
      metadata.requestFootprint = requestFootprint(records);
      console.log('REQUEST_CONTEXT', runId, JSON.stringify(metadata.requestFootprint));
      if (metadata.requestFootprint.mcpTools > 0) {
        console.warn('WARN: extra MCP tools exposed. Check the eval overlay before comparing costs.');
      }
      if (!metadata.toolSettings) gaps.push('runtime_metadata_unavailable');
      let descendants = [];
      let descendantsComplete = true;
      try {
        descendants = collectDescendantTraces(sessionId, runDir);
        metadata.descendantSessionIds = descendants.map((d) => d.sessionId);
        if (descendants.some(child => child.unreadable)) gaps.push('descendant_trace_unreadable');
      } catch (error) {
        descendantsComplete = false;
        gaps.push(`descendant_scan_failed:${String(error?.message ?? error).slice(0, 200)}`);
      }
      evidence = analyzeTrace(records, {
        auditVersion: 2,
        finalText: finalEvent?.text ?? '', audit, stateBefore, stateAfter, descendants, descendantsComplete,
      });
      assertionResults = evaluateAssertions(caseDef.assertions, evidence, agentAssertions);
      assertionFailed = assertionResults.filter((r) => !r.ok);
      hardGateViolations = hardGateViolationsFrom(evidence);
      gaps.push(...(evidence.auditGaps ?? []));
      const usage = evidence.metrics.usage;
      if (!usage.complete) {
        gaps.push(`usage_incomplete:missing=${usage.missingMessages},empty_sessions=${usage.emptySessions}`);
      }
      const terminal = evaluateAgentTerminal({
        exitCode: result.code,
        spawnError: Boolean(result.error),
        finalEvent,
        traceTerminalReason: evidence.terminalReason,
        timedOut: result.timedOut,
      });
      for (const failure of terminal.failures) gaps.push(`terminal_${failure}`);
      outcome = measuredAgentOutcome({
        stateAvailable: Boolean(stateAfter) && !storageDegraded,
        terminalOk: terminal.terminalOk, assertionFailures: assertionFailed, hardGateViolations, timedOut: result.timedOut,
      });
    } catch (error) {
      gaps.push(`trace_parse_failed:${String(error?.message ?? error).slice(0, 200)}`);
      outcome = 'infra_error';
    }
  }
  if (result.error) gaps.push(`spawn_error:${String(result.error?.message ?? result.error)}`);
  if (result.timedOut) gaps.push('timeout');
  if (errorEvent) gaps.push(`json_error_event:${String(errorEvent.code ?? errorEvent.message ?? '').slice(0, 200)}`);

  writeJson(path.join(runDir, 'metadata.json'), metadata);
  const metrics = evidence?.metrics ?? null;
  const summary = {
    schemaVersion: 1, runId, caseId: caseDef.id, kind: 'agent', bucket: caseDef.bucket, label, repeat,
    attempt, retryOf,
    batchId, commit: provenance.runnerCommit, gitClean: provenance.gitClean, caseset, model: metadata.model,
    preset: metadata.preset ?? null, toolSettings: metadata.toolSettings ?? null,
    provenance,
    outcome, sessionId,
    assertions: assertionResults,
    assertionFailures: assertionFailed,
    dataQualityGaps: gaps,
    ...agentMetrics(metrics),
    terminalReason: finalEvent?.reason?.kind ?? evidence?.terminalReason ?? null,
    hardGates: evidence?.hardGates ?? null,
    hardGateViolations,
    auditJoin: evidence?.hardGateEvidence?.auditJoin ?? null,
    hardGateEvidence: evidence?.hardGateEvidence ?? null,
    cleanup,
    durationMs: metadata.durationMs,
    exitCode: result.code, timedOut: result.timedOut,
    startedAt, endedAt: metadata.endedAt,
  };
  writeJson(path.join(runDir, 'summary.json'), summary);
  return { runId, outcome, summary, details: assertionFailed };
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.help) { console.log(usage()); return 0; }
  if (args.validate) {
    const r = validateAll(args.caseset);
    console.log(JSON.stringify({ ok: true, cases: r.manifest.cases.length, buckets: r.byBucket, manifestSha256: r.manifestSha }));
    return 0;
  }
  if (args.list) {
    for (const id of listCaseIds()) {
      const c = loadCase(id);
      console.log(`${id}\t${c.kind}\t${c.bucket}\t${c.title ?? ''}`);
    }
    return 0;
  }

  const label = args.label ?? 'smoke';
  const repeats = Number.parseInt(args.repeats ?? '1', 10);
  if (!Number.isInteger(repeats) || repeats < 1) throw new Error('--repeats must be a positive integer');
  const casesetName = args.caseset ?? CURRENT_CASESET;
  const { manifest, manifestSha } = loadCaseset(casesetName);
  const casesetInfo = { id: manifest.id ?? casesetName, sha256: manifestSha };
  if (args.case && !manifest.cases.some((c) => c.id === args.case)) {
    throw new Error(`case ${args.case} is not in caseset ${casesetInfo.id}`);
  }
  const ids = args.case ? [args.case] : manifest.cases.map((c) => c.id);
  const provenance = collectProvenance();
  const requireClean = args['require-clean'] || label === 'baseline';
  if (requireClean && !provenance.gitClean) throw new Error('dirty git worktree: --require-clean / baseline requires a clean tree');
  if (provenance.loadedPluginMatchesRunner === false) {
    const message = 'eval profile dsh-chrome realpath does not match the runner checkout';
    if (requireClean) throw new Error(message);
    console.warn(`WARN: ${message}`);
  }
  const batchId = `${label}__${new Date().toISOString().replace(/[:.]/g, '-')}__${process.pid}`;
  const cases = ids.map(loadCase);
  const selected = args['only-bucket'] ? cases.filter((c) => c.bucket === args['only-bucket']) : cases;
  const hasAgent = selected.some((c) => c.kind === 'agent');
  return withRunner({ hasAgent }, async stateEnv => {
    const { all, stoppedForCleanupLeak } = await runBatch(selected, repeats, (c, attempt) => {
      const options = { label, provenance, caseset: casesetInfo, batchId, ...attempt };
      return c.kind === 'script'
        ? runScriptCase(c, options)
        : runAgentCase(c, { ...options, agentAssertions: manifest.agentAssertions, stateEnv });
    }, markSuperseded);
    const counts = all.reduce((acc, r) => { acc[r.outcome] = (acc[r.outcome] ?? 0) + 1; return acc; }, {});
    console.log(JSON.stringify({ runs: all.length, counts, ...(stoppedForCleanupLeak ? { stoppedForCleanupLeak } : {}) }));
    return !stoppedForCleanupLeak && all.every((r) => r.outcome === 'pass') ? 0 : 1;
  });
}

// Both suites share the lock, bridge preflight, test-state restoration and HTTP lifecycle.
export async function withRunner({ hasAgent, handle }, run) {
  fs.mkdirSync(runsDir, { recursive: true });
  const lock = path.join(runsDir, '.runner.lock');
  let lockFd = null;
  try {
    lockFd = fs.openSync(lock, 'wx');
    fs.writeSync(lockFd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  } catch (error) {
    if (error?.code === 'EEXIST') throw new Error(`runner lock exists: ${lock}; remove it only if no runner is active`);
    throw error;
  }

  let fixture = null;
  let stateEnv = null;
  let originalRaw = null;
  let stateExisted = false;
  try {
    if (hasAgent) {
      stateEnv = preflightAgent();
      stateExisted = fs.existsSync(stateEnv.file);
      originalRaw = stateExisted ? fs.readFileSync(stateEnv.file) : null;
      fixture = await makeFixtureServer(handle);
      console.log(`fixture server listening at ${FIXTURE_ORIGIN}`);
    }
    return await run(stateEnv);
  } finally {
    if (fixture) {
      const closed = new Promise((resolve) => fixture.close(() => resolve()));
      // Chrome keeps fixture connections alive; without this the process
      // lingers after main() has already printed its summary.
      fixture.closeAllConnections?.();
      await closed;
    }
    if (stateEnv) {
      try {
        if (stateExisted) fs.writeFileSync(stateEnv.file, originalRaw, { mode: 0o600 });
        else fs.rmSync(stateEnv.file, { force: true });
      } catch (error) {
        console.error('WARN: failed to restore eval state:', error?.message ?? error);
      }
    }
    try { fs.closeSync(lockFd); } catch {}
    try { fs.rmSync(lock, { force: true }); } catch {}
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then((code) => { process.exitCode = code; }).catch((error) => {
    console.error(error?.stack ?? error);
    process.exitCode = 1;
  });
}
