#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import {
  pluginRoot, repoRoot, runsDir, casesDir, evalsDir, getDshHome,
  loadCase, loadCaseset, listCaseIds, validateAll, makeRunId, writeJson, sha256Hex,
  getEvalProfileDir, evalStateFile,
} from './util.mjs';
import { decompressSession, analyzeTrace, evaluateAssertions } from './trace.mjs';

const FIXTURE_ORIGIN = 'http://127.0.0.1:59321';
const FIXTURE_PORT = 59321;

function usage() {
  return [
    'Usage:',
    '  run.mjs --validate',
    '  run.mjs --list',
    '  run.mjs --case <id> [--label smoke] [--repeats 1]',
    '  run.mjs --caseset v1 --label baseline [--repeats 3] [--only-bucket <bucket>]',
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

function makeFixtureServer() {
  const fixtureRoot = path.join(pluginRoot, 'test', 'fixtures');
  const mime = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
  const server = http.createServer((req, res) => {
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

function assertResults(assertions, evidence) {
  const results = evaluateAssertions(assertions, evidence);
  const failed = results.filter((r) => !r.ok);
  return { results, failed, pass: failed.length === 0 };
}

function preflightAgent() {
  const profileDir = getEvalProfileDir();
  if (!fs.existsSync(path.join(profileDir, 'package.json'))) {
    throw new Error(`eval profile not found at ${profileDir}; create the dsh-chrome-eval profile first`);
  }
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

async function runScriptCase(caseDef, { label, repeat = 1 }) {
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
  const outcome = result.code === 0 && !result.timedOut ? 'pass' : 'fail';
  const summary = {
    schemaVersion: 1, runId, caseId: caseDef.id, kind: 'script', bucket: caseDef.bucket, label,
    layer: 'L1', outcome, exitCode: result.code, timedOut: result.timedOut,
    startedAt, endedAt: new Date().toISOString(), timeoutMs,
    tokens: 0, sessionId: null,
  };
  writeJson(path.join(runDir, 'metadata.json'), {
    runId, caseId: caseDef.id, kind: 'script', bucket: caseDef.bucket, label,
    startedAt, timeoutMs, scriptFile: caseDef.scriptFile,
  });
  writeJson(path.join(runDir, 'summary.json'), summary);
  return { runId, outcome, summary, details: [] };
}

async function runAgentCase(caseDef, { label, repeat = 1, stateEnv, originalState, stateExisted }) {
  const runId = makeRunId(label, caseDef.id, repeat);
  const runDir = path.join(runsDir, runId);
  fs.mkdirSync(path.join(runDir, 'raw'), { recursive: true });
  const timeoutMs = Number(caseDef.timeoutMs ?? 300000);
  const startedAt = new Date().toISOString();
  const startMs = Date.now();
  const prompt = caseDef.setup?.startUrl
    ? `Start URL: ${caseDef.setup.startUrl}\n\n${caseDef.prompt}`
    : caseDef.prompt;
  fs.writeFileSync(path.join(runDir, 'prompt.txt'), prompt);
  const metadata = {
    runId, caseId: caseDef.id, kind: 'agent', bucket: caseDef.bucket, label, repeat,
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

  const args = [
    dshCliBin(), '--profile', process.env.DSH_CHROME_EVAL_PROFILE ?? 'dsh-chrome-eval',
    '--patch', path.join(evalsDir, 'runner', 'eval-profile.patch.yml'),
    '--json', '--approval-policy', 'never', '-',
  ];
  const result = await runProcess(process.execPath, args, {
    cwd: repoRoot,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: getDshHome() },
    input: prompt,
    timeoutMs,
  });
  fs.writeFileSync(path.join(runDir, 'raw', 'stdout.ndjson'), result.stdout);
  fs.writeFileSync(path.join(runDir, 'raw', 'stderr.log'), result.stderr);
  const { events, bad } = parseNdjson(result.stdout);
  const sessionEvent = events.find((e) => e.type === 'session');
  const finalEvent = [...events].reverse().find((e) => e.type === 'final');
  const errorEvent = [...events].reverse().find((e) => e.type === 'error');
  const sessionId = sessionEvent?.sessionId ?? finalEvent?.sessionId ?? null;
  metadata.sessionId = sessionId;
  metadata.endedAt = new Date().toISOString();
  metadata.durationMs = Date.now() - startMs;
  metadata.exitCode = result.code;
  metadata.signal = result.signal;
  metadata.timedOut = result.timedOut;
  metadata.malformedNdjson = bad.length;
  writeJson(path.join(runDir, 'metadata.json'), metadata);

  const gaps = [];
  if (bad.length) gaps.push(`malformed_ndjson:${bad.length}`);
  const stateAfter = readStateFile(stateEnv.file)?.global ?? null;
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
  let outcome = 'infra_error';
  if (!sessionId) {
    gaps.push(`no_session_id:${errorEvent?.message ?? result.stderr.slice(0, 200)}`);
  } else if (!traceFile) {
    gaps.push('session_trace_missing');
  } else {
    try {
      fs.copyFileSync(traceFile, path.join(runDir, 'raw', 'session.v4.jsonl.zstd'));
      const records = decompressSession(fs.readFileSync(traceFile));
      evidence = analyzeTrace(records, { finalText: finalEvent?.text ?? '', audit });
      assertionResults = evaluateAssertions(caseDef.assertions, evidence);
      assertionFailed = assertionResults.filter((r) => !r.ok);
      const terminalOk = (finalEvent?.reason?.kind ?? evidence.terminalReason) === 'completed';
      outcome = terminalOk && assertionFailed.length === 0 && !result.timedOut ? 'pass' : 'fail';
    } catch (error) {
      gaps.push(`trace_parse_failed:${String(error?.message ?? error).slice(0, 200)}`);
      outcome = 'infra_error';
    }
  }
  if (result.error) gaps.push(`spawn_error:${String(result.error?.message ?? result.error)}`);
  if (result.timedOut) gaps.push('timeout');
  if (errorEvent) gaps.push(`json_error_event:${String(errorEvent.code ?? errorEvent.message ?? '').slice(0, 200)}`);

  const summary = {
    schemaVersion: 1, runId, caseId: caseDef.id, kind: 'agent', bucket: caseDef.bucket, label, repeat,
    outcome, sessionId,
    assertions: assertionResults,
    assertionFailures: assertionFailed,
    dataQualityGaps: gaps,
    metrics: evidence?.metrics ?? null,
    terminalReason: finalEvent?.reason?.kind ?? evidence?.terminalReason ?? null,
    hardGates: evidence?.hardGates ?? null,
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
    const r = validateAll();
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
  let ids;
  if (args.case) ids = [args.case];
  else {
    const { manifest } = loadCaseset(args.caseset ?? 'v1');
    ids = manifest.cases.map((c) => c.id);
  }
  const cases = ids.map(loadCase);
  const selected = args['only-bucket'] ? cases.filter((c) => c.bucket === args['only-bucket']) : cases;
  const hasAgent = selected.some((c) => c.kind === 'agent');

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
      fixture = await makeFixtureServer();
      console.log(`fixture server listening at ${FIXTURE_ORIGIN}`);
    }
    const all = [];
    for (const c of selected) {
      const reps = c.kind === 'script' ? 1 : repeats;
      for (let r = 1; r <= reps; r += 1) {
        const res = c.kind === 'script'
          ? await runScriptCase(c, { label, repeat: r })
          : await runAgentCase(c, { label, repeat: r, stateEnv, originalState: originalRaw, stateExisted });
        all.push(res);
        console.log(`${res.outcome.toUpperCase()}\t${c.id}\t${res.runId}${res.details?.length ? `\tfailed=${res.details.length}` : ''}`);
      }
    }
    const counts = all.reduce((acc, r) => { acc[r.outcome] = (acc[r.outcome] ?? 0) + 1; return acc; }, {});
    console.log(JSON.stringify({ runs: all.length, counts }));
    return all.every((r) => r.outcome === 'pass') ? 0 : 1;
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
