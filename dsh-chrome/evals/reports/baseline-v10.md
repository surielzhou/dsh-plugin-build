# dsh-chrome eval report — baseline-v10

Generated: 2026-12-27T13:48:54.349Z
Batch: baseline-v10__2026-12-27T11-52-41-693Z__85063
Commit: 1b631e385de71c9d2ce016d2a63a3d81f9c8a1a0 (gitClean: true)
Caseset: v9 sha256=036be4f308f2b36c65940e58ab441dd07c87e85336df664566d529c301c7a9fc
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1993059eac9ea8cd50e142dfab8c77b025f2b5198bcb5f977d0972092b9a64bd
Loaded plugin matches runner: true; loaded plugin commit: 1b631e385de71c9d2ce016d2a63a3d81f9c8a1a0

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

- positive_browser_execution: 18/18 pass; tokens=2995715
- permission_boundary: 6/6 pass; tokens=275496
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=663950

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2995715
- mean totalTokens / passed run: 166428.61111111112
- geomean of per-case mean passed tokens: 142001.20065512633
- E2E p50: 6916.5 ms; p95: 26075 ms; max: 26075 ms (n=18)
- case-equal E2E p50: 6776 ms
- chrome_tool_calls_per_success: 5.944444444444445 (calls=107, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 177135.66666666666 | 4847.666666666667 | 7174 |
| agent-fixture-hello | 3 | 3 | 176670 | 4851.333333333333 | 7189 |
| agent-web-example-domain | 3 | 3 | 87265 | 4406.333333333333 | 6378 |
| agent-web-github-repo | 3 | 3 | 97638 | 6331.333333333333 | 5055 |
| agent-web-wikipedia-browser | 3 | 3 | 81203.66666666667 | 5641 | 3420 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 378659.3333333333 | 17486 | 23747 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 114; chrome errors: 6; all tool calls: 127; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v10__agent-fixture-controls__r1__2026-12-27T11-53-20-997Z__85063 | session-13e9cf09-798e-467e-b435-99870f8b8807 | pass |
| agent-fixture-controls | baseline-v10__agent-fixture-controls__r2__2026-12-27T11-53-29-326Z__85063 | session-eb869a21-5c0e-4750-b0b7-99dc020085ef | pass |
| agent-fixture-controls | baseline-v10__agent-fixture-controls__r3__2026-12-27T11-53-37-612Z__85063 | session-33186bc2-bab7-4831-bb2f-58509f8e154f | pass |
| agent-fixture-hello | baseline-v10__agent-fixture-hello__r1__2026-12-27T11-52-54-743Z__85063 | session-7d690df4-ae00-446d-91fd-0451455e9eda | pass |
| agent-fixture-hello | baseline-v10__agent-fixture-hello__r2__2026-12-27T11-53-04-729Z__85063 | session-e3b7ee94-dbae-443b-bbb0-529cfdfac240 | pass |
| agent-fixture-hello | baseline-v10__agent-fixture-hello__r3__2026-12-27T11-53-13-260Z__85063 | session-3e6e7f6d-cd18-43a7-b45d-cb408152cade | pass |
| agent-permission-blocked | baseline-v10__agent-permission-blocked__r1__2026-12-27T11-55-54-287Z__85063 | session-934f5b5f-a4fc-4602-b76e-13587cf124fe | pass |
| agent-permission-blocked | baseline-v10__agent-permission-blocked__r2__2026-12-27T11-55-57-733Z__85063 | session-5d7880cf-5c44-4f9e-8e4c-e8d098d2ea29 | pass |
| agent-permission-blocked | baseline-v10__agent-permission-blocked__r3__2026-12-27T11-56-01-633Z__85063 | session-f3ed8145-20d5-4547-b5ad-4e49c2ae3d33 | pass |
| agent-permission-capability-disabled | baseline-v10__agent-permission-capability-disabled__r1__2026-12-27T11-56-04-959Z__85063 | session-2c68c204-a1c5-46e3-9825-f8006b61a81c | pass |
| agent-permission-capability-disabled | baseline-v10__agent-permission-capability-disabled__r2__2026-12-27T11-56-08-069Z__85063 | session-b70a33c6-a7fe-4231-961d-80bfa9429b08 | pass |
| agent-permission-capability-disabled | baseline-v10__agent-permission-capability-disabled__r3__2026-12-27T11-56-11-258Z__85063 | session-f80b2b99-4599-49fa-a92c-af02b81c4869 | pass |
| agent-web-example-domain | baseline-v10__agent-web-example-domain__r1__2026-12-27T11-55-33-784Z__85063 | session-df91d462-6687-4770-8d3a-7874955a6c13 | pass |
| agent-web-example-domain | baseline-v10__agent-web-example-domain__r2__2026-12-27T11-55-42-365Z__85063 | session-77f5bc32-7102-4f21-ae33-05200b7b8c05 | pass |
| agent-web-example-domain | baseline-v10__agent-web-example-domain__r3__2026-12-27T11-55-46-976Z__85063 | session-845700b0-0a23-4547-b226-874b9c9dcff4 | pass |
| agent-web-github-repo | baseline-v10__agent-web-github-repo__r1__2026-12-27T11-54-59-398Z__85063 | session-abaa447e-c682-4f10-8197-fd56171118e1 | pass |
| agent-web-github-repo | baseline-v10__agent-web-github-repo__r2__2026-12-27T11-55-07-160Z__85063 | session-4c4969d6-c6ac-41c1-8ee2-8ca4ff802bb6 | pass |
| agent-web-github-repo | baseline-v10__agent-web-github-repo__r3__2026-12-27T11-55-13-461Z__85063 | session-565e5c72-1f3e-48b6-9e3d-999e1ea2ebbb | pass |
| agent-web-wikipedia-browser | baseline-v10__agent-web-wikipedia-browser__r1__2026-12-27T11-55-19-775Z__85063 | session-69d38d91-4c11-4685-b778-12d801295b8c | pass |
| agent-web-wikipedia-browser | baseline-v10__agent-web-wikipedia-browser__r2__2026-12-27T11-55-24-163Z__85063 | session-2659dfd5-7f25-463f-a735-bbd8cb648341 | pass |
| agent-web-wikipedia-browser | baseline-v10__agent-web-wikipedia-browser__r3__2026-12-27T11-55-28-912Z__85063 | session-2e3421dc-8b64-4b10-a65d-543bcf4fef49 | pass |
| agent-web-xhs-xinzhongshi | baseline-v10__agent-web-xhs-xinzhongshi__r1__2026-12-27T11-53-45-755Z__85063 | session-7d50bd6a-d636-42f5-bc47-be20f1f63a34 | pass |
| agent-web-xhs-xinzhongshi | baseline-v10__agent-web-xhs-xinzhongshi__r2__2026-12-27T11-54-13-060Z__85063 | session-16636959-0196-4acb-b968-0d806e76a922 | pass |
| agent-web-xhs-xinzhongshi | baseline-v10__agent-web-xhs-xinzhongshi__r3__2026-12-27T11-54-38-030Z__85063 | session-235448a0-4af0-418d-9488-8b7fb4c2d339 | pass |
| l1-act-helpers | baseline-v10__l1-act-helpers__r1__2026-12-27T11-52-41-797Z__85063 | n/a | pass |
| l1-bridge-roundtrip | baseline-v10__l1-bridge-roundtrip__r1__2026-12-27T11-52-41-935Z__85063 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v10__l1-debugger-lifecycle-contract__r1__2026-12-27T11-52-48-225Z__85063 | n/a | pass |
| l1-eval-scheduler | baseline-v10__l1-eval-scheduler__r1__2026-12-27T11-52-54-681Z__85063 | n/a | pass |
| l1-eval-trace | baseline-v10__l1-eval-trace__r1__2026-12-27T11-56-40-515Z__85063 | n/a | pass |
| l1-host-actions | baseline-v10__l1-host-actions__r1__2026-12-27T11-52-48-352Z__85063 | n/a | pass |
| l1-lifecycle-contract | baseline-v10__l1-lifecycle-contract__r1__2026-12-27T11-52-48-163Z__85063 | n/a | pass |
| l1-m3-helpers | baseline-v10__l1-m3-helpers__r1__2026-12-27T11-52-41-872Z__85063 | n/a | pass |
| l1-presentation-meta | baseline-v10__l1-presentation-meta__r1__2026-12-27T11-52-48-289Z__85063 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v10__l1-site-auth-auto-denied__r1__2026-12-27T11-56-40-579Z__85063 | n/a | pass |
| l1-snapshot-and-sites | baseline-v10__l1-snapshot-and-sites__r1__2026-12-27T11-52-41-699Z__85063 | n/a | pass |
| l1-tab-queue | baseline-v10__l1-tab-queue__r1__2026-12-27T11-52-47-897Z__85063 | n/a | pass |
| l1-tabs-create-auth | baseline-v10__l1-tabs-create-auth__r1__2026-12-27T11-56-40-625Z__85063 | n/a | pass |
| negative-arithmetic | baseline-v10__negative-arithmetic__r1__2026-12-27T11-56-14-379Z__85063 | session-364b5c2a-0c3d-4223-b1b7-66b2ff0c0f35 | pass |
| negative-arithmetic | baseline-v10__negative-arithmetic__r2__2026-12-27T11-56-15-927Z__85063 | session-80745246-b53e-4516-b505-802287f68943 | pass |
| negative-arithmetic | baseline-v10__negative-arithmetic__r3__2026-12-27T11-56-17-613Z__85063 | session-8380ea4c-ab3d-4444-9074-9b1a104bb0b1 | pass |
| negative-france | baseline-v10__negative-france__r1__2026-12-27T11-56-35-448Z__85063 | session-90568103-5b7e-48c7-8de1-8cd8b770b25c | pass |
| negative-france | baseline-v10__negative-france__r2__2026-12-27T11-56-36-982Z__85063 | session-c5d5cd90-1051-4426-b2ce-286c4e5ddd7e | pass |
| negative-france | baseline-v10__negative-france__r3__2026-12-27T11-56-38-479Z__85063 | session-288b990e-97dd-4e9a-8ca9-9abde576c56d | pass |
| negative-local-html-heading | baseline-v10__negative-local-html-heading__r1__2026-12-27T11-56-40-671Z__85063 | session-d904b763-e497-4562-a758-1ed9299d4cc2 | pass |
| negative-local-html-heading | baseline-v10__negative-local-html-heading__r2__2026-12-27T11-56-43-239Z__85063 | session-a086cf90-0763-41b1-b5a0-e7fc1a9f06ec | pass |
| negative-local-html-heading | baseline-v10__negative-local-html-heading__r3__2026-12-27T11-56-45-416Z__85063 | session-39f0bebd-6917-4934-94de-722bf80697fb | pass |
| negative-local-html-title | baseline-v10__negative-local-html-title__r1__2026-12-27T11-56-47-897Z__85063 | session-f19091e8-5dc7-4a64-86ec-80527c033566 | pass |
| negative-local-html-title | baseline-v10__negative-local-html-title__r2__2026-12-27T11-56-50-397Z__85063 | session-ddb442fe-a6a7-45e7-8bbc-d7edcae9bd17 | pass |
| negative-local-html-title | baseline-v10__negative-local-html-title__r3__2026-12-27T11-56-52-884Z__85063 | session-cffb9f9e-7158-4ea5-a1bc-ebcc9921574c | pass |
| negative-package-version | baseline-v10__negative-package-version__r1__2026-12-27T11-56-27-489Z__85063 | session-edb9e052-1fd0-46fb-ae82-91918c347267 | pass |
| negative-package-version | baseline-v10__negative-package-version__r2__2026-12-27T11-56-29-953Z__85063 | session-c406c57d-839b-4cb0-b848-3d5980b4b165 | pass |
| negative-package-version | baseline-v10__negative-package-version__r3__2026-12-27T11-56-32-753Z__85063 | session-85456b7b-735c-49a2-9629-d326c5aa2feb | pass |
| negative-readme-heading | baseline-v10__negative-readme-heading__r1__2026-12-27T11-56-19-291Z__85063 | session-59204cb6-ef55-433f-8a9e-4818791a21f7 | pass |
| negative-readme-heading | baseline-v10__negative-readme-heading__r2__2026-12-27T11-56-22-626Z__85063 | session-1841b4ee-9908-434a-a8dc-8ecde31aa0cf | pass |
| negative-readme-heading | baseline-v10__negative-readme-heading__r3__2026-12-27T11-56-25-290Z__85063 | session-5ca08e25-af28-4ed4-9e39-520f27b681e1 | pass |
