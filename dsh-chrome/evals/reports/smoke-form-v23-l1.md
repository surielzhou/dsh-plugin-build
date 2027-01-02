# dsh-chrome eval report — smoke-form-v23-l1

Generated: 2026-12-29T15:38:51.279Z
Batch: smoke-form-v23-l1__2026-12-29T15-37-55-803Z__64935
Commit: 505d10d3b8616824e51af8639069c9e464227e86 (gitClean: true)
Caseset: v23 sha256=0c1ae03e749df34810531b56e5673c0c061c2ff424e0e736c213db782adf217d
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

Runs: 17 — pass 17, fail 0, infra_error 0

- l1_script: 17/17 pass; tokens=0

## Success rate

- overall macro pass@1: 1 (n=17, cases=17)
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
| l1-act-helpers | smoke-form-v23-l1__l1-act-helpers__r1__2026-12-29T15-37-55-850Z__64935 | n/a | pass |
| l1-bridge-roundtrip | smoke-form-v23-l1__l1-bridge-roundtrip__r1__2026-12-29T15-38-05-498Z__64935 | n/a | pass |
| l1-check-targets | smoke-form-v23-l1__l1-check-targets__r1__2026-12-29T15-38-49-290Z__64935 | n/a | pass |
| l1-debugger-lifecycle-contract | smoke-form-v23-l1__l1-debugger-lifecycle-contract__r1__2026-12-29T15-38-11-690Z__64935 | n/a | pass |
| l1-decisions | smoke-form-v23-l1__l1-decisions__r1__2026-12-29T15-38-48-674Z__64935 | n/a | pass |
| l1-eval-scheduler | smoke-form-v23-l1__l1-eval-scheduler__r1__2026-12-29T15-38-48-630Z__64935 | n/a | pass |
| l1-eval-trace | smoke-form-v23-l1__l1-eval-trace__r1__2026-12-29T15-38-49-318Z__64935 | n/a | pass |
| l1-form-benchmark | smoke-form-v23-l1__l1-form-benchmark__r1__2026-12-29T15-38-49-209Z__64935 | n/a | pass |
| l1-form-oracle | smoke-form-v23-l1__l1-form-oracle__r1__2026-12-29T15-38-48-704Z__64935 | n/a | pass |
| l1-host-actions | smoke-form-v23-l1__l1-host-actions__r1__2026-12-29T15-38-11-737Z__64935 | n/a | pass |
| l1-lifecycle-contract | smoke-form-v23-l1__l1-lifecycle-contract__r1__2026-12-29T15-38-11-662Z__64935 | n/a | pass |
| l1-m3-helpers | smoke-form-v23-l1__l1-m3-helpers__r1__2026-12-29T15-38-05-468Z__64935 | n/a | pass |
| l1-presentation-meta | smoke-form-v23-l1__l1-presentation-meta__r1__2026-12-29T15-38-11-713Z__64935 | n/a | pass |
| l1-site-auth-auto-denied | smoke-form-v23-l1__l1-site-auth-auto-denied__r1__2026-12-29T15-38-51-187Z__64935 | n/a | pass |
| l1-snapshot-and-sites | smoke-form-v23-l1__l1-snapshot-and-sites__r1__2026-12-29T15-37-55-807Z__64935 | n/a | pass |
| l1-tab-queue | smoke-form-v23-l1__l1-tab-queue__r1__2026-12-29T15-38-11-437Z__64935 | n/a | pass |
| l1-tabs-create-auth | smoke-form-v23-l1__l1-tabs-create-auth__r1__2026-12-29T15-38-51-214Z__64935 | n/a | pass |
