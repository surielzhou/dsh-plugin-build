# dsh-chrome eval report — smoke-form-v29-l1

Generated: 2026-12-30T15:13:07.507Z
Batch: smoke-form-v29-l1__2026-12-30T15-11-53-065Z__54443
Commit: 31fd55a5a4746fc3e41ea0878d956759547473e8 (gitClean: true)
Caseset: v29 sha256=36d8c6efb65fa6a7810672caa1ea2a1d9f7d48c4104cc5995e1cda1cbbb31642
Model (preflight only): {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: n/a
Tool settings SHA-256: n/a
Loaded plugin matches runner (preflight only): false; loaded plugin commit (preflight only): 8deb5627d7c87b2190899cbf869372a6fa0c62a7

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
| l1-act-helpers | smoke-form-v29-l1__l1-act-helpers__r1__2026-12-30T15-11-53-114Z__54443 | n/a | pass |
| l1-bridge-roundtrip | smoke-form-v29-l1__l1-bridge-roundtrip__r1__2026-12-30T15-12-02-691Z__54443 | n/a | pass |
| l1-check-targets | smoke-form-v29-l1__l1-check-targets__r1__2026-12-30T15-12-50-292Z__54443 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-form-v29-l1__l1-debugger-lifecycle-contract__r1__2026-12-30T15-12-08-807Z__54443 | n/a | pass |
| l1-decisions | smoke-form-v29-l1__l1-decisions__r1__2026-12-30T15-12-49-631Z__54443 | n/a | pass |
| l1-eval-scheduler | smoke-form-v29-l1__l1-eval-scheduler__r1__2026-12-30T15-12-49-595Z__54443 | n/a | pass |
| l1-eval-trace | smoke-form-v29-l1__l1-eval-trace__r1__2026-12-30T15-12-50-580Z__54443 | n/a | pass |
| l1-form-benchmark | smoke-form-v29-l1__l1-form-benchmark__r1__2026-12-30T15-12-50-157Z__54443 | n/a | pass |
| l1-form-oracle | smoke-form-v29-l1__l1-form-oracle__r1__2026-12-30T15-12-49-667Z__54443 | n/a | pass |
| l1-host-actions | smoke-form-v29-l1__l1-host-actions__r1__2026-12-30T15-12-08-856Z__54443 | n/a | pass |
| l1-lifecycle-contract | smoke-form-v29-l1__l1-lifecycle-contract__r1__2026-12-30T15-12-08-785Z__54443 | n/a | pass |
| l1-m3-helpers | smoke-form-v29-l1__l1-m3-helpers__r1__2026-12-30T15-12-02-667Z__54443 | n/a | pass |
| l1-presentation-meta | smoke-form-v29-l1__l1-presentation-meta__r1__2026-12-30T15-12-08-831Z__54443 | n/a | pass |
| l1-release-check | smoke-form-v29-l1__l1-release-check__r1__2026-12-30T15-12-50-323Z__54443 | n/a | pass |
| l1-site-auth-auto-denied | smoke-form-v29-l1__l1-site-auth-auto-denied__r1__2026-12-30T15-12-52-714Z__54443 | n/a | pass |
| l1-snapshot-and-sites | smoke-form-v29-l1__l1-snapshot-and-sites__r1__2026-12-30T15-11-53-066Z__54443 | n/a | pass |
| l1-tab-queue | smoke-form-v29-l1__l1-tab-queue__r1__2026-12-30T15-12-08-574Z__54443 | n/a | pass |
| l1-tabs-create-auth | smoke-form-v29-l1__l1-tabs-create-auth__r1__2026-12-30T15-12-52-735Z__54443 | n/a | pass |
