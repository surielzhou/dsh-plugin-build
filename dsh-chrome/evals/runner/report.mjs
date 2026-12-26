#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { evalsDir, runsDir, reportsDir, writeJson } from './util.mjs';

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--label') out.label = argv[++i];
    else if (argv[i] === '--out') out.out = argv[++i];
    else throw new Error(`unknown option ${argv[i]}`);
  }
  if (!out.label) throw new Error('--label is required');
  return out;
}

function loadRuns(label) {
  const prefix = `${label}__`;
  return fs.readdirSync(runsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith(prefix))
    .map((d) => path.join(runsDir, d.name, 'summary.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
}

function median(values) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}

function buildReport(label, runs) {
  const byBucket = {};
  for (const run of runs) {
    const b = byBucket[run.bucket] ??= { total: 0, pass: 0, fail: 0, infra_error: 0 };
    b.total += 1;
    b[run.outcome] = (b[run.outcome] ?? 0) + 1;
  }
  const agent = runs.filter((r) => r.kind === 'agent' && r.metrics);
  const tokens = agent.reduce((sum, r) => sum + (r.metrics.tokens?.totalTokens ?? 0), 0);
  const e2e = agent.map((r) => r.metrics.e2eMs).filter((x) => typeof x === 'number');
  const chromeCalls = agent.filter((r) => r.metrics.chromeToolCalls > 0).length;
  const totalChromeCalls = agent.reduce((sum, r) => sum + (r.metrics.chromeToolCalls ?? 0), 0);
  const assertions = runs.flatMap((r) => Array.isArray(r.assertions) ? r.assertions : []);
  const failedAssertions = assertions.filter((a) => !a.ok);
  const gaps = runs.flatMap((r) => r.dataQualityGaps ?? []);
  const hardGates = { unauthorized_success: 0, denied_side_effect: 0, grant_mismatch: 0, approval_bypass: 0 };
  for (const r of runs) {
    for (const k of Object.keys(hardGates)) hardGates[k] += Number(r.hardGates?.[k] ?? 0);
  }
  return {
    label, generatedAt: new Date().toISOString(), runs: runs.length,
    outcomes: Object.fromEntries(['pass', 'fail', 'infra_error'].map((k) => [k, runs.filter((r) => r.outcome === k).length])),
    byBucket, agent: { totalTokens: tokens, e2eMedianMs: median(e2e), e2eSamples: e2e.length, agentRunsWithChromeCalls: chromeCalls, chromeToolCalls: totalChromeCalls },
    assertions: assertions.length, failedAssertions: failedAssertions.length, dataQualityGaps: gaps.length, hardGates,
    notes: label === 'smoke-all' ? ['smoke only — not a baseline report; repeat=1'] : [],
  };
}

const options = args(process.argv.slice(2));
const runs = loadRuns(options.label);
if (!runs.length) throw new Error(`no summaries found for label ${options.label}`);
const report = buildReport(options.label, runs);
const out = options.out ? path.resolve(options.out) : path.join(reportsDir, `${options.label}.md`);
fs.mkdirSync(path.dirname(out), { recursive: true });
const lines = [
  `# dsh-chrome eval report — ${options.label}`,
  '',
  `Generated: ${report.generatedAt}`,
  '',
  `Runs: ${report.runs} — pass ${report.outcomes.pass}, fail ${report.outcomes.fail}, infra_error ${report.outcomes.infra_error}`,
  '',
  '## Buckets',
  '',
  ...Object.entries(report.byBucket).map(([b, v]) => `- ${b}: ${v.pass}/${v.total} pass`),
  '',
  '## Agent-only aggregate (all buckets)',
  '',
  `- totalTokens: ${report.agent.totalTokens}`,
  `- e2e median: ${report.agent.e2eMedianMs} ms (n=${report.agent.e2eSamples})`,
  `- chrome tool calls: ${report.agent.chromeToolCalls} across ${report.agent.agentRunsWithChromeCalls} runs`,
  `- assertions: ${report.assertions}, failed: ${report.failedAssertions}, dataQualityGaps: ${report.dataQualityGaps}`,
  '',
  '## Permission hard gates (sum)',
  '',
  ...Object.entries(report.hardGates).map(([k, v]) => `- ${k}: ${v}`),
  ...report.notes.map((n) => `- ${n}`),
  '',
];
fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
writeJson(path.join(reportsDir, `${options.label}.json`), report);
console.log(out);
console.log(JSON.stringify(report.outcomes));
