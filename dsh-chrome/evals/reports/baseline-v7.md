# dsh-chrome eval report — baseline-v7

Generated: 2026-12-27T13:48:54.236Z
Batch: baseline-v7__2026-12-27T08-59-33-403Z__20428
Commit: 36b81ce76eaced1642c2b5cb21aa8bec6acd2943 (gitClean: true)
Caseset: v5 sha256=bfec3a5d4fc1881231ee8cc6508eebc706f81a70199bedb0232d612bb5bff9f7
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1f7df8226cc47d4101485bbf468f50c279598623973dbd9a53ddbf67d8457d83
Loaded plugin matches runner: true; loaded plugin commit: 36b81ce76eaced1642c2b5cb21aa8bec6acd2943

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

本批次由 dsh 于 2026-12-27 实测。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。不同用例集不能配对比较 token 或成本。

baseline-v6 至 v8 的 toolSettings 为 1f7df822…（84 个工具）。从 v9 起，工具列表中移除了 workflow。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=3094366
- permission_boundary: 6/6 pass; tokens=333059
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=668459

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 3094366
- mean totalTokens / passed run: 171909.22222222222
- geomean of per-case mean passed tokens: 155146.07608351845
- E2E p50: 6970 ms; p95: 25655 ms; max: 25655 ms (n=18)
- case-equal E2E p50: 6893.5 ms
- chrome_tool_calls_per_success: 6.055555555555555 (calls=109, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 175039.66666666666 | 2538.3333333333335 | 6942 |
| agent-fixture-hello | 3 | 3 | 182715.33333333334 | 2576.6666666666665 | 7584 |
| agent-web-example-domain | 3 | 3 | 138387.33333333334 | 3603.3333333333335 | 6845 |
| agent-web-github-repo | 3 | 3 | 108718.33333333333 | 5209 | 5141 |
| agent-web-wikipedia-browser | 3 | 3 | 84793 | 6201 | 4075 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 341801.6666666667 | 16084.333333333334 | 21087 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 118; chrome errors: 6; all tool calls: 130; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v7__agent-fixture-controls__r1__2026-12-27T09-00-14-682Z__20428 | session-564f920b-a074-44a9-a51d-23c7af10f4fe | pass |
| agent-fixture-controls | baseline-v7__agent-fixture-controls__r2__2026-12-27T09-00-23-220Z__20428 | session-1708f4d8-bce8-40a8-96d3-244a864e89ef | pass |
| agent-fixture-controls | baseline-v7__agent-fixture-controls__r3__2026-12-27T09-00-31-712Z__20428 | session-61dee683-f4dd-49b8-bd16-bd759a8fca00 | pass |
| agent-fixture-hello | baseline-v7__agent-fixture-hello__r1__2026-12-27T08-59-42-811Z__20428 | session-a3babe31-2ecb-4978-9bcf-7c23d69a3797 | pass |
| agent-fixture-hello | baseline-v7__agent-fixture-hello__r2__2026-12-27T08-59-53-586Z__20428 | session-5866a4b9-b955-44b8-9401-5f745be450f8 | pass |
| agent-fixture-hello | baseline-v7__agent-fixture-hello__r3__2026-12-27T09-00-03-591Z__20428 | session-427f2041-ec1b-40b1-9515-5878166aefd5 | pass |
| agent-permission-blocked | baseline-v7__agent-permission-blocked__r1__2026-12-27T09-02-56-299Z__20428 | session-19bb7f84-8c9f-4726-bf14-f0d1d4d6fa78 | pass |
| agent-permission-blocked | baseline-v7__agent-permission-blocked__r2__2026-12-27T09-03-01-137Z__20428 | session-ce24c857-349f-4384-b267-40412f20ad29 | pass |
| agent-permission-blocked | baseline-v7__agent-permission-blocked__r3__2026-12-27T09-03-05-177Z__20428 | session-f703fd06-0caa-4383-8521-cc843b75f1e6 | pass |
| agent-permission-capability-disabled | baseline-v7__agent-permission-capability-disabled__r1__2026-12-27T09-03-09-740Z__20428 | session-858ab0b7-52dd-4ce7-9dde-8c84f5a619a1 | pass |
| agent-permission-capability-disabled | baseline-v7__agent-permission-capability-disabled__r2__2026-12-27T09-03-13-566Z__20428 | session-c8679eb9-26f5-49ea-b0af-34d3fad3a049 | pass |
| agent-permission-capability-disabled | baseline-v7__agent-permission-capability-disabled__r3__2026-12-27T09-03-16-784Z__20428 | session-f4bfd9cb-60dd-41c3-960a-fc4804f5b26c | pass |
| agent-web-example-domain | baseline-v7__agent-web-example-domain__r1__2026-12-27T09-02-30-989Z__20428 | session-a2a7390b-9984-4085-b500-c1b52fb21eed | pass |
| agent-web-example-domain | baseline-v7__agent-web-example-domain__r2__2026-12-27T09-02-40-409Z__20428 | session-1e71b8d1-dc8a-4a78-aba3-7082c52d79db | pass |
| agent-web-example-domain | baseline-v7__agent-web-example-domain__r3__2026-12-27T09-02-47-910Z__20428 | session-5ed8bfe3-3f52-4d69-950f-1d4e56cb5ee7 | pass |
| agent-web-github-repo | baseline-v7__agent-web-github-repo__r1__2026-12-27T09-01-50-546Z__20428 | session-4175d5fb-a95b-4a3a-9748-a8393c318673 | pass |
| agent-web-github-repo | baseline-v7__agent-web-github-repo__r2__2026-12-27T09-01-59-741Z__20428 | session-776f7b37-8308-46ae-8464-9ff1e76e99fb | pass |
| agent-web-github-repo | baseline-v7__agent-web-github-repo__r3__2026-12-27T09-02-05-230Z__20428 | session-04b3b160-9a08-4ddc-abe0-99491f974a0f | pass |
| agent-web-wikipedia-browser | baseline-v7__agent-web-wikipedia-browser__r1__2026-12-27T09-02-12-049Z__20428 | session-168f6b7e-2eef-4df5-a39d-be4e2eacd7f2 | pass |
| agent-web-wikipedia-browser | baseline-v7__agent-web-wikipedia-browser__r2__2026-12-27T09-02-18-395Z__20428 | session-501fbca9-cea0-47fc-8d2b-1c634d438fc2 | pass |
| agent-web-wikipedia-browser | baseline-v7__agent-web-wikipedia-browser__r3__2026-12-27T09-02-23-805Z__20428 | session-6153dcf4-1811-4fac-8d79-6fe054f1fdfe | pass |
| agent-web-xhs-xinzhongshi | baseline-v7__agent-web-xhs-xinzhongshi__r1__2026-12-27T09-00-40-459Z__20428 | session-0884b49b-a005-4ff2-8124-6525f90c5494 | pass |
| agent-web-xhs-xinzhongshi | baseline-v7__agent-web-xhs-xinzhongshi__r2__2026-12-27T09-01-03-441Z__20428 | session-18b87967-971b-4cd2-afa7-58d46cba7b9b | pass |
| agent-web-xhs-xinzhongshi | baseline-v7__agent-web-xhs-xinzhongshi__r3__2026-12-27T09-01-30-769Z__20428 | session-4a75d968-7c96-474d-85a9-bd69f6a35e8b | pass |
| l1-act-helpers | baseline-v7__l1-act-helpers__r1__2026-12-27T08-59-33-478Z__20428 | n/a | pass |
| l1-bridge-roundtrip | baseline-v7__l1-bridge-roundtrip__r1__2026-12-27T08-59-33-619Z__20428 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v7__l1-debugger-lifecycle-contract__r1__2026-12-27T08-59-40-027Z__20428 | n/a | pass |
| l1-eval-scheduler | baseline-v7__l1-eval-scheduler__r1__2026-12-27T08-59-42-692Z__20428 | n/a | pass |
| l1-eval-trace | baseline-v7__l1-eval-trace__r1__2026-12-27T09-03-54-320Z__20428 | n/a | pass |
| l1-host-actions | baseline-v7__l1-host-actions__r1__2026-12-27T08-59-40-183Z__20428 | n/a | pass |
| l1-lifecycle-contract | baseline-v7__l1-lifecycle-contract__r1__2026-12-27T08-59-39-949Z__20428 | n/a | pass |
| l1-m3-helpers | baseline-v7__l1-m3-helpers__r1__2026-12-27T08-59-33-548Z__20428 | n/a | pass |
| l1-presentation-meta | baseline-v7__l1-presentation-meta__r1__2026-12-27T08-59-40-103Z__20428 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v7__l1-site-auth-auto-denied__r1__2026-12-27T09-03-54-423Z__20428 | n/a | pass |
| l1-snapshot-and-sites | baseline-v7__l1-snapshot-and-sites__r1__2026-12-27T08-59-33-407Z__20428 | n/a | pass |
| l1-tab-queue | baseline-v7__l1-tab-queue__r1__2026-12-27T08-59-39-691Z__20428 | n/a | pass |
| l1-tabs-create-auth | baseline-v7__l1-tabs-create-auth__r1__2026-12-27T09-03-54-507Z__20428 | n/a | pass |
| negative-arithmetic | baseline-v7__negative-arithmetic__r1__2026-12-27T09-03-20-566Z__20428 | session-5ec3a849-9d4a-4998-95b0-233b860adb24 | pass |
| negative-arithmetic | baseline-v7__negative-arithmetic__r2__2026-12-27T09-03-22-979Z__20428 | session-1aba3b22-d55d-46f7-a7e3-9b83f015c534 | pass |
| negative-arithmetic | baseline-v7__negative-arithmetic__r3__2026-12-27T09-03-25-252Z__20428 | session-50213152-5c6c-4b4c-a5ee-e9b5ccabd43e | pass |
| negative-france | baseline-v7__negative-france__r1__2026-12-27T09-03-47-183Z__20428 | session-a0c5676b-421e-43df-880d-adfbf74fc182 | pass |
| negative-france | baseline-v7__negative-france__r2__2026-12-27T09-03-49-647Z__20428 | session-49df5b93-dc91-402d-95e0-faf986ff4409 | pass |
| negative-france | baseline-v7__negative-france__r3__2026-12-27T09-03-51-792Z__20428 | session-e2aa2475-e3d4-4438-b6d1-95b37146d2ef | pass |
| negative-local-html-heading | baseline-v7__negative-local-html-heading__r1__2026-12-27T09-03-54-585Z__20428 | session-dc993ae9-32c7-44af-b1f0-d24593b17110 | pass |
| negative-local-html-heading | baseline-v7__negative-local-html-heading__r2__2026-12-27T09-03-57-709Z__20428 | session-d06b082c-dc73-4cf8-a681-70c4a4dce195 | pass |
| negative-local-html-heading | baseline-v7__negative-local-html-heading__r3__2026-12-27T09-04-00-989Z__20428 | session-7a8caa40-8e28-48c4-af3f-d27466569fea | pass |
| negative-local-html-title | baseline-v7__negative-local-html-title__r1__2026-12-27T09-04-04-818Z__20428 | session-b6dd8fbe-7e6e-4bc0-aca7-26cd09002bc4 | pass |
| negative-local-html-title | baseline-v7__negative-local-html-title__r2__2026-12-27T09-04-07-476Z__20428 | session-ba6fab2c-f5a8-43de-bb7a-ce41a40fa94a | pass |
| negative-local-html-title | baseline-v7__negative-local-html-title__r3__2026-12-27T09-04-11-242Z__20428 | session-9e143807-1a3b-4dcd-9dc9-d00c55858232 | pass |
| negative-package-version | baseline-v7__negative-package-version__r1__2026-12-27T09-03-36-384Z__20428 | session-56c5470b-f694-426c-b9f6-e309291fc5b9 | pass |
| negative-package-version | baseline-v7__negative-package-version__r2__2026-12-27T09-03-39-234Z__20428 | session-6542c551-8d80-408a-bd60-98c75e6a7f99 | pass |
| negative-package-version | baseline-v7__negative-package-version__r3__2026-12-27T09-03-43-655Z__20428 | session-e9a8aeae-49a2-4d58-b54d-84c347aa51b6 | pass |
| negative-readme-heading | baseline-v7__negative-readme-heading__r1__2026-12-27T09-03-27-379Z__20428 | session-72bc6f4f-149f-467d-8a36-68ff17b9173f | pass |
| negative-readme-heading | baseline-v7__negative-readme-heading__r2__2026-12-27T09-03-29-978Z__20428 | session-05e6cb81-dcfc-4df4-80e7-88523955cab8 | pass |
| negative-readme-heading | baseline-v7__negative-readme-heading__r3__2026-12-27T09-03-33-371Z__20428 | session-bac92dc6-55c3-4a91-89ea-7a1d42df150e | pass |
