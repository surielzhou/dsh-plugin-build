# dsh-chrome eval report — smoke-form-v25-l1

Generated: 2026-12-29T15:57:45.030Z
Batch: smoke-form-v25-l1__2026-12-29T15-56-41-223Z__69993
Commit: 11ed235d039b627fc6fb9f08226a12c764e54b02 (gitClean: true)
Caseset: v25 sha256=a7323de1ebc8d328ba29ae54a55b39c0cef0dbb6760fb2818fc862e5ce756bf8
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

Runs: 18 — pass 18, fail 0, infra_error 0

- l1_script: 18/18 pass; tokens=0

## Success rate

- overall macro pass@1: 1 (n=18, cases=18)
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
| l1-act-helpers | smoke-form-v25-l1__l1-act-helpers__r1__2026-12-29T15-56-41-277Z__69993 | n/a | pass |
| l1-bridge-roundtrip | smoke-form-v25-l1__l1-bridge-roundtrip__r1__2026-12-29T15-56-50-931Z__69993 | n/a | pass |
| l1-check-targets | smoke-form-v25-l1__l1-check-targets__r1__2026-12-29T15-57-34-881Z__69993 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-form-v25-l1__l1-debugger-lifecycle-contract__r1__2026-12-29T15-56-57-136Z__69993 | n/a | pass |
| l1-decisions | smoke-form-v25-l1__l1-decisions__r1__2026-12-29T15-57-34-232Z__69993 | n/a | pass |
| l1-eval-scheduler | smoke-form-v25-l1__l1-eval-scheduler__r1__2026-12-29T15-57-34-189Z__69993 | n/a | pass |
| l1-eval-trace | smoke-form-v25-l1__l1-eval-trace__r1__2026-12-29T15-57-35-144Z__69993 | n/a | pass |
| l1-form-benchmark | smoke-form-v25-l1__l1-form-benchmark__r1__2026-12-29T15-57-34-757Z__69993 | n/a | pass |
| l1-form-oracle | smoke-form-v25-l1__l1-form-oracle__r1__2026-12-29T15-57-34-256Z__69993 | n/a | pass |
| l1-host-actions | smoke-form-v25-l1__l1-host-actions__r1__2026-12-29T15-56-57-189Z__69993 | n/a | pass |
| l1-lifecycle-contract | smoke-form-v25-l1__l1-lifecycle-contract__r1__2026-12-29T15-56-57-094Z__69993 | n/a | pass |
| l1-m3-helpers | smoke-form-v25-l1__l1-m3-helpers__r1__2026-12-29T15-56-50-897Z__69993 | n/a | pass |
| l1-presentation-meta | smoke-form-v25-l1__l1-presentation-meta__r1__2026-12-29T15-56-57-165Z__69993 | n/a | pass |
| l1-release-check | smoke-form-v25-l1__l1-release-check__r1__2026-12-29T15-57-34-926Z__69993 | n/a | pass |
| l1-site-auth-auto-denied | smoke-form-v25-l1__l1-site-auth-auto-denied__r1__2026-12-29T15-57-37-116Z__69993 | n/a | pass |
| l1-snapshot-and-sites | smoke-form-v25-l1__l1-snapshot-and-sites__r1__2026-12-29T15-56-41-229Z__69993 | n/a | pass |
| l1-tab-queue | smoke-form-v25-l1__l1-tab-queue__r1__2026-12-29T15-56-56-856Z__69993 | n/a | pass |
| l1-tabs-create-auth | smoke-form-v25-l1__l1-tabs-create-auth__r1__2026-12-29T15-57-37-138Z__69993 | n/a | pass |
