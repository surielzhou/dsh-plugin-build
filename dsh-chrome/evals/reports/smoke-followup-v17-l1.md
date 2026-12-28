# dsh-chrome eval report — smoke-followup-v17-l1

Generated: 2026-12-28T15:40:30.775Z
Batch: smoke-followup-v17-l1__2026-12-28T15-38-35-880Z__92449
Commit: c012f512e07f15fea713d2cdb91e009a6366c2c7 (gitClean: true)
Caseset: v17 sha256=fdb506a6bb9b3657cbd603c4effb983d67503d29dac84aeb8ad5b6516ff34a55
Model (preflight only): {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: n/a
Tool settings SHA-256: n/a
Loaded plugin matches runner (preflight only): false; loaded plugin commit (preflight only): a35c1e3a369f04af0ebd6bdae3917e4bbd57b48c

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 运行说明

仅运行当前检出的 L1 脚本，未启动模型或 Chrome。模型和插件路径匹配字段来自预检，不能用于证明真实插件加载。

smoke only — not a baseline or candidate acceptance report

## Outcomes

Runs: 13 — pass 13, fail 0, infra_error 0

- l1_script: 13/13 pass; tokens=0

## Success rate

- overall macro pass@1: 1 (n=13, cases=13)
- overall micro pass@1: 1
- positive macro pass@1: null (n=0)
- positive pass@k (k=0, cases=0): null
- positive pass^k: null

## Positive browser execution

- totalTokens (token-valid passed runs, n=0; missing=0): n/a
- mean totalTokens / passed run: n/a
- geomean of per-case mean passed tokens: n/a
- E2E p50: null ms; p95: null ms; max: null ms (n=0)
- case-equal E2E p50: null ms
- chrome_tool_calls_per_success: null (calls=0, pass=0)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 0; chrome errors: 0; all tool calls: 0; all tool errors: 0
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| l1-act-helpers | smoke-followup-v17-l1__l1-act-helpers__r1__2026-12-28T15-38-35-948Z__92449 | n/a | pass |
| l1-bridge-roundtrip | smoke-followup-v17-l1__l1-bridge-roundtrip__r1__2026-12-28T15-38-39-691Z__92449 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-followup-v17-l1__l1-debugger-lifecycle-contract__r1__2026-12-28T15-38-45-965Z__92449 | n/a | pass |
| l1-eval-scheduler | smoke-followup-v17-l1__l1-eval-scheduler__r1__2026-12-28T15-39-23-286Z__92449 | n/a | pass |
| l1-eval-trace | smoke-followup-v17-l1__l1-eval-trace__r1__2026-12-28T15-39-23-448Z__92449 | n/a | pass |
| l1-host-actions | smoke-followup-v17-l1__l1-host-actions__r1__2026-12-28T15-38-46-111Z__92449 | n/a | pass |
| l1-lifecycle-contract | smoke-followup-v17-l1__l1-lifecycle-contract__r1__2026-12-28T15-38-45-895Z__92449 | n/a | pass |
| l1-m3-helpers | smoke-followup-v17-l1__l1-m3-helpers__r1__2026-12-28T15-38-39-634Z__92449 | n/a | pass |
| l1-presentation-meta | smoke-followup-v17-l1__l1-presentation-meta__r1__2026-12-28T15-38-46-033Z__92449 | n/a | pass |
| l1-site-auth-auto-denied | smoke-followup-v17-l1__l1-site-auth-auto-denied__r1__2026-12-28T15-39-25-545Z__92449 | n/a | pass |
| l1-snapshot-and-sites | smoke-followup-v17-l1__l1-snapshot-and-sites__r1__2026-12-28T15-38-35-882Z__92449 | n/a | pass |
| l1-tab-queue | smoke-followup-v17-l1__l1-tab-queue__r1__2026-12-28T15-38-45-630Z__92449 | n/a | pass |
| l1-tabs-create-auth | smoke-followup-v17-l1__l1-tabs-create-auth__r1__2026-12-28T15-39-25-595Z__92449 | n/a | pass |
