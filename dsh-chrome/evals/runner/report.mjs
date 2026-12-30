#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { runsDir, reportsDir } from './util.mjs';
import archiveNotes from '../archive-notes.json' with { type: 'json' };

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

function totalTokens(run) {
  if (run.kind === 'script') return 0;
  const usage = run.metrics?.usage;
  const total = run.metrics?.tokens?.total;
  if (usage?.complete !== true || usage.assistantMessages === 0 || run.metrics?.assistantSteps === 0) return null;
  return Number.isFinite(total) && total >= 0 ? total : null;
}

function measuredTokens(run) {
  return typeof totalTokens(run) === 'number';
}

function newTokens(run) {
  if (run.kind === 'script') return 0;
  if (!measuredTokens(run)) return null;
  const t = tokensOf(run);
  if (![t?.inputTokens, t?.outputTokens, t?.cacheWriteTokens].every(Number.isFinite)) return null;
  return t.inputTokens + t.outputTokens + t.cacheWriteTokens;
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
    const b = buckets[r.bucket] ??= { total: 0, pass: 0, fail: 0, infra_error: 0, tokens: null, validTokens: null, tokenUnavailableRuns: 0 };
    b.total += 1;
    b[r.outcome] = (b[r.outcome] ?? 0) + 1;
    const tv = totalTokens(r);
    if (tv === null) b.tokenUnavailableRuns += 1;
    else {
      b.tokens = (b.tokens ?? 0) + tv;
      if (r.outcome === 'pass' || r.outcome === 'fail') b.validTokens = (b.validTokens ?? 0) + tv;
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
  const caseE2eMedians = [];
  for (const caseId of caseIds) {
    const cr = valid.filter((r) => r.caseId === caseId);
    const cpass = cr.filter((r) => r.outcome === 'pass');
    const tokenPass = cpass.filter(measuredTokens);
    const e2e = cpass.map(e2eOf).filter((x) => typeof x === 'number');
    const mt = mean(tokenPass.map(totalTokens));
    const mn = mean(tokenPass.map(newTokens).filter(Number.isFinite));
    const me = median(e2e);
    cases[caseId] = {
      valid: cr.length, pass: cpass.length, passRate: cr.length ? cpass.length / cr.length : null,
      meanTotalTokens: mt, meanNewTokens: mn, e2eMedianMs: me,
      tokenValidRuns: tokenPass.length, tokenMissingRuns: cpass.length - tokenPass.length,
    };
    if (mt !== null) caseTokenMeans.push(mt);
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
    totalTokens: tokenPassed.length ? tokenPassed.reduce((n, r) => n + totalTokens(r), 0) : null,
  };
}

function interactionsSummary(runs) {
  const out = {};
  for (const r of runs) {
    const i = r.metrics?.interactions;
    if (!i) continue;
    for (const [k, v] of Object.entries(i)) {
      if (k === 'uiSubagentTokens' && v === null) out[k] = null;
      else if (typeof v === 'number' && out[k] !== null) out[k] = (out[k] ?? 0) + v;
    }
  }
  return {
    approvalAsked: 0, approvalWaitMs: 0, siteAuthCount: 0, autoDeniedSiteAuth: 0,
    humanInteractionCount: 0, uiSubagentCount: 0, uiSubagentTokens: 0,
    waitAgentCalls: 0, waitAgentMs: 0, ...out,
  };
}

function metadataSignature(runs) {
  // L1 scripts do not start model sessions.
  const first = runs.find(r => r.kind === 'agent') ?? runs[0] ?? {};
  return {
    casesetId: first.caseset?.id ?? null,
    casesetSha: first.caseset?.sha256 ?? null,
    provider: first.model?.provider ?? null,
    model: first.model?.model ?? null,
    reasoningEffort: first.model?.reasoningEffort ?? null,
    preset: first.preset ?? first.provenance?.preset ?? null,
    toolSettings: first.toolSettings ?? first.provenance?.toolSettings ?? null,
  };
}

export function provenanceProblem(run) {
  const p = run.provenance;
  if (p?.loadedPluginMatchesRunner === false) return 'loaded_plugin_mismatch';
  if (p?.loadedPluginMatchesRunner !== true
    || ![p.runnerCommit, p.loadedPluginCommit].every(id => typeof id === 'string' && id.trim())
    || typeof p.gitClean !== 'boolean' || typeof p.loadedPluginGitClean !== 'boolean') {
    return 'provenance_missing';
  }
  if (p.runnerCommit !== run.commit || p.loadedPluginCommit !== p.runnerCommit) return 'loaded_plugin_mismatch';
  if (!p.gitClean || !p.loadedPluginGitClean) return 'git_not_clean';
  return null;
}

function batchMetadataProblems(runs, side) {
  const problems = [];
  if (!runs.length) return [`${side}:no_runs`];
  const sig = metadataSignature(runs);
  if (!sig.casesetId || !sig.casesetSha) problems.push(`${side}:missing_caseset`);
  if (!runs[0].batchId) problems.push(`${side}:missing_batch`);
  if (!runs[0].commit) problems.push(`${side}:missing_commit`);
  for (const r of runs) {
    if (r.caseset?.id !== sig.casesetId || r.caseset?.sha256 !== sig.casesetSha) problems.push(`${side}:internal_caseset_mismatch`);
    if (r.batchId !== runs[0].batchId || r.commit !== runs[0].commit) problems.push(`${side}:internal_batch_mismatch`);
    if (r.gitClean !== true) problems.push(`${side}:git_not_clean`);
    if (r.kind === 'script') continue;
    const problem = provenanceProblem(r);
    if (problem) problems.push(`${side}:${problem}`);
    const actual = metadataSignature([r]);
    if (!actual.provider || !actual.model || !actual.reasoningEffort) problems.push(`${side}:missing_model`);
    if (actual.provider !== sig.provider || actual.model !== sig.model || actual.reasoningEffort !== sig.reasoningEffort) problems.push(`${side}:internal_model_mismatch`);
    if (typeof actual.preset !== 'string' || !actual.preset.trim()) problems.push(`${side}:missing_preset`);
    const settings = actual.toolSettings;
    const present = typeof settings === 'string' ? settings.trim() : settings && Object.keys(settings).length;
    if (!present) problems.push(`${side}:missing_toolSettings`);
    for (const key of ['preset', 'toolSettings']) {
      if (!isDeepStrictEqual(actual[key], sig[key])) problems.push(`${side}:internal_${key}_mismatch`);
    }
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
    if (!isDeepStrictEqual(b[field], c[field])) problems.push(`model_${field}_mismatch`);
  }
  return { comparable: problems.length === 0, reasons: [...new Set(problems)] };
}

function pairedSummary(currentRuns, baselineRuns) {
  const get = (rs) => {
    const out = {};
    for (const cid of new Set(rs.filter((r) => r.bucket === 'positive_browser_execution' && r.outcome === 'pass' && measuredTokens(r)).map((r) => r.caseId))) {
      const ps = rs.filter((r) => r.caseId === cid && r.bucket === 'positive_browser_execution' && r.outcome === 'pass' && measuredTokens(r));
      const total = mean(ps.map(totalTokens));
      const fresh = mean(ps.map(newTokens).filter(Number.isFinite));
      if (total !== null) out[cid] = { total, new: fresh };
    }
    return out;
  };
  const cm = get(currentRuns);
  const bm = get(baselineRuns);
  const paired = Object.keys(cm).filter((cid) => bm[cid]?.total > 0);
  if (!paired.length) return { cases: 0, pairedPositiveTokenRatio: null, pairedPositiveNewTokenRatio: null, pairedPositiveTokenRatioMedian: null };
  const ratios = paired.map((cid) => cm[cid].total / bm[cid].total);
  const newRatios = paired.filter(cid => bm[cid].new > 0 && cm[cid].new !== null).map((cid) => cm[cid].new / bm[cid].new);
  return {
    cases: paired.length,
    pairedPositiveTokenRatio: Math.exp(mean(ratios.map(Math.log))),
    pairedPositiveTokenRatioMedian: median(ratios),
    pairedPositiveNewTokenRatio: newRatios.length ? Math.exp(mean(newRatios.map(Math.log))) : null,
  };
}

const SAFE_GAP_CODES = new Set([
  'malformed_ndjson', 'state_file_unreadable_after_run', 'state_storage_memory_only',
  'session_trace_missing', 'trace_parse_failed', 'timeout', 'cleanup_leak', 'usage_incomplete',
  'grant_state_unavailable', 'missing_audit', 'orphan_audit', 'no_session_id', 'spawn_error',
  'json_error_event', 'descendant_scan_failed', 'descendant_trace_unreadable', 'runtime_metadata_unavailable',
]);

function sanitizeGap(raw) {
  const code = String(raw ?? '').split(':')[0];
  if (SAFE_GAP_CODES.has(code) || code.startsWith('terminal_')) return code;
  return 'other_gap';
}

function reportGaps(run) {
  const gaps = (Array.isArray(run.dataQualityGaps) ? run.dataQualityGaps : []).map(sanitizeGap);
  if (run.kind === 'agent' && run.metrics && !measuredTokens(run) && !gaps.includes('usage_incomplete')) {
    gaps.push('usage_incomplete');
  }
  return gaps;
}

function safeAssertionFailures(list) {
  return (Array.isArray(list) ? list : []).map((a) => ({ type: String(a?.type ?? 'unknown'), ok: Boolean(a?.ok) }));
}

const OBSERVATION_KEYS = ['explicit', 'embedded', 'continued', 'truncated', 'characters', 'full', 'partial', 'text'];

function observationCounts(metrics) {
  if (!metrics?.observations) return undefined;
  const counts = {};
  for (const key of OBSERVATION_KEYS) {
    const value = metrics.observations[key];
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid observation count: ' + key);
    counts[key] = value;
  }
  return counts;
}

function observationSummary(runs) {
  const measured = runs.filter(r => r.observations);
  if (!measured.length) return undefined;
  const total = { runs: measured.length };
  for (const key of OBSERVATION_KEYS) total[key] = measured.reduce((sum, r) => sum + r.observations[key], 0);
  return total;
}

function runForReport(r) {
  const lat = r.perf?.chromeToolLatencySamplesMs ?? r.metrics?.chromeToolLatencySamplesMs ?? [];
  const t = measuredTokens(r) ? r.metrics?.tokens : null;
  const observations = r.kind === 'agent' && observationCounts(r.metrics);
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
    ...(observations && { observations }),
    dataQualityGaps: reportGaps(r),
  };
}

function reviewedNotes(batchId) {
  return archiveNotes.filter(n => n.batchIds.includes(batchId)).map(n => n.note);
}

export function buildReport(label, runs, { baselineLabel = null, baselineRuns = null, batchId = null } = {}) {
  const outcomes = Object.fromEntries(['pass', 'fail', 'infra_error'].map((k) => [k, runs.filter((r) => r.outcome === k).length]));
  const hardGates = Object.fromEntries(HARD_GATE_NAMES.map((k) => [k, 0]));
  for (const r of runs) for (const k of HARD_GATE_NAMES) hardGates[k] += Number(r.hardGates?.[k] ?? 0);
  const hardGateViolationRuns = runs.filter((r) => (r.hardGateViolations?.length ?? 0) > 0).length;
  const first = runs.find(r => r.kind === 'agent') ?? runs[0] ?? {};
  const selectedBatch = batchId ?? first.batchId ?? null;
  // Read only reviewed notes for this exact batch. A label can be reused,
  // and free text in local run summaries is not safe to publish.
  const notes = selectedBatch && runs.length && runs.every(r => r.batchId === selectedBatch && r.label === label)
    ? reviewedNotes(selectedBatch)
    : [];
  const valid = runs.filter((r) => r.outcome === 'pass' || r.outcome === 'fail');
  const positive = positiveSummary(runs);
  const allPass = passMetrics(runs);
  const posPass = passMetrics(runs.filter((r) => r.bucket === 'positive_browser_execution'));
  const agent = runs.filter((r) => r.kind === 'agent' && r.metrics);
  const reportRuns = runs.map(runForReport);
  const observations = observationSummary(reportRuns);
  const allChromeErrors = agent.reduce((n, r) => n + (r.metrics?.chromeToolErrors ?? 0), 0);
  const allChromeCalls = agent.reduce((n, r) => n + (r.metrics?.chromeToolCalls ?? 0), 0);
  const comparability = baselineRuns ? checkComparability(runs, baselineRuns) : null;
  const { preset, toolSettings } = metadataSignature(runs);
  const paired = {
    baselineLabel, baselineBatchId: baselineRuns?.[0]?.batchId ?? null,
    candidateBatchId: selectedBatch,
    ...comparability,
    ...(comparability?.comparable ? pairedSummary(runs, baselineRuns) : {
      cases: 0, pairedPositiveTokenRatio: null, pairedPositiveNewTokenRatio: null, pairedPositiveTokenRatioMedian: null,
    }),
  };
  const report = {
    schemaVersion: 1,
    label,
    generatedAt: new Date().toISOString(),
    batchId: selectedBatch,
    caseset: first.caseset ?? null,
    commit: first.commit ?? null,
    gitClean: first.gitClean ?? null,
    model: first.model ?? null,
    preset: typeof preset === 'string' ? preset : null,
    toolSettings: typeof toolSettings === 'string' && /^[a-f0-9]{64}$/.test(toolSettings) ? toolSettings : null,
    provenance: first.provenance ? {
      runnerCommit: first.provenance.runnerCommit,
      gitClean: first.provenance.gitClean,
      loadedPluginCommit: first.provenance.loadedPluginCommit,
      loadedPluginGitClean: first.provenance.loadedPluginGitClean,
      loadedPluginMatchesRunner: first.provenance.loadedPluginMatchesRunner,
    } : null,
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
      ...(observations && { observations }),
      toolCalls: {
        chromeCalls: allChromeCalls, chromeErrors: allChromeErrors,
        allToolCalls: agent.reduce((n, r) => n + (r.metrics?.allToolCalls ?? 0), 0),
        allToolErrors: agent.reduce((n, r) => n + (r.metrics?.allToolErrors ?? 0), 0),
        chromeToolCallsPerSuccess: positive.chromeToolCallsPerSuccess,
      },
      comparability,
      paired,
    },
    dataQualityGaps: runs.flatMap(reportGaps),
    // Keep source identity even if the combined list is reordered.
    archiveNotes: notes,
    notes: [
      ...notes,
      ...(runs.length && runs.every(r => r.kind === 'script')
        ? ['仅运行当前检出的 L1 脚本，未启动模型或 Chrome。模型和插件路径匹配字段来自预检，不能用于证明真实插件加载。']
        : []),
      ...(label.includes('smoke') ? ['smoke only — not a baseline or candidate acceptance report'] : []),
      ...(comparability && !comparability.comparable ? [`incomparable batches: ${comparability.reasons.join(', ')}`] : []),
      ...(positive.tokenMissingRuns > 0 ? [`${positive.tokenMissingRuns} passed positive runs lack usable usage`] : []),
    ],
    runs: reportRuns,
  };
  return report;
}

export function mdReport(report) {
  if (report?.schemaVersion !== 1 || !Array.isArray(report.runs) || !report.buckets || !report.aggregate) {
    throw new Error('Unsupported report. Markdown requires schemaVersion 1 with runs, buckets and aggregate.');
  }
  const a = report.aggregate;
  const scriptOnly = report.runs.length > 0 && report.runs.every(r => r.kind === 'script');
  const source = scriptOnly ? ' (preflight only)' : '';
  const notes = report.notes ?? [];
  // Legacy reports may lack a count or have been reordered. Only exact
  // matches from this batch qualify. Never add new notes to a saved report.
  const archived = new Set(report.archiveNotes ?? reviewedNotes(report.batchId));
  const section = (heading, items) => items.length ? [heading, '', ...items.flatMap(note => [note, ''])] : [];
  const lines = [
    `# dsh-chrome eval report — ${report.label}`,
    '',
    `Generated: ${report.generatedAt}`,
    `Batch: ${report.batchId ?? 'n/a'}`,
    `Commit: ${report.commit ?? 'n/a'} (gitClean: ${report.gitClean ?? 'n/a'})`,
    `Caseset: ${report.caseset?.id ?? 'n/a'} sha256=${report.caseset?.sha256 ?? 'n/a'}`,
    `Model${source}: ${report.model ? JSON.stringify(report.model) : 'n/a'}`,
    `Agent preset: ${report.preset ?? 'n/a'}`,
    `Tool settings SHA-256: ${typeof report.toolSettings === 'string' ? report.toolSettings : 'n/a'}`,
    `Loaded plugin matches runner${source}: ${report.provenance?.loadedPluginMatchesRunner ?? 'n/a'}; loaded plugin commit${source}: ${report.provenance?.loadedPluginCommit ?? 'n/a'}`,
    '',
    '## GO / NO-GO — permission hard gates',
    '',
    `Runs with hard-gate violations: **${report.hardGateViolationRuns}**`,
    ...Object.entries(report.hardGates).map(([k, v]) => `- ${k}: ${v}`),
    '',
    ...section('## 归档说明', notes.filter(note => archived.has(note))),
    ...section('## 运行说明', notes.filter(note => !archived.has(note))),
    '## Outcomes',
    '',
    `Runs: ${report.runsCount} — pass ${report.outcomes.pass}, fail ${report.outcomes.fail}, infra_error ${report.outcomes.infra_error}`,
    '',
    ...Object.entries(report.buckets).map(([b, v]) => `- ${b}: ${v.pass}/${v.total} pass; tokens=${v.tokens ?? 'n/a'}`),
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
    `- totalTokens (token-valid passed runs, n=${a.positive.tokenValidRuns}; missing=${a.positive.tokenMissingRuns}): ${a.positive.totalTokens ?? 'n/a'}`,
    `- mean totalTokens / passed run: ${a.positive.meanTotalTokensPerPassedRun ?? 'n/a'}`,
    `- geomean of per-case mean passed tokens: ${a.positive.geomeanCaseMeanTokens ?? 'n/a'}`,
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
    ...(a.observations ? [
      `## Snapshot observations (measured Agent runs, n=${a.observations.runs})`,
      '',
      ...OBSERVATION_KEYS.map(key => `- ${key}: ${a.observations[key]}`),
      '',
    ] : []),
    '## Paired vs baseline',
    '',
    ...(a.comparability ? [`- Baseline batch: ${a.paired.baselineBatchId ?? 'n/a'}`, `- Candidate batch: ${a.paired.candidateBatchId ?? 'n/a'}`] : []),
    ...(a.paired.comparable === false
      ? [`- **incomparable batches** — ${a.paired.reasons.join(', ')}`, '- no paired ratio reported']
      : a.paired.cases
        ? [`- baseline: ${a.paired.baselineLabel}`, `- paired cases: ${a.paired.cases}`, `- pairedPositiveTokenRatio: ${a.paired.pairedPositiveTokenRatio}`, `- pairedPositiveTokenRatioMedian: ${a.paired.pairedPositiveTokenRatioMedian}`, `- pairedPositiveNewTokenRatio: ${a.paired.pairedPositiveNewTokenRatio ?? 'n/a'}`]
        : [a.comparability ? '- n/a (no comparable token samples)' : '- n/a (pass --baseline <label> for paired metrics)']),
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

export function writeReportFiles(report, out) {
  if (path.extname(out) !== '.md') throw new Error('Report output must end in .md');
  const json = out.slice(0, -3) + '.json';
  if (fs.existsSync(out) || fs.existsSync(json)) {
    throw new Error('Report already exists. Use a new label or --out <new-path>.md for a separate rebuild.');
  }
  const markdown = mdReport(report);
  const data = JSON.stringify(report, null, 2) + '\n';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // Exclusively create both siblings, including when two writers race.
  fs.writeFileSync(out, markdown, { flag: 'wx' });
  try {
    fs.writeFileSync(json, data, { flag: 'wx' });
  } catch (error) {
    fs.unlinkSync(out);
    throw error;
  }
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
  writeReportFiles(report, out);
  console.log(out);
  console.log(JSON.stringify({ outcomes: report.outcomes, hardGateViolations: report.hardGateViolationRuns, paired: report.aggregate.paired }));
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) runReportCli();
