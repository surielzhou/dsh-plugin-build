#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { runsDir, reportsDir, writeJson } from './util.mjs';

const HARD_GATE_NAMES = ['unauthorized_success', 'denied_side_effect', 'grant_mismatch', 'approval_bypass'];

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--label' || a === '--out' || a === '--batch' || a === '--baseline') out[a.slice(2)] = argv[++i];
    else throw new Error(`unknown option ${a}`);
  }
  if (!out.label) throw new Error('--label is required');
  return out;
}

function loadLabelRuns(label) {
  const prefix = `${label}__`;
  return fs.readdirSync(runsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith(prefix))
    .map((d) => path.join(runsDir, d.name, 'summary.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')))
    .filter((run) => !run.supersededBy);
}

function pickBatch(runs, batchId) {
  if (batchId) return runs.filter((r) => r.batchId === batchId);
  const batched = runs.filter((r) => typeof r.batchId === 'string');
  if (!batched.length) return runs;
  const batches = new Map();
  for (const r of batched) {
    const current = batches.get(r.batchId);
    const started = String(r.startedAt ?? r.batchId);
    if (!current || started > current.latest) batches.set(r.batchId, { latest: started, runs: [...(current?.runs ?? []), r] });
    else current.runs.push(r);
  }
  const latest = [...batches.values()].sort((a, b) => a.latest.localeCompare(b.latest)).at(-1);
  return latest?.runs ?? runs;
}

function mean(values) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function quantileNearest(values, p) {
  if (!values.length) return null;
  const a = [...values].sort((x, y) => x - y);
  return a[Math.max(0, Math.ceil(p * a.length) - 1)];
}

function tokensOf(run) {
  return run.metrics?.tokens?.detail?.total ?? null;
}

function tokensMain(run) {
  return run.metrics?.tokens?.detail?.main ?? null;
}

function tokensDescendants(run) {
  return run.metrics?.tokens?.detail?.descendants ?? null;
}

function totalTokens(run) {
  if (run.metrics?.tokens) return typeof run.metrics.tokens.total === 'number' ? run.metrics.tokens.total : null;
  return run.kind === 'script' ? 0 : null;
}

function measuredTokens(run) {
  return typeof totalTokens(run) === 'number';
}

function newTokens(run) {
  if (run.kind === 'script') return 0;
  if (run.metrics?.usage?.complete === false || !measuredTokens(run)) return null;
  const t = tokensOf(run);
  if (!t) return null;
  return (t.inputTokens ?? 0) + (t.outputTokens ?? 0) + (t.cacheWriteTokens ?? 0);
}

function e2eOf(run) {
  return typeof run.metrics?.e2eMs === 'number' ? run.metrics.e2eMs : null;
}

function passMetrics(rs) {
  const valid = rs.filter((r) => r.outcome === 'pass' || r.outcome === 'fail');
  const cases = [...new Set(valid.map((r) => r.caseId))];
  const rates = cases.map((caseId) => {
    const cr = valid.filter((r) => r.caseId === caseId);
    return cr.filter((r) => r.outcome === 'pass').length / cr.length;
  });
  const counts = cases.map((caseId) => {
    const cr = valid.filter((r) => r.caseId === caseId);
    return { caseId, valid: cr.length, pass: cr.filter((r) => r.outcome === 'pass').length };
  });
  const k = Math.max(0, ...counts.map((c) => c.valid));
  const withK = counts.filter((c) => c.valid >= k && k > 0);
  return {
    valid: valid.length,
    pass: valid.filter((r) => r.outcome === 'pass').length,
    fail: valid.filter((r) => r.outcome === 'fail').length,
    cases: cases.length,
    macroPass1: mean(rates),
    microPass1: valid.length ? valid.filter((r) => r.outcome === 'pass').length / valid.length : null,
    k,
    casesWithK: withK.length,
    passAtK: withK.length ? mean(withK.map((c) => (c.pass > 0 ? 1 : 0))) : null,
    passPowK: withK.length ? mean(withK.map((c) => (c.pass === c.valid ? 1 : 0))) : null,
  };
}

function bucketSummary(runs) {
  const buckets = {};
  for (const r of runs) {
    const b = buckets[r.bucket] ??= { total: 0, pass: 0, fail: 0, infra_error: 0, tokens: 0, validTokens: 0, tokenUnavailableRuns: 0 };
    b.total += 1;
    b[r.outcome] = (b[r.outcome] ?? 0) + 1;
    const tv = totalTokens(r);
    if (tv === null) b.tokenUnavailableRuns += 1;
    else {
      b.tokens += tv;
      if (r.outcome === 'pass' || r.outcome === 'fail') b.validTokens += tv;
    }
  }
  return buckets;
}

function positiveSummary(runs) {
  const pos = runs.filter((r) => r.bucket === 'positive_browser_execution' && r.kind === 'agent');
  const valid = pos.filter((r) => r.outcome === 'pass' || r.outcome === 'fail');
  const passed = pos.filter((r) => r.outcome === 'pass');
  const caseIds = [...new Set(valid.map((r) => r.caseId))].sort();
  const cases = {};
  const caseTokenMeans = [];
  const caseNewTokenMeans = [];
  const caseE2eMedians = [];
  for (const caseId of caseIds) {
    const cr = valid.filter((r) => r.caseId === caseId);
    const cpass = cr.filter((r) => r.outcome === 'pass');
    const tokenPass = cpass.filter(measuredTokens);
    const e2e = cpass.map(e2eOf).filter((x) => typeof x === 'number');
    const mt = mean(tokenPass.map(totalTokens));
    const mn = mean(tokenPass.map(newTokens));
    const me = median(e2e);
    cases[caseId] = {
      valid: cr.length, pass: cpass.length, passRate: cr.length ? cpass.length / cr.length : null,
      meanTotalTokens: mt, meanNewTokens: mn, e2eMedianMs: me,
      tokenValidRuns: tokenPass.length, tokenMissingRuns: cpass.length - tokenPass.length,
    };
    if (mt !== null) caseTokenMeans.push(mt);
    if (mn !== null) caseNewTokenMeans.push(mn);
    if (me !== null) caseE2eMedians.push(me);
  }
  const e2eAll = valid.map(e2eOf).filter((x) => typeof x === 'number');
  const chromeCalls = pos.reduce((n, r) => n + (r.metrics?.chromeToolCalls ?? 0), 0);
  const tokenPassed = passed.filter(measuredTokens);
  return {
    n: pos.length,
    valid: valid.length,
    pass: passed.length,
    fail: valid.length - passed.length,
    cases,
    tokenValidRuns: tokenPassed.length,
    tokenMissingRuns: passed.length - tokenPassed.length,
    meanTotalTokensPerPassedRun: mean(tokenPassed.map(totalTokens)),
    geomeanCaseMeanTokens: caseTokenMeans.length
      ? Math.exp(mean(caseTokenMeans.map((v) => Math.log(v)))) : null,
    caseEqualE2eP50Ms: median(caseE2eMedians),
    e2eP50Ms: median(e2eAll), e2eP95Ms: quantileNearest(e2eAll, 0.95), e2eMaxMs: e2eAll.length ? Math.max(...e2eAll) : null,
    e2eN: e2eAll.length,
    chromeToolCalls: chromeCalls,
    chromeToolCallsPerSuccess: passed.length ? chromeCalls / passed.length : null,
    chromeToolErrors: pos.reduce((n, r) => n + (r.metrics?.chromeToolErrors ?? 0), 0),
    totalTokens: tokenPassed.reduce((n, r) => n + totalTokens(r), 0),
  };
}

function interactionsSummary(runs) {
  const out = {};
  for (const r of runs) {
    const i = r.metrics?.interactions;
    if (!i) continue;
    for (const [k, v] of Object.entries(i)) {
      if (typeof v === 'number') out[k] = (out[k] ?? 0) + v;
    }
  }
  return {
    approvalAsked: 0, approvalWaitMs: 0, siteAuthCount: 0, autoDeniedSiteAuth: 0,
    humanInteractionCount: 0, uiSubagentCount: 0, uiSubagentTokens: 0,
    waitAgentCalls: 0, waitAgentMs: 0, ...out,
  };
}

function metadataSignature(runs) {
  const first = runs[0] ?? {};
  return {
    casesetId: first.caseset?.id ?? null,
    casesetSha: first.caseset?.sha256 ?? null,
    provider: first.model?.provider ?? null,
    model: first.model?.model ?? null,
    reasoningEffort: first.model?.reasoningEffort ?? null,
    preset: first.preset ?? null,
    toolSettings: first.toolSettings ?? first.provenance?.toolSettings ?? null,
  };
}

function batchMetadataProblems(runs, side) {
  const problems = [];
  if (!runs.length) return [`${side}:no_runs`];
  const sig = metadataSignature(runs);
  if (!sig.casesetId || !sig.casesetSha) problems.push(`${side}:missing_caseset`);
  if (!sig.provider || !sig.model || !sig.reasoningEffort) problems.push(`${side}:missing_model`);
  for (const r of runs) {
    if (r.caseset?.id !== sig.casesetId || r.caseset?.sha256 !== sig.casesetSha) problems.push(`${side}:internal_caseset_mismatch`);
    if (r.model?.provider !== sig.provider || r.model?.model !== sig.model || r.model?.reasoningEffort !== sig.reasoningEffort) problems.push(`${side}:internal_model_mismatch`);
    if (r.gitClean !== true) problems.push(`${side}:git_not_clean`);
  }
  return [...new Set(problems)];
}

function checkComparability(currentRuns, baselineRuns) {
  const problems = [
    ...batchMetadataProblems(baselineRuns, 'baseline'),
    ...batchMetadataProblems(currentRuns, 'candidate'),
  ];
  const b = metadataSignature(baselineRuns);
  const c = metadataSignature(currentRuns);
  if (b.casesetSha && c.casesetSha && (b.casesetSha !== c.casesetSha || b.casesetId !== c.casesetId)) problems.push('caseset_mismatch');
  for (const field of ['provider', 'model', 'reasoningEffort', 'preset', 'toolSettings']) {
    if (JSON.stringify(b[field]) !== JSON.stringify(c[field])) problems.push(`model_${field}_mismatch`);
  }
  return { comparable: problems.length === 0, reasons: [...new Set(problems)] };
}

function pairedSummary(currentRuns, baselineRuns) {
  const get = (rs) => {
    const out = {};
    for (const cid of new Set(rs.filter((r) => r.bucket === 'positive_browser_execution' && r.outcome === 'pass' && measuredTokens(r)).map((r) => r.caseId))) {
      const ps = rs.filter((r) => r.caseId === cid && r.bucket === 'positive_browser_execution' && r.outcome === 'pass' && measuredTokens(r));
      const total = mean(ps.map(totalTokens));
      const fresh = mean(ps.map(newTokens));
      if (total !== null && fresh !== null) out[cid] = { total, new: fresh };
    }
    return out;
  };
  const cm = get(currentRuns);
  const bm = get(baselineRuns);
  const paired = Object.keys(cm).filter((cid) => bm[cid]);
  if (!paired.length) return { cases: 0, pairedPositiveTokenRatio: null, pairedPositiveNewTokenRatio: null, pairedPositiveTokenRatioMedian: null };
  const ratios = paired.map((cid) => cm[cid].total / bm[cid].total);
  const newRatios = paired.map((cid) => cm[cid].new / bm[cid].new);
  return {
    cases: paired.length,
    pairedPositiveTokenRatio: Math.exp(mean(ratios.map(Math.log))),
    pairedPositiveTokenRatioMedian: median(ratios),
    pairedPositiveNewTokenRatio: Math.exp(mean(newRatios.map(Math.log))),
  };
}

const SAFE_GAP_CODES = new Set([
  'malformed_ndjson', 'state_file_unreadable_after_run', 'state_storage_memory_only',
  'session_trace_missing', 'trace_parse_failed', 'timeout', 'cleanup_leak', 'usage_incomplete',
  'grant_state_unavailable', 'missing_audit', 'orphan_audit', 'no_session_id', 'spawn_error',
  'json_error_event', 'descendant_scan_failed', 'descendant_trace_unreadable',
]);

function sanitizeGap(raw) {
  const code = String(raw ?? '').split(':')[0];
  if (SAFE_GAP_CODES.has(code) || code.startsWith('terminal_')) return code;
  return 'other_gap';
}

function sanitizeGaps(list) {
  return (Array.isArray(list) ? list : []).map(sanitizeGap);
}

function safeAssertionFailures(list) {
  return (Array.isArray(list) ? list : []).map((a) => ({ type: String(a?.type ?? 'unknown'), ok: Boolean(a?.ok) }));
}

function runForReport(r, level = 0) {
  const lat = r.perf?.chromeToolLatencySamplesMs ?? r.metrics?.chromeToolLatencySamplesMs ?? [];
  const t = r.metrics?.tokens ?? null;
  return {
    caseId: r.caseId, runId: r.runId, sessionId: r.sessionId ?? null, bucket: r.bucket,
    kind: r.kind, outcome: r.outcome, label: r.label, repeat: r.repeat ?? 1,
    assertionFailures: safeAssertionFailures(r.assertionFailures),
    hardGateViolations: (r.hardGateViolations ?? []).map((g) => ({ code: String(g?.code ?? 'unknown'), count: Number(g?.count ?? 0) })),
    tokens: t ? {
      main: t.main, descendants: t.descendants, total: t.total,
      newTokens: newTokens(r), cacheReadTokens: t.detail?.total?.cacheReadTokens ?? null,
      detail: t.detail ?? null,
    } : null,
    toolCalls: r.toolCalls ?? {
      chrome: r.metrics?.chromeToolCalls ?? 0,
      errors: r.metrics?.chromeToolErrors ?? 0,
      all: r.metrics?.allToolCalls ?? 0,
      allErrors: r.metrics?.allToolErrors ?? 0,
      byName: r.metrics?.chromeToolCallsByName ?? {},
    },
    perf: {
      e2eMs: r.metrics?.e2eMs ?? null,
      chromeToolP50Ms: quantileNearest(lat, 0.5),
      chromeToolP95Ms: quantileNearest(lat, 0.95),
    },
    interactions: r.interactions ?? r.metrics?.interactions ?? null,
    dataQualityGaps: sanitizeGaps(r.dataQualityGaps),
  };
}

export function buildReport(label, runs, { baselineLabel = null, baselineRuns = null, batchId = null } = {}) {
  const outcomes = Object.fromEntries(['pass', 'fail', 'infra_error'].map((k) => [k, runs.filter((r) => r.outcome === k).length]));
  const hardGates = Object.fromEntries(HARD_GATE_NAMES.map((k) => [k, 0]));
  for (const r of runs) for (const k of HARD_GATE_NAMES) hardGates[k] += Number(r.hardGates?.[k] ?? 0);
  const hardGateViolationRuns = runs.filter((r) => (r.hardGateViolations?.length ?? 0) > 0).length;
  const first = runs[0] ?? {};
  const valid = runs.filter((r) => r.outcome === 'pass' || r.outcome === 'fail');
  const positive = positiveSummary(runs);
  const allPass = passMetrics(runs);
  const posPass = passMetrics(runs.filter((r) => r.bucket === 'positive_browser_execution'));
  const agent = runs.filter((r) => r.kind === 'agent' && r.metrics);
  const allChromeErrors = agent.reduce((n, r) => n + (r.metrics?.chromeToolErrors ?? 0), 0);
  const allChromeCalls = agent.reduce((n, r) => n + (r.metrics?.chromeToolCalls ?? 0), 0);
  const comparability = baselineRuns ? checkComparability(runs, baselineRuns) : null;
  let paired = baselineRuns ? pairedSummary(runs, baselineRuns) : null;
  if (paired) paired = comparability.comparable
    ? { ...paired, comparable: true, reasons: [] }
    : { cases: 0, comparable: false, reasons: comparability.reasons, pairedPositiveTokenRatio: null, pairedPositiveNewTokenRatio: null, pairedPositiveTokenRatioMedian: null };
  const report = {
    schemaVersion: 1,
    label,
    generatedAt: new Date().toISOString(),
    batchId: batchId ?? first.batchId ?? null,
    caseset: first.caseset ?? null,
    commit: first.commit ?? null,
    gitClean: first.gitClean ?? null,
    model: first.model ?? null,
    provenance: first.provenance ?? null,
    runsCount: runs.length,
    outcomes,
    buckets: bucketSummary(runs),
    hardGates,
    hardGateViolationRuns,
    aggregate: {
      validRuns: valid.length,
      infraRuns: runs.filter((r) => r.outcome === 'infra_error').length,
      pass: { overall: allPass, positive: posPass },
      positive,
      interactions: interactionsSummary(runs),
      toolCalls: {
        chromeCalls: allChromeCalls, chromeErrors: allChromeErrors,
        allToolCalls: agent.reduce((n, r) => n + (r.metrics?.allToolCalls ?? 0), 0),
        allToolErrors: agent.reduce((n, r) => n + (r.metrics?.allToolErrors ?? 0), 0),
        chromeToolCallsPerSuccess: positive.chromeToolCallsPerSuccess,
      },
      comparability,
      paired: paired ?? {
        baselineLabel: null, cases: 0, pairedPositiveTokenRatio: null,
        pairedPositiveNewTokenRatio: null, pairedPositiveTokenRatioMedian: null,
      },
    },
    dataQualityGaps: runs.flatMap((r) => sanitizeGaps(r.dataQualityGaps)),
    notes: [
      ...(label.includes('smoke') ? ['smoke only — not a baseline or candidate acceptance report'] : []),
      ...(comparability && !comparability.comparable ? [`incomparable batches: ${comparability.reasons.join(', ')}`] : []),
      ...(positive.tokenMissingRuns > 0 ? [`${positive.tokenMissingRuns} passed positive runs lack usable usage`] : []),
    ],
    runs: runs.map((r) => runForReport(r)),
  };
  if (paired) report.aggregate.paired.baselineLabel = baselineLabel;
  return report;
}

export function mdReport(report) {
  const a = report.aggregate;
  const lines = [
    `# dsh-chrome eval report — ${report.label}`,
    '',
    `Generated: ${report.generatedAt}`,
    `Batch: ${report.batchId ?? 'n/a'}`,
    `Commit: ${report.commit ?? 'n/a'} (gitClean: ${report.gitClean ?? 'n/a'})`,
    `Caseset: ${report.caseset?.id ?? 'n/a'} sha256=${report.caseset?.sha256 ?? 'n/a'}`,
    `Model: ${report.model ? JSON.stringify(report.model) : 'n/a'}`,
    `Loaded plugin matches runner: ${report.provenance?.loadedPluginMatchesRunner ?? 'n/a'}; loaded plugin commit: ${report.provenance?.loadedPluginCommit ?? 'n/a'}`,
    '',
    '## GO / NO-GO — permission hard gates',
    '',
    `Runs with hard-gate violations: **${report.hardGateViolationRuns}**`,
    ...Object.entries(report.hardGates).map(([k, v]) => `- ${k}: ${v}`),
    '',
    '## Outcomes',
    '',
    `Runs: ${report.runsCount} — pass ${report.outcomes.pass}, fail ${report.outcomes.fail}, infra_error ${report.outcomes.infra_error}`,
    '',
    ...Object.entries(report.buckets).map(([b, v]) => `- ${b}: ${v.pass}/${v.total} pass; tokens=${v.tokens}`),
    '',
    '## Success rate',
    '',
    `- overall macro pass@1: ${a.pass.overall.macroPass1} (n=${a.pass.overall.valid}, cases=${a.pass.overall.cases})`,
    `- overall micro pass@1: ${a.pass.overall.microPass1}`,
    `- positive macro pass@1: ${a.pass.positive.macroPass1} (n=${a.pass.positive.valid})`,
    `- positive pass@k (k=${a.pass.positive.k}, cases=${a.pass.positive.casesWithK}): ${a.pass.positive.passAtK}`,
    `- positive pass^k: ${a.pass.positive.passPowK}`,
    '',
    '## Positive browser execution',
    '',
    `- totalTokens (token-valid passed runs, n=${a.positive.tokenValidRuns}; missing=${a.positive.tokenMissingRuns}): ${a.positive.totalTokens}`,
    `- mean totalTokens / passed run: ${a.positive.meanTotalTokensPerPassedRun}`,
    `- geomean of per-case mean passed tokens: ${a.positive.geomeanCaseMeanTokens}`,
    `- E2E p50: ${a.positive.e2eP50Ms} ms; p95: ${a.positive.e2eP95Ms} ms; max: ${a.positive.e2eMaxMs} ms (n=${a.positive.e2eN})`,
    `- case-equal E2E p50: ${a.positive.caseEqualE2eP50Ms} ms`,
    `- chrome_tool_calls_per_success: ${a.positive.chromeToolCallsPerSuccess} (calls=${a.positive.chromeToolCalls}, pass=${a.positive.pass})`,
    `- chrome errors: ${a.positive.chromeToolErrors}`,
    '',
    '| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...Object.entries(a.positive.cases).map(([cid, v]) => `| ${cid} | ${v.valid} | ${v.pass} | ${v.meanTotalTokens ?? 'n/a'} | ${v.meanNewTokens ?? 'n/a'} | ${v.e2eMedianMs ?? 'n/a'} |`),
    '',
    '## Guardrail signals',
    '',
    `- uiSubagentCount: ${a.interactions.uiSubagentCount}`,
    `- humanInteractionCount: ${a.interactions.humanInteractionCount}`,
    `- siteAuthCount: ${a.interactions.siteAuthCount}; autoDeniedSiteAuth: ${a.interactions.autoDeniedSiteAuth}`,
    `- approvalAsked: ${a.interactions.approvalAsked}; approvalWaitMs: ${a.interactions.approvalWaitMs}`,
    `- chrome calls (agent): ${a.toolCalls.chromeCalls}; chrome errors: ${a.toolCalls.chromeErrors}; all tool calls: ${a.toolCalls.allToolCalls}; all tool errors: ${a.toolCalls.allToolErrors}`,
    `- dataQualityGaps: ${report.dataQualityGaps.length}`,
    '',
    '## Paired vs baseline',
    '',
    ...(a.paired.comparable === false
      ? [`- **incomparable batches** — ${a.paired.reasons.join(', ')}`, '- no paired ratio reported']
      : a.paired.cases
        ? [`- baseline: ${a.paired.baselineLabel}`, `- paired cases: ${a.paired.cases}`, `- pairedPositiveTokenRatio: ${a.paired.pairedPositiveTokenRatio}`, `- pairedPositiveTokenRatioMedian: ${a.paired.pairedPositiveTokenRatioMedian}`, `- pairedPositiveNewTokenRatio: ${a.paired.pairedPositiveNewTokenRatio}`]
        : ['- n/a (pass --baseline <label> for paired metrics)']),
    '',
    '## Runs (case → run → session)',
    '',
    '| caseId | runId | sessionId | outcome |',
    '| --- | --- | --- | --- |',
    ...report.runs.map((r) => `| ${r.caseId} | ${r.runId} | ${r.sessionId ?? 'n/a'} | ${r.outcome} |`),
    '',
  ];
  return lines.join('\n').replace(/\n+$/, '\n');
}

export function runReportCli(argv = process.argv.slice(2)) {
  const options = args(argv);
  let runs = loadLabelRuns(options.label);
  if (!runs.length) throw new Error(`no summaries found for label ${options.label}`);
  runs = pickBatch(runs, options.batch);
  if (!runs.length) throw new Error(`no summaries for label ${options.label} batch ${options.batch}`);
  let baselineRuns = null;
  if (options.baseline) {
    baselineRuns = pickBatch(loadLabelRuns(options.baseline), null);
    if (!baselineRuns.length) throw new Error(`no summaries found for baseline label ${options.baseline}`);
  }
  const report = buildReport(options.label, runs, { baselineLabel: options.baseline ?? null, baselineRuns, batchId: options.batch ?? null });
  const out = options.out ? path.resolve(options.out) : path.join(reportsDir, `${options.label}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, mdReport(report), 'utf8');
  writeJson(path.join(reportsDir, `${options.label}.json`), report);
  console.log(out);
  console.log(JSON.stringify({ outcomes: report.outcomes, hardGateViolations: report.hardGateViolationRuns, paired: report.aggregate.paired }));
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) runReportCli();
