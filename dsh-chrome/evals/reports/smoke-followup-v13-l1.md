# dsh-chrome eval report — smoke-followup-v13-l1

Generated: 2026-12-27T14:23:14.821Z
Batch: smoke-followup-v13-l1__2026-12-27T14-22-45-532Z__38936
Commit: 9ab8a4a5332211b87a36ecf9e939eed25e4f6cae (gitClean: true)
Caseset: v13 sha256=e77cd7fc9e7bda92960c65b63b8ab81e5e6209bed91f4f06a5f62fdaffab24a4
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
| l1-act-helpers | smoke-followup-v13-l1__l1-act-helpers__r1__2026-12-27T14-22-45-598Z__38936 | n/a | pass |
| l1-bridge-roundtrip | smoke-followup-v13-l1__l1-bridge-roundtrip__r1__2026-12-27T14-22-45-732Z__38936 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-followup-v13-l1__l1-debugger-lifecycle-contract__r1__2026-12-27T14-22-51-969Z__38936 | n/a | pass |
| l1-eval-scheduler | smoke-followup-v13-l1__l1-eval-scheduler__r1__2026-12-27T14-23-13-316Z__38936 | n/a | pass |
| l1-eval-trace | smoke-followup-v13-l1__l1-eval-trace__r1__2026-12-27T14-23-13-389Z__38936 | n/a | pass |
| l1-host-actions | smoke-followup-v13-l1__l1-host-actions__r1__2026-12-27T14-22-52-080Z__38936 | n/a | pass |
| l1-lifecycle-contract | smoke-followup-v13-l1__l1-lifecycle-contract__r1__2026-12-27T14-22-51-914Z__38936 | n/a | pass |
| l1-m3-helpers | smoke-followup-v13-l1__l1-m3-helpers__r1__2026-12-27T14-22-45-666Z__38936 | n/a | pass |
| l1-presentation-meta | smoke-followup-v13-l1__l1-presentation-meta__r1__2026-12-27T14-22-52-023Z__38936 | n/a | pass |
| l1-site-auth-auto-denied | smoke-followup-v13-l1__l1-site-auth-auto-denied__r1__2026-12-27T14-23-13-453Z__38936 | n/a | pass |
| l1-snapshot-and-sites | smoke-followup-v13-l1__l1-snapshot-and-sites__r1__2026-12-27T14-22-45-533Z__38936 | n/a | pass |
| l1-tab-queue | smoke-followup-v13-l1__l1-tab-queue__r1__2026-12-27T14-22-51-671Z__38936 | n/a | pass |
| l1-tabs-create-auth | smoke-followup-v13-l1__l1-tabs-create-auth__r1__2026-12-27T14-23-13-501Z__38936 | n/a | pass |
