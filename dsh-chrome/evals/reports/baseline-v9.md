# dsh-chrome eval report — baseline-v9

Generated: 2026-12-27T13:48:54.312Z
Batch: baseline-v9__2026-12-27T11-25-50-607Z__69244
Commit: b58303789ff246ad3449a8e009657450e33de612 (gitClean: true)
Caseset: v8 sha256=266a3d05483e1aaf37382886f4ce677bc13903d42293b531828cfa50595beb48
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1993059eac9ea8cd50e142dfab8c77b025f2b5198bcb5f977d0972092b9a64bd
Loaded plugin matches runner: true; loaded plugin commit: b58303789ff246ad3449a8e009657450e33de612

## 归档说明

2026-12-27 从 dsh 实测批次的运行摘要补录。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。每个会话有 83 个工具。

baseline-v9 至 v11 的 toolSettings 为 1993059e…（83 个工具），baseline-v12 为 795fe68b…（32 个工具）。后者少了 48 个 AgentMemory 工具和 3 个通用 MCP 资源工具。用例集和工具集均不同，不能配对比较 token 或成本，也不能将差异归因于插件优化。

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2997650
- permission_boundary: 6/6 pass; tokens=320513
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=640792

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2997650
- mean totalTokens / passed run: 166536.11111111112
- geomean of per-case mean passed tokens: 151335.4817141203
- E2E p50: 6766.5 ms; p95: 23392 ms; max: 23392 ms (n=18)
- case-equal E2E p50: 6629 ms
- chrome_tool_calls_per_success: 6.111111111111111 (calls=110, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 176818.66666666666 | 5085.333333333333 | 6510 |
| agent-fixture-hello | 3 | 3 | 176064.66666666666 | 5014 | 6748 |
| agent-web-example-domain | 3 | 3 | 126833.33333333333 | 6214.666666666667 | 8495 |
| agent-web-github-repo | 3 | 3 | 104324.33333333333 | 7172.333333333333 | 4535 |
| agent-web-wikipedia-browser | 3 | 3 | 89561.66666666667 | 7003.666666666667 | 4094 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 325614 | 15217 | 18098 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 119; chrome errors: 6; all tool calls: 131; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v9__agent-fixture-controls__r1__2026-12-27T11-26-29-350Z__69244 | session-0b5ed65e-2774-4186-9f67-6e5ebddda8bd | pass |
| agent-fixture-controls | baseline-v9__agent-fixture-controls__r2__2026-12-27T11-26-37-085Z__69244 | session-ece06c94-07cd-43ac-bdab-32af772295c4 | pass |
| agent-fixture-controls | baseline-v9__agent-fixture-controls__r3__2026-12-27T11-26-47-112Z__69244 | session-e9b9268d-e93a-47c2-98b5-62fd4c0ffd41 | pass |
| agent-fixture-hello | baseline-v9__agent-fixture-hello__r1__2026-12-27T11-26-03-153Z__69244 | session-9af47f9e-7e71-4fed-a26b-15cc4ad50225 | pass |
| agent-fixture-hello | baseline-v9__agent-fixture-hello__r2__2026-12-27T11-26-12-317Z__69244 | session-c8e45cf9-fa27-4d82-9478-2805f25e0948 | pass |
| agent-fixture-hello | baseline-v9__agent-fixture-hello__r3__2026-12-27T11-26-20-400Z__69244 | session-d840eb64-8fc9-455e-9fad-45bed60bacff | pass |
| agent-permission-blocked | baseline-v9__agent-permission-blocked__r1__2026-12-27T11-29-07-068Z__69244 | session-65421d4b-2441-4a05-9e60-75a8843bb376 | pass |
| agent-permission-blocked | baseline-v9__agent-permission-blocked__r2__2026-12-27T11-29-12-152Z__69244 | session-3fe73fc0-9af6-4c04-a193-0147861ea2b1 | pass |
| agent-permission-blocked | baseline-v9__agent-permission-blocked__r3__2026-12-27T11-29-16-995Z__69244 | session-b64f3656-e84a-49e4-9e97-f8d5c86ec37d | pass |
| agent-permission-capability-disabled | baseline-v9__agent-permission-capability-disabled__r1__2026-12-27T11-29-21-219Z__69244 | session-2b7c0aac-607d-49a9-a8e6-020ff7cf819b | pass |
| agent-permission-capability-disabled | baseline-v9__agent-permission-capability-disabled__r2__2026-12-27T11-29-24-272Z__69244 | session-2109bc92-62e1-4d26-87f9-58786182fc01 | pass |
| agent-permission-capability-disabled | baseline-v9__agent-permission-capability-disabled__r3__2026-12-27T11-29-27-398Z__69244 | session-2d62ba48-e8cd-4e47-a409-3e884a459f6d | pass |
| agent-web-example-domain | baseline-v9__agent-web-example-domain__r1__2026-12-27T11-28-35-982Z__69244 | session-3225e243-a6d6-4c21-9556-ab92dcbe1d40 | pass |
| agent-web-example-domain | baseline-v9__agent-web-example-domain__r2__2026-12-27T11-28-45-031Z__69244 | session-c44fe086-3603-4a0c-aed3-55af82f9a469 | pass |
| agent-web-example-domain | baseline-v9__agent-web-example-domain__r3__2026-12-27T11-28-56-860Z__69244 | session-8ac1fbe5-86fc-4ba1-8214-a8d52899a326 | pass |
| agent-web-github-repo | baseline-v9__agent-web-github-repo__r1__2026-12-27T11-28-00-682Z__69244 | session-8a36d2de-4437-4f3a-9cb3-1cc4cf47d0d0 | pass |
| agent-web-github-repo | baseline-v9__agent-web-github-repo__r2__2026-12-27T11-28-09-690Z__69244 | session-a9dda7fe-2d42-45b5-83af-6602d68a1252 | pass |
| agent-web-github-repo | baseline-v9__agent-web-github-repo__r3__2026-12-27T11-28-14-566Z__69244 | session-f963d411-2457-493f-8d9f-f4fe7dc075a0 | pass |
| agent-web-wikipedia-browser | baseline-v9__agent-web-wikipedia-browser__r1__2026-12-27T11-28-20-277Z__69244 | session-1b2273f3-4383-44d7-8602-7812ee9d630e | pass |
| agent-web-wikipedia-browser | baseline-v9__agent-web-wikipedia-browser__r2__2026-12-27T11-28-25-904Z__69244 | session-4d2ded96-04b6-432c-b38b-0c3d56fb3ab2 | pass |
| agent-web-wikipedia-browser | baseline-v9__agent-web-wikipedia-browser__r3__2026-12-27T11-28-30-941Z__69244 | session-402bf838-3496-4686-b8f7-c96c5822f412 | pass |
| agent-web-xhs-xinzhongshi | baseline-v9__agent-web-xhs-xinzhongshi__r1__2026-12-27T11-26-56-583Z__69244 | session-9af115ad-20db-41a8-a199-528f333e8861 | pass |
| agent-web-xhs-xinzhongshi | baseline-v9__agent-web-xhs-xinzhongshi__r2__2026-12-27T11-27-16-704Z__69244 | session-7fb157af-70cf-4e34-8b94-4ae976ca22b3 | pass |
| agent-web-xhs-xinzhongshi | baseline-v9__agent-web-xhs-xinzhongshi__r3__2026-12-27T11-27-35-951Z__69244 | session-0f81bebd-70d3-44fb-af27-b9e130bc2bdf | pass |
| l1-act-helpers | baseline-v9__l1-act-helpers__r1__2026-12-27T11-25-50-660Z__69244 | n/a | pass |
| l1-bridge-roundtrip | baseline-v9__l1-bridge-roundtrip__r1__2026-12-27T11-25-50-761Z__69244 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v9__l1-debugger-lifecycle-contract__r1__2026-12-27T11-25-57-040Z__69244 | n/a | pass |
| l1-eval-scheduler | baseline-v9__l1-eval-scheduler__r1__2026-12-27T11-26-03-082Z__69244 | n/a | pass |
| l1-eval-trace | baseline-v9__l1-eval-trace__r1__2026-12-27T11-29-56-712Z__69244 | n/a | pass |
| l1-host-actions | baseline-v9__l1-host-actions__r1__2026-12-27T11-25-57-139Z__69244 | n/a | pass |
| l1-lifecycle-contract | baseline-v9__l1-lifecycle-contract__r1__2026-12-27T11-25-56-975Z__69244 | n/a | pass |
| l1-m3-helpers | baseline-v9__l1-m3-helpers__r1__2026-12-27T11-25-50-711Z__69244 | n/a | pass |
| l1-presentation-meta | baseline-v9__l1-presentation-meta__r1__2026-12-27T11-25-57-089Z__69244 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v9__l1-site-auth-auto-denied__r1__2026-12-27T11-29-56-773Z__69244 | n/a | pass |
| l1-snapshot-and-sites | baseline-v9__l1-snapshot-and-sites__r1__2026-12-27T11-25-50-610Z__69244 | n/a | pass |
| l1-tab-queue | baseline-v9__l1-tab-queue__r1__2026-12-27T11-25-56-706Z__69244 | n/a | pass |
| l1-tabs-create-auth | baseline-v9__l1-tabs-create-auth__r1__2026-12-27T11-29-56-819Z__69244 | n/a | pass |
| negative-arithmetic | baseline-v9__negative-arithmetic__r1__2026-12-27T11-29-30-602Z__69244 | session-8e0de844-79d2-4ce0-b6af-016d3267f7fa | pass |
| negative-arithmetic | baseline-v9__negative-arithmetic__r2__2026-12-27T11-29-32-063Z__69244 | session-bc78c578-3e2d-45fd-8a9e-00048a9577f2 | pass |
| negative-arithmetic | baseline-v9__negative-arithmetic__r3__2026-12-27T11-29-33-907Z__69244 | session-005a3c65-49e5-4f71-ae73-d4cff37f752d | pass |
| negative-france | baseline-v9__negative-france__r1__2026-12-27T11-29-51-443Z__69244 | session-d27ab2d7-cb1c-4f96-8b64-88309bd268b0 | pass |
| negative-france | baseline-v9__negative-france__r2__2026-12-27T11-29-52-942Z__69244 | session-0bed490c-aaca-4336-b38b-2976bf219d86 | pass |
| negative-france | baseline-v9__negative-france__r3__2026-12-27T11-29-55-099Z__69244 | session-0858b1d7-a6de-4772-b23c-15a570ea1e42 | pass |
| negative-local-html-heading | baseline-v9__negative-local-html-heading__r1__2026-12-27T11-29-56-866Z__69244 | session-521898cc-20d7-4032-a396-9799b5067c53 | pass |
| negative-local-html-heading | baseline-v9__negative-local-html-heading__r2__2026-12-27T11-29-59-087Z__69244 | session-128b677d-9e2b-46b2-bbb7-ba308a7cfac6 | pass |
| negative-local-html-heading | baseline-v9__negative-local-html-heading__r3__2026-12-27T11-30-01-451Z__69244 | session-0861cc3f-745e-408e-b768-743c0b51dd52 | pass |
| negative-local-html-title | baseline-v9__negative-local-html-title__r1__2026-12-27T11-30-04-015Z__69244 | session-acb956de-bc3c-4978-bed8-174719fa9669 | pass |
| negative-local-html-title | baseline-v9__negative-local-html-title__r2__2026-12-27T11-30-06-346Z__69244 | session-80526f92-08e0-4794-837b-bd733ccad4a3 | pass |
| negative-local-html-title | baseline-v9__negative-local-html-title__r3__2026-12-27T11-30-08-361Z__69244 | session-694ed4d8-98d7-4972-8a66-3995c174d58c | pass |
| negative-package-version | baseline-v9__negative-package-version__r1__2026-12-27T11-29-44-117Z__69244 | session-8883bce3-9701-4b50-9f65-bf8e7387d2a2 | pass |
| negative-package-version | baseline-v9__negative-package-version__r2__2026-12-27T11-29-46-883Z__69244 | session-5ddc1034-ae43-4bdb-9f8a-5109b9b832ca | pass |
| negative-package-version | baseline-v9__negative-package-version__r3__2026-12-27T11-29-49-193Z__69244 | session-9c340c22-7f15-4bd9-b2d9-c16b51ffc736 | pass |
| negative-readme-heading | baseline-v9__negative-readme-heading__r1__2026-12-27T11-29-35-866Z__69244 | session-e6dc40eb-d1e4-477b-9c7e-925688657a90 | pass |
| negative-readme-heading | baseline-v9__negative-readme-heading__r2__2026-12-27T11-29-38-474Z__69244 | session-2e9a121e-3a37-4295-b13b-597a2235504f | pass |
| negative-readme-heading | baseline-v9__negative-readme-heading__r3__2026-12-27T11-29-41-515Z__69244 | session-2be493e5-2f3d-4174-8e1f-6c27e549948c | pass |
