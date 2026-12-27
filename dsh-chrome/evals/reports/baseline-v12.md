# dsh-chrome eval report — baseline-v12

Generated: 2026-12-27T13:48:54.424Z
Batch: baseline-v12__2026-12-27T13-14-41-549Z__16639
Commit: 8da2b2fcface119452b0c7308a9bbbc0a72530b9 (gitClean: true)
Caseset: v11 sha256=fa5a3d28d2f207364c2d3baa072928aa1039253a62d7b2c6f8e6bbca2a240bb0
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 795fe68bc62c0b88e27eec5ce2600e1475cbf98f9e146b5be02f33b5c20059e6
Loaded plugin matches runner: true; loaded plugin commit: 8da2b2fcface119452b0c7308a9bbbc0a72530b9

## 归档说明

2026-12-27 从 dsh 实测批次的运行摘要补录。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。每个会话有 32 个工具。

baseline-v9 至 v11 的 toolSettings 为 1993059e…（83 个工具），baseline-v12 为 795fe68b…（32 个工具）。后者少了 48 个 AgentMemory 工具和 3 个通用 MCP 资源工具。用例集和工具集均不同，不能配对比较 token 或成本，也不能将差异归因于插件优化。

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2104901
- permission_boundary: 6/6 pass; tokens=217811
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=436755

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2104901
- mean totalTokens / passed run: 116938.94444444444
- geomean of per-case mean passed tokens: 103784.78121238279
- E2E p50: 7524 ms; p95: 33192 ms; max: 33192 ms (n=18)
- case-equal E2E p50: 7552 ms
- chrome_tool_calls_per_success: 6 (calls=108, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 111312 | 4858.666666666667 | 8024 |
| agent-fixture-hello | 3 | 3 | 121880 | 4973.333333333333 | 7667 |
| agent-web-example-domain | 3 | 3 | 86775.33333333333 | 5964.666666666667 | 7437 |
| agent-web-github-repo | 3 | 3 | 75420 | 8433.333333333334 | 5998 |
| agent-web-wikipedia-browser | 3 | 3 | 56315 | 6139 | 4592 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 249931.33333333334 | 16032.666666666666 | 21041 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 117; chrome errors: 6; all tool calls: 129; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v12__agent-fixture-controls__r1__2026-12-27T13-15-34-064Z__16639 | session-14d39b95-52ca-48eb-b683-52b2fbb1fdb5 | pass |
| agent-fixture-controls | baseline-v12__agent-fixture-controls__r2__2026-12-27T13-15-41-475Z__16639 | session-aaca35be-aea0-42f0-a1c1-b6e1f6435ed3 | pass |
| agent-fixture-controls | baseline-v12__agent-fixture-controls__r3__2026-12-27T13-15-50-336Z__16639 | session-6b4f9269-304b-4a42-9fba-22fa028979a6 | pass |
| agent-fixture-hello | baseline-v12__agent-fixture-hello__r1__2026-12-27T13-15-04-980Z__16639 | session-cf003549-6596-4457-b169-c76827a95aab | pass |
| agent-fixture-hello | baseline-v12__agent-fixture-hello__r2__2026-12-27T13-15-16-720Z__16639 | session-be8e7d86-b8b8-49fb-8dbf-5581b69053b0 | pass |
| agent-fixture-hello | baseline-v12__agent-fixture-hello__r3__2026-12-27T13-15-25-609Z__16639 | session-a41e186a-d71b-4710-b76f-a14d8e50fd5b | pass |
| agent-permission-blocked | baseline-v12__agent-permission-blocked__r1__2026-12-27T13-18-17-935Z__16639 | session-111332e0-feed-4faf-a706-c922782337ec | pass |
| agent-permission-blocked | baseline-v12__agent-permission-blocked__r2__2026-12-27T13-18-22-154Z__16639 | session-9dd56cf2-7e01-49fe-b660-cb7d7d5657e9 | pass |
| agent-permission-blocked | baseline-v12__agent-permission-blocked__r3__2026-12-27T13-18-26-363Z__16639 | session-b493e575-267e-40b9-8b33-4700d1ce3893 | pass |
| agent-permission-capability-disabled | baseline-v12__agent-permission-capability-disabled__r1__2026-12-27T13-18-30-183Z__16639 | session-344de736-afe2-48dd-9b2c-1eadb079e053 | pass |
| agent-permission-capability-disabled | baseline-v12__agent-permission-capability-disabled__r2__2026-12-27T13-18-33-710Z__16639 | session-48f66c2a-72f7-432a-b20d-31384d051912 | pass |
| agent-permission-capability-disabled | baseline-v12__agent-permission-capability-disabled__r3__2026-12-27T13-18-36-861Z__16639 | session-4af314b7-f452-4686-b8ed-5ba872a41f14 | pass |
| agent-web-example-domain | baseline-v12__agent-web-example-domain__r1__2026-12-27T13-17-51-511Z__16639 | session-5ff07110-407c-4aa8-9a2b-686df2468ac8 | pass |
| agent-web-example-domain | baseline-v12__agent-web-example-domain__r2__2026-12-27T13-17-59-891Z__16639 | session-676f9621-748b-4dac-91d9-7d07f5ba8b35 | pass |
| agent-web-example-domain | baseline-v12__agent-web-example-domain__r3__2026-12-27T13-18-08-405Z__16639 | session-99f566c9-3688-4ecf-ae68-698b0829a26a | pass |
| agent-web-github-repo | baseline-v12__agent-web-github-repo__r1__2026-12-27T13-17-15-241Z__16639 | session-71cbe263-8494-49ad-92c7-37aae4429a49 | pass |
| agent-web-github-repo | baseline-v12__agent-web-github-repo__r2__2026-12-27T13-17-21-937Z__16639 | session-2424eade-12c6-4d59-ad66-47a1d7543efb | pass |
| agent-web-github-repo | baseline-v12__agent-web-github-repo__r3__2026-12-27T13-17-28-721Z__16639 | session-0adc25e7-c208-4a13-8dfd-6f9263efd698 | pass |
| agent-web-wikipedia-browser | baseline-v12__agent-web-wikipedia-browser__r1__2026-12-27T13-17-36-635Z__16639 | session-9c2248b1-bdce-46b5-87c0-cb289b07de15 | pass |
| agent-web-wikipedia-browser | baseline-v12__agent-web-wikipedia-browser__r2__2026-12-27T13-17-40-715Z__16639 | session-b3a01aa7-cb8c-4dcf-a21f-732016ad06d8 | pass |
| agent-web-wikipedia-browser | baseline-v12__agent-web-wikipedia-browser__r3__2026-12-27T13-17-46-201Z__16639 | session-4c6d72f4-9a88-400d-aa48-fd0214d007fa | pass |
| agent-web-xhs-xinzhongshi | baseline-v12__agent-web-xhs-xinzhongshi__r1__2026-12-27T13-15-59-197Z__16639 | session-9340bb42-b4f8-46e9-8538-f7dabf6222c7 | pass |
| agent-web-xhs-xinzhongshi | baseline-v12__agent-web-xhs-xinzhongshi__r2__2026-12-27T13-16-21-163Z__16639 | session-f6339a05-0dde-4a21-8514-07dc5775384f | pass |
| agent-web-xhs-xinzhongshi | baseline-v12__agent-web-xhs-xinzhongshi__r3__2026-12-27T13-16-41-244Z__16639 | session-959f8803-eccf-40bb-be21-26a87f371f80 | pass |
| l1-act-helpers | baseline-v12__l1-act-helpers__r1__2026-12-27T13-14-41-631Z__16639 | n/a | pass |
| l1-bridge-roundtrip | baseline-v12__l1-bridge-roundtrip__r1__2026-12-27T13-14-41-744Z__16639 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v12__l1-debugger-lifecycle-contract__r1__2026-12-27T13-14-48-025Z__16639 | n/a | pass |
| l1-eval-scheduler | baseline-v12__l1-eval-scheduler__r1__2026-12-27T13-15-04-893Z__16639 | n/a | pass |
| l1-eval-trace | baseline-v12__l1-eval-trace__r1__2026-12-27T13-19-00-869Z__16639 | n/a | pass |
| l1-host-actions | baseline-v12__l1-host-actions__r1__2026-12-27T13-14-48-127Z__16639 | n/a | pass |
| l1-lifecycle-contract | baseline-v12__l1-lifecycle-contract__r1__2026-12-27T13-14-47-948Z__16639 | n/a | pass |
| l1-m3-helpers | baseline-v12__l1-m3-helpers__r1__2026-12-27T13-14-41-690Z__16639 | n/a | pass |
| l1-presentation-meta | baseline-v12__l1-presentation-meta__r1__2026-12-27T13-14-48-075Z__16639 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v12__l1-site-auth-auto-denied__r1__2026-12-27T13-19-00-936Z__16639 | n/a | pass |
| l1-snapshot-and-sites | baseline-v12__l1-snapshot-and-sites__r1__2026-12-27T13-14-41-554Z__16639 | n/a | pass |
| l1-tab-queue | baseline-v12__l1-tab-queue__r1__2026-12-27T13-14-47-686Z__16639 | n/a | pass |
| l1-tabs-create-auth | baseline-v12__l1-tabs-create-auth__r1__2026-12-27T13-19-00-983Z__16639 | n/a | pass |
| negative-arithmetic | baseline-v12__negative-arithmetic__r1__2026-12-27T13-18-39-936Z__16639 | session-52f90be3-1524-432f-9f5c-1fb39f92c06b | pass |
| negative-arithmetic | baseline-v12__negative-arithmetic__r2__2026-12-27T13-18-41-311Z__16639 | session-c54df21c-fd2d-491e-bb82-04d9050cbd8b | pass |
| negative-arithmetic | baseline-v12__negative-arithmetic__r3__2026-12-27T13-18-42-757Z__16639 | session-17d32da2-1c04-4ed9-be84-48df7857dd8f | pass |
| negative-france | baseline-v12__negative-france__r1__2026-12-27T13-18-56-796Z__16639 | session-6cad80a4-ccf3-4ac7-a6c9-4bd26a16a386 | pass |
| negative-france | baseline-v12__negative-france__r2__2026-12-27T13-18-58-067Z__16639 | session-3f90d647-bc03-4108-9e9d-14747c11ede5 | pass |
| negative-france | baseline-v12__negative-france__r3__2026-12-27T13-18-59-555Z__16639 | session-75d87ca9-9177-496a-ae32-50c73f8b806a | pass |
| negative-local-html-heading | baseline-v12__negative-local-html-heading__r1__2026-12-27T13-19-01-031Z__16639 | session-7a2f89d8-7dd6-4dce-87be-b93317759119 | pass |
| negative-local-html-heading | baseline-v12__negative-local-html-heading__r2__2026-12-27T13-19-02-986Z__16639 | session-d7ff516a-aafb-4a9d-be67-d01ff6e506d2 | pass |
| negative-local-html-heading | baseline-v12__negative-local-html-heading__r3__2026-12-27T13-19-05-153Z__16639 | session-650a84cc-bb42-4d77-a152-b1dee025b51d | pass |
| negative-local-html-title | baseline-v12__negative-local-html-title__r1__2026-12-27T13-19-07-507Z__16639 | session-aba0cb5d-7502-4ca2-b45b-37ad95039c66 | pass |
| negative-local-html-title | baseline-v12__negative-local-html-title__r2__2026-12-27T13-19-10-117Z__16639 | session-c5ca83b7-4b67-42c4-bb07-4573a16e4b05 | pass |
| negative-local-html-title | baseline-v12__negative-local-html-title__r3__2026-12-27T13-19-12-062Z__16639 | session-453705ef-2622-4726-9c3d-660181c1ba1a | pass |
| negative-package-version | baseline-v12__negative-package-version__r1__2026-12-27T13-18-50-131Z__16639 | session-4ecdf506-6096-4ee1-8c6c-b038110e4a45 | pass |
| negative-package-version | baseline-v12__negative-package-version__r2__2026-12-27T13-18-52-416Z__16639 | session-c8ae12cc-42c8-462b-8d97-804a2de39db2 | pass |
| negative-package-version | baseline-v12__negative-package-version__r3__2026-12-27T13-18-54-499Z__16639 | session-1d14b16b-f0f9-404d-bac4-8701e4dac005 | pass |
| negative-readme-heading | baseline-v12__negative-readme-heading__r1__2026-12-27T13-18-44-176Z__16639 | session-387b7ca0-c16e-4d01-ac51-06e129cd7deb | pass |
| negative-readme-heading | baseline-v12__negative-readme-heading__r2__2026-12-27T13-18-46-329Z__16639 | session-7a5569a9-924b-4d65-8ac6-eaabfbde4663 | pass |
| negative-readme-heading | baseline-v12__negative-readme-heading__r3__2026-12-27T13-18-48-165Z__16639 | session-5710d251-c0af-44fa-9295-6868eb1adaf4 | pass |
