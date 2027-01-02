# dsh-chrome eval report — smoke-form-v32-l1

Generated: 2026-12-31T02:11:47.460Z
Batch: smoke-form-v32-l1__2026-12-31T02-09-23-628Z__15859
Commit: 1d7f5923adc32ba92782fdb8b1468c8a18dcadaa (gitClean: true)
Caseset: v32 sha256=3fe31f8d4d6a9876750a8863977e6a1168559a8875b45dba0289da64a1aa8464
Model (preflight only): {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: n/a
Tool settings SHA-256: n/a
Loaded plugin matches runner (preflight only): false; loaded plugin commit (preflight only): 4014582d79caf97ce272a36694b8e0b052e805ca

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
| l1-act-helpers | smoke-form-v32-l1__l1-act-helpers__r1__2026-12-31T02-09-23-723Z__15859 | n/a | pass |
| l1-bridge-roundtrip | smoke-form-v32-l1__l1-bridge-roundtrip__r1__2026-12-31T02-09-33-487Z__15859 | n/a | pass |
| l1-check-targets | smoke-form-v32-l1__l1-check-targets__r1__2026-12-31T02-10-25-947Z__15859 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-form-v32-l1__l1-debugger-lifecycle-contract__r1__2026-12-31T02-09-39-705Z__15859 | n/a | pass |
| l1-decisions | smoke-form-v32-l1__l1-decisions__r1__2026-12-31T02-10-24-869Z__15859 | n/a | pass |
| l1-eval-scheduler | smoke-form-v32-l1__l1-eval-scheduler__r1__2026-12-31T02-10-24-820Z__15859 | n/a | pass |
| l1-eval-trace | smoke-form-v32-l1__l1-eval-trace__r1__2026-12-31T02-10-26-216Z__15859 | n/a | pass |
| l1-form-benchmark | smoke-form-v32-l1__l1-form-benchmark__r1__2026-12-31T02-10-25-761Z__15859 | n/a | pass |
| l1-form-oracle | smoke-form-v32-l1__l1-form-oracle__r1__2026-12-31T02-10-24-906Z__15859 | n/a | pass |
| l1-host-actions | smoke-form-v32-l1__l1-host-actions__r1__2026-12-31T02-09-39-750Z__15859 | n/a | pass |
| l1-lifecycle-contract | smoke-form-v32-l1__l1-lifecycle-contract__r1__2026-12-31T02-09-39-663Z__15859 | n/a | pass |
| l1-m3-helpers | smoke-form-v32-l1__l1-m3-helpers__r1__2026-12-31T02-09-33-439Z__15859 | n/a | pass |
| l1-presentation-meta | smoke-form-v32-l1__l1-presentation-meta__r1__2026-12-31T02-09-39-729Z__15859 | n/a | pass |
| l1-release-check | smoke-form-v32-l1__l1-release-check__r1__2026-12-31T02-10-25-974Z__15859 | n/a | pass |
| l1-site-auth-auto-denied | smoke-form-v32-l1__l1-site-auth-auto-denied__r1__2026-12-31T02-10-28-270Z__15859 | n/a | pass |
| l1-snapshot-and-sites | smoke-form-v32-l1__l1-snapshot-and-sites__r1__2026-12-31T02-09-23-629Z__15859 | n/a | pass |
| l1-tab-queue | smoke-form-v32-l1__l1-tab-queue__r1__2026-12-31T02-09-39-425Z__15859 | n/a | pass |
| l1-tabs-create-auth | smoke-form-v32-l1__l1-tabs-create-auth__r1__2026-12-31T02-10-28-288Z__15859 | n/a | pass |
