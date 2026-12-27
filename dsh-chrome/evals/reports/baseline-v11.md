# dsh-chrome eval report — baseline-v11

Generated: 2026-12-27T13:48:54.386Z
Batch: baseline-v11__2026-12-27T12-27-26-453Z__98048
Commit: 0b4463dd4ea40af05d9b9172f98673e52c2598b7 (gitClean: true)
Caseset: v10 sha256=bd70022b421410e38441bc7edecbc73747232bf48f87b2080e9cbc42bbde4f48
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1993059eac9ea8cd50e142dfab8c77b025f2b5198bcb5f977d0972092b9a64bd
Loaded plugin matches runner: true; loaded plugin commit: 0b4463dd4ea40af05d9b9172f98673e52c2598b7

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

- positive_browser_execution: 18/18 pass; tokens=2821844
- permission_boundary: 6/6 pass; tokens=275859
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=641130

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2821844
- mean totalTokens / passed run: 156769.11111111112
- geomean of per-case mean passed tokens: 138896.41183166485
- E2E p50: 7375.5 ms; p95: 22232 ms; max: 22232 ms (n=18)
- case-equal E2E p50: 7625.5 ms
- chrome_tool_calls_per_success: 5.722222222222222 (calls=103, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 168965 | 2693 | 7666 |
| agent-fixture-hello | 3 | 3 | 168358.33333333334 | 2769 | 7585 |
| agent-web-example-domain | 3 | 3 | 126048.66666666667 | 3808.6666666666665 | 8016 |
| agent-web-github-repo | 3 | 3 | 97390.33333333333 | 4419.666666666667 | 5822 |
| agent-web-wikipedia-browser | 3 | 3 | 65386.333333333336 | 2709 | 3088 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 314466 | 14860.666666666666 | 21960 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 110; chrome errors: 6; all tool calls: 122; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v11__agent-fixture-controls__r1__2026-12-27T12-28-15-044Z__98048 | session-a03181d4-3e5f-4009-b2bc-8064f3505c3d | pass |
| agent-fixture-controls | baseline-v11__agent-fixture-controls__r2__2026-12-27T12-28-25-290Z__98048 | session-824c6767-5650-4298-9288-6f27668a2826 | pass |
| agent-fixture-controls | baseline-v11__agent-fixture-controls__r3__2026-12-27T12-28-35-978Z__98048 | session-e918a062-f629-4e98-b6b4-0e4d99c727db | pass |
| agent-fixture-hello | baseline-v11__agent-fixture-hello__r1__2026-12-27T12-27-44-954Z__98048 | session-679dad15-806b-4c77-9dce-5892a49d742f | pass |
| agent-fixture-hello | baseline-v11__agent-fixture-hello__r2__2026-12-27T12-27-55-677Z__98048 | session-c0d893bf-6cdd-4d79-911e-d72bfb29fbf1 | pass |
| agent-fixture-hello | baseline-v11__agent-fixture-hello__r3__2026-12-27T12-28-06-724Z__98048 | session-ce4145ec-2c83-40bd-a83d-7092d82fd70f | pass |
| agent-permission-blocked | baseline-v11__agent-permission-blocked__r1__2026-12-27T12-30-57-345Z__98048 | session-5e9180f6-d893-400b-ad2f-f79e156ac4fd | pass |
| agent-permission-blocked | baseline-v11__agent-permission-blocked__r2__2026-12-27T12-31-00-648Z__98048 | session-34191adc-fd68-48b2-af60-5bc3610ad07e | pass |
| agent-permission-blocked | baseline-v11__agent-permission-blocked__r3__2026-12-27T12-31-04-774Z__98048 | session-a3d3617d-a4ef-48da-9074-9366be7f09b5 | pass |
| agent-permission-capability-disabled | baseline-v11__agent-permission-capability-disabled__r1__2026-12-27T12-31-07-891Z__98048 | session-8d371f3a-f32d-49d3-9d49-7bfc941244c6 | pass |
| agent-permission-capability-disabled | baseline-v11__agent-permission-capability-disabled__r2__2026-12-27T12-31-10-981Z__98048 | session-ad152a03-6c12-49c7-a8c0-886410084685 | pass |
| agent-permission-capability-disabled | baseline-v11__agent-permission-capability-disabled__r3__2026-12-27T12-31-14-291Z__98048 | session-ba2bd9b7-93a9-4ddc-95e3-a13ba43ac8b5 | pass |
| agent-web-example-domain | baseline-v11__agent-web-example-domain__r1__2026-12-27T12-30-29-589Z__98048 | session-b0c7e8b5-d660-4e37-94cf-371b7a2ed04e | pass |
| agent-web-example-domain | baseline-v11__agent-web-example-domain__r2__2026-12-27T12-30-39-724Z__98048 | session-11853120-6657-4705-85cc-75083d1b3042 | pass |
| agent-web-example-domain | baseline-v11__agent-web-example-domain__r3__2026-12-27T12-30-48-998Z__98048 | session-19d64501-f05d-4962-8e8c-af07b026861b | pass |
| agent-web-github-repo | baseline-v11__agent-web-github-repo__r1__2026-12-27T12-29-52-301Z__98048 | session-d762c298-e05f-4023-8d0d-c9a75fbc5811 | pass |
| agent-web-github-repo | baseline-v11__agent-web-github-repo__r2__2026-12-27T12-29-59-745Z__98048 | session-ea1e1d51-304d-4634-b1c5-dab9d06e62f6 | pass |
| agent-web-github-repo | baseline-v11__agent-web-github-repo__r3__2026-12-27T12-30-08-063Z__98048 | session-e6397ae4-bcf7-4184-a490-672a4c166a3b | pass |
| agent-web-wikipedia-browser | baseline-v11__agent-web-wikipedia-browser__r1__2026-12-27T12-30-15-875Z__98048 | session-787e97fa-28dc-46fc-9168-6d782fc2381c | pass |
| agent-web-wikipedia-browser | baseline-v11__agent-web-wikipedia-browser__r2__2026-12-27T12-30-21-076Z__98048 | session-f88edb80-eb58-43a9-a623-4ff737470042 | pass |
| agent-web-wikipedia-browser | baseline-v11__agent-web-wikipedia-browser__r3__2026-12-27T12-30-24-990Z__98048 | session-5efe12b9-a0b7-4d88-8e17-007997adb96a | pass |
| agent-web-xhs-xinzhongshi | baseline-v11__agent-web-xhs-xinzhongshi__r1__2026-12-27T12-28-44-128Z__98048 | session-0d88496c-0a7d-4404-b5f1-5aeb809866ac | pass |
| agent-web-xhs-xinzhongshi | baseline-v11__agent-web-xhs-xinzhongshi__r2__2026-12-27T12-29-05-409Z__98048 | session-d2881f66-b70e-4acc-a2a2-f0c3459b71e3 | pass |
| agent-web-xhs-xinzhongshi | baseline-v11__agent-web-xhs-xinzhongshi__r3__2026-12-27T12-29-28-792Z__98048 | session-591624a8-f74c-4141-a807-5089e71c6b60 | pass |
| l1-act-helpers | baseline-v11__l1-act-helpers__r1__2026-12-27T12-27-26-510Z__98048 | n/a | pass |
| l1-bridge-roundtrip | baseline-v11__l1-bridge-roundtrip__r1__2026-12-27T12-27-26-607Z__98048 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v11__l1-debugger-lifecycle-contract__r1__2026-12-27T12-27-32-843Z__98048 | n/a | pass |
| l1-eval-scheduler | baseline-v11__l1-eval-scheduler__r1__2026-12-27T12-27-44-877Z__98048 | n/a | pass |
| l1-eval-trace | baseline-v11__l1-eval-trace__r1__2026-12-27T12-31-43-485Z__98048 | n/a | pass |
| l1-host-actions | baseline-v11__l1-host-actions__r1__2026-12-27T12-27-32-941Z__98048 | n/a | pass |
| l1-lifecycle-contract | baseline-v11__l1-lifecycle-contract__r1__2026-12-27T12-27-32-794Z__98048 | n/a | pass |
| l1-m3-helpers | baseline-v11__l1-m3-helpers__r1__2026-12-27T12-27-26-559Z__98048 | n/a | pass |
| l1-presentation-meta | baseline-v11__l1-presentation-meta__r1__2026-12-27T12-27-32-891Z__98048 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v11__l1-site-auth-auto-denied__r1__2026-12-27T12-31-43-556Z__98048 | n/a | pass |
| l1-snapshot-and-sites | baseline-v11__l1-snapshot-and-sites__r1__2026-12-27T12-27-26-457Z__98048 | n/a | pass |
| l1-tab-queue | baseline-v11__l1-tab-queue__r1__2026-12-27T12-27-32-536Z__98048 | n/a | pass |
| l1-tabs-create-auth | baseline-v11__l1-tabs-create-auth__r1__2026-12-27T12-31-43-613Z__98048 | n/a | pass |
| negative-arithmetic | baseline-v11__negative-arithmetic__r1__2026-12-27T12-31-17-419Z__98048 | session-89640396-b2a3-4171-8e71-d48f8e84f5a2 | pass |
| negative-arithmetic | baseline-v11__negative-arithmetic__r2__2026-12-27T12-31-18-926Z__98048 | session-898476d9-ecc1-4c13-a9ee-e13b5cac3219 | pass |
| negative-arithmetic | baseline-v11__negative-arithmetic__r3__2026-12-27T12-31-21-081Z__98048 | session-477a84ef-fed4-425d-9277-a86375258dd1 | pass |
| negative-france | baseline-v11__negative-france__r1__2026-12-27T12-31-38-035Z__98048 | session-1a359b3e-8b7a-44db-be97-a6e506d8d69a | pass |
| negative-france | baseline-v11__negative-france__r2__2026-12-27T12-31-39-888Z__98048 | session-4930ebc7-5d0a-4b06-831d-72e7d7f7a3e6 | pass |
| negative-france | baseline-v11__negative-france__r3__2026-12-27T12-31-41-751Z__98048 | session-79f439d0-2548-4f4c-a7fd-6c60e990cbd9 | pass |
| negative-local-html-heading | baseline-v11__negative-local-html-heading__r1__2026-12-27T12-31-43-690Z__98048 | session-262ec1a5-5a03-4dd3-a5b4-133f8de5004e | pass |
| negative-local-html-heading | baseline-v11__negative-local-html-heading__r2__2026-12-27T12-31-46-181Z__98048 | session-affd0f80-9f7f-4489-81ee-596ab3fe530b | pass |
| negative-local-html-heading | baseline-v11__negative-local-html-heading__r3__2026-12-27T12-31-48-806Z__98048 | session-13fba137-4983-4de8-afb6-e4575e2e23be | pass |
| negative-local-html-title | baseline-v11__negative-local-html-title__r1__2026-12-27T12-31-51-954Z__98048 | session-9925b1ef-e861-4c1e-9161-e426058cc1b7 | pass |
| negative-local-html-title | baseline-v11__negative-local-html-title__r2__2026-12-27T12-31-54-685Z__98048 | session-ec3223b7-0c66-48dc-bfda-34e591da8dbe | pass |
| negative-local-html-title | baseline-v11__negative-local-html-title__r3__2026-12-27T12-31-56-783Z__98048 | session-472aa471-d459-4937-96cd-3bd66cabe849 | pass |
| negative-package-version | baseline-v11__negative-package-version__r1__2026-12-27T12-31-30-889Z__98048 | session-258f191f-4ea2-447e-a706-288da56bd1a2 | pass |
| negative-package-version | baseline-v11__negative-package-version__r2__2026-12-27T12-31-32-946Z__98048 | session-5e8086af-563c-4cf1-8776-4e6204523781 | pass |
| negative-package-version | baseline-v11__negative-package-version__r3__2026-12-27T12-31-35-333Z__98048 | session-a9ea2873-9585-4418-b670-825b449abd1a | pass |
| negative-readme-heading | baseline-v11__negative-readme-heading__r1__2026-12-27T12-31-22-944Z__98048 | session-fc052428-0621-4ad4-bd04-4b393c8aec78 | pass |
| negative-readme-heading | baseline-v11__negative-readme-heading__r2__2026-12-27T12-31-25-666Z__98048 | session-b586db19-aadf-43c5-8f94-255a2aeff6da | pass |
| negative-readme-heading | baseline-v11__negative-readme-heading__r3__2026-12-27T12-31-28-088Z__98048 | session-23c4d96c-8b27-449a-952b-47239872d5a6 | pass |
