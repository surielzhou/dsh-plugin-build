# dsh-chrome eval report — baseline-v13

Generated: 2026-12-27T14:21:51.079Z
Batch: baseline-v13__2026-12-27T14-02-45-572Z__31892
Commit: 25b4d4729cfd2d501a15c42130f7e98a6fe15faf (gitClean: true)
Caseset: v12 sha256=a589158ad57eb9ca0df286961ee302d59c2a68be79074ec0bfb6086e3232c7ae
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 795fe68bc62c0b88e27eec5ce2600e1475cbf98f9e146b5be02f33b5c20059e6
Loaded plugin matches runner: true; loaded plugin commit: 25b4d4729cfd2d501a15c42130f7e98a6fe15faf

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

本批次由 dsh 于 2026-12-27 实测。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。不同用例集不能配对比较 token 或成本。

baseline-v9 至 v11 的 toolSettings 为 1993059e…（83 个工具），baseline-v12 和 v13 为 795fe68b…（32 个工具）。后两批少了 48 个 AgentMemory 工具和 3 个通用 MCP 资源工具。不得把跨配置的 token 差异归因于插件优化。

baseline-v13 与 v12 的工具配置相同，但用例集由 v11 升至 v12，仍不可直接配对。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2253097
- permission_boundary: 6/6 pass; tokens=170535
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=435555

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2253097
- mean totalTokens / passed run: 125172.05555555556
- geomean of per-case mean passed tokens: 105371.56421949454
- E2E p50: 7792.5 ms; p95: 50130 ms; max: 50130 ms (n=18)
- case-equal E2E p50: 7881.5 ms
- chrome_tool_calls_per_success: 6.222222222222222 (calls=112, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 122827.33333333333 | 3062 | 7819 |
| agent-fixture-hello | 3 | 3 | 115543.33333333333 | 2562 | 8252 |
| agent-web-example-domain | 3 | 3 | 75709.66666666667 | 3048.3333333333335 | 7944 |
| agent-web-github-repo | 3 | 3 | 66525.33333333333 | 4104 | 6312 |
| agent-web-wikipedia-browser | 3 | 3 | 62110.666666666664 | 4510.666666666667 | 4361 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 308316 | 17798.666666666668 | 25316 |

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
| agent-fixture-controls | baseline-v13__agent-fixture-controls__r1__2026-12-27T14-04-07-283Z__31892 | session-dcbbcf1c-d778-49d7-8d9c-8679b8034390 | pass |
| agent-fixture-controls | baseline-v13__agent-fixture-controls__r2__2026-12-27T14-04-15-601Z__31892 | session-00c30d00-bea1-436d-a9ed-d3e9f23b3d90 | pass |
| agent-fixture-controls | baseline-v13__agent-fixture-controls__r3__2026-12-27T14-04-24-515Z__31892 | session-da6d448c-a5e0-4fa6-93c1-d8505198d2fd | pass |
| agent-fixture-hello | baseline-v13__agent-fixture-hello__r1__2026-12-27T14-03-12-987Z__31892 | session-7d494f2e-dfa0-4482-95d1-d2fb523e71f5 | pass |
| agent-fixture-hello | baseline-v13__agent-fixture-hello__r2__2026-12-27T14-03-50-407Z__31892 | session-f1867365-1909-441a-be40-55d5e23a23bc | pass |
| agent-fixture-hello | baseline-v13__agent-fixture-hello__r3__2026-12-27T14-03-59-574Z__31892 | session-bd168fb9-9f06-4a4f-870a-cb58f274b383 | pass |
| agent-permission-blocked | baseline-v13__agent-permission-blocked__r1__2026-12-27T14-07-16-642Z__31892 | session-51559f57-0afc-4ad6-9d68-6751f0f6bc8c | pass |
| agent-permission-blocked | baseline-v13__agent-permission-blocked__r2__2026-12-27T14-07-19-178Z__31892 | session-2b196666-e832-447d-acb2-d8677b2dca1a | pass |
| agent-permission-blocked | baseline-v13__agent-permission-blocked__r3__2026-12-27T14-07-22-176Z__31892 | session-7b54c13d-271e-4034-9006-3afcd9e06ff1 | pass |
| agent-permission-capability-disabled | baseline-v13__agent-permission-capability-disabled__r1__2026-12-27T14-07-24-904Z__31892 | session-b6b2e115-9ffe-4c90-9059-e42f9a9a66d3 | pass |
| agent-permission-capability-disabled | baseline-v13__agent-permission-capability-disabled__r2__2026-12-27T14-07-27-948Z__31892 | session-db4a2417-d0b9-4fed-aacd-4b69b86091e3 | pass |
| agent-permission-capability-disabled | baseline-v13__agent-permission-capability-disabled__r3__2026-12-27T14-07-31-079Z__31892 | session-7ca167d3-741f-4220-8bfa-ef0984c11150 | pass |
| agent-web-example-domain | baseline-v13__agent-web-example-domain__r1__2026-12-27T14-06-52-541Z__31892 | session-0df1c05d-1b4f-4477-abac-c7e7a2b05087 | pass |
| agent-web-example-domain | baseline-v13__agent-web-example-domain__r2__2026-12-27T14-07-01-282Z__31892 | session-9dfb404c-2956-4662-98b3-60a72aef7d57 | pass |
| agent-web-example-domain | baseline-v13__agent-web-example-domain__r3__2026-12-27T14-07-10-655Z__31892 | session-e7bc3943-74a8-40f4-849c-c00f4655299b | pass |
| agent-web-github-repo | baseline-v13__agent-web-github-repo__r1__2026-12-27T14-06-16-073Z__31892 | session-e56b0e16-fa62-43eb-a380-ebadf132e775 | pass |
| agent-web-github-repo | baseline-v13__agent-web-github-repo__r2__2026-12-27T14-06-24-639Z__31892 | session-b47de3db-ecd5-4117-a0be-1d0eef3e8feb | pass |
| agent-web-github-repo | baseline-v13__agent-web-github-repo__r3__2026-12-27T14-06-29-316Z__31892 | session-da3a95bc-e737-41ab-ab41-03ab6b3009f7 | pass |
| agent-web-wikipedia-browser | baseline-v13__agent-web-wikipedia-browser__r1__2026-12-27T14-06-36-525Z__31892 | session-07a7612d-b5b3-4a09-a707-1154ec49c4ae | pass |
| agent-web-wikipedia-browser | baseline-v13__agent-web-wikipedia-browser__r2__2026-12-27T14-06-41-628Z__31892 | session-3138b350-da86-4a6c-ad54-dca486a9d7e5 | pass |
| agent-web-wikipedia-browser | baseline-v13__agent-web-wikipedia-browser__r3__2026-12-27T14-06-47-180Z__31892 | session-be412d82-ba6d-4551-b80b-ad1b091b4d02 | pass |
| agent-web-xhs-xinzhongshi | baseline-v13__agent-web-xhs-xinzhongshi__r1__2026-12-27T14-04-33-111Z__31892 | session-ac75e5a4-098e-4513-ba42-adab138105db | pass |
| agent-web-xhs-xinzhongshi | baseline-v13__agent-web-xhs-xinzhongshi__r2__2026-12-27T14-05-24-348Z__31892 | session-b3d7ffb2-923a-45f1-8106-d6044ab9f353 | pass |
| agent-web-xhs-xinzhongshi | baseline-v13__agent-web-xhs-xinzhongshi__r3__2026-12-27T14-05-50-826Z__31892 | session-8a48fd79-7b57-41fa-babc-d855b5eb2cde | pass |
| l1-act-helpers | baseline-v13__l1-act-helpers__r1__2026-12-27T14-02-45-640Z__31892 | n/a | pass |
| l1-bridge-roundtrip | baseline-v13__l1-bridge-roundtrip__r1__2026-12-27T14-02-45-757Z__31892 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v13__l1-debugger-lifecycle-contract__r1__2026-12-27T14-02-51-998Z__31892 | n/a | pass |
| l1-eval-scheduler | baseline-v13__l1-eval-scheduler__r1__2026-12-27T14-03-12-919Z__31892 | n/a | pass |
| l1-eval-trace | baseline-v13__l1-eval-trace__r1__2026-12-27T14-07-56-117Z__31892 | n/a | pass |
| l1-host-actions | baseline-v13__l1-host-actions__r1__2026-12-27T14-02-52-111Z__31892 | n/a | pass |
| l1-lifecycle-contract | baseline-v13__l1-lifecycle-contract__r1__2026-12-27T14-02-51-942Z__31892 | n/a | pass |
| l1-m3-helpers | baseline-v13__l1-m3-helpers__r1__2026-12-27T14-02-45-702Z__31892 | n/a | pass |
| l1-presentation-meta | baseline-v13__l1-presentation-meta__r1__2026-12-27T14-02-52-054Z__31892 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v13__l1-site-auth-auto-denied__r1__2026-12-27T14-07-56-202Z__31892 | n/a | pass |
| l1-snapshot-and-sites | baseline-v13__l1-snapshot-and-sites__r1__2026-12-27T14-02-45-576Z__31892 | n/a | pass |
| l1-tab-queue | baseline-v13__l1-tab-queue__r1__2026-12-27T14-02-51-688Z__31892 | n/a | pass |
| l1-tabs-create-auth | baseline-v13__l1-tabs-create-auth__r1__2026-12-27T14-07-56-258Z__31892 | n/a | pass |
| negative-arithmetic | baseline-v13__negative-arithmetic__r1__2026-12-27T14-07-34-306Z__31892 | session-fe29e111-f1d6-4ac5-b3ce-401b5d09fe03 | pass |
| negative-arithmetic | baseline-v13__negative-arithmetic__r2__2026-12-27T14-07-35-715Z__31892 | session-0aeebc2a-5f01-4a4b-8fa5-f1e625fc6d88 | pass |
| negative-arithmetic | baseline-v13__negative-arithmetic__r3__2026-12-27T14-07-36-941Z__31892 | session-8e292136-fd10-40ea-84b1-24494bbcc5ef | pass |
| negative-france | baseline-v13__negative-france__r1__2026-12-27T14-07-51-888Z__31892 | session-9bb77cf3-9944-4ba2-960a-3512752ae782 | pass |
| negative-france | baseline-v13__negative-france__r2__2026-12-27T14-07-53-287Z__31892 | session-3a2f81a6-8fcf-40cd-84fd-533b63694b36 | pass |
| negative-france | baseline-v13__negative-france__r3__2026-12-27T14-07-54-753Z__31892 | session-df50306f-aa8e-4593-b062-60e364fbdbe7 | pass |
| negative-local-html-heading | baseline-v13__negative-local-html-heading__r1__2026-12-27T14-07-56-311Z__31892 | session-4fa39c24-7a17-4646-9779-ff0586b64f75 | pass |
| negative-local-html-heading | baseline-v13__negative-local-html-heading__r2__2026-12-27T14-07-58-458Z__31892 | session-87874064-b890-4288-a848-de813cdacd37 | pass |
| negative-local-html-heading | baseline-v13__negative-local-html-heading__r3__2026-12-27T14-08-00-928Z__31892 | session-821be37f-f72c-416f-a02b-7d6d3faf41db | pass |
| negative-local-html-title | baseline-v13__negative-local-html-title__r1__2026-12-27T14-08-03-754Z__31892 | session-1fc9e9f0-f330-4240-a51c-79b05b26f7ae | pass |
| negative-local-html-title | baseline-v13__negative-local-html-title__r2__2026-12-27T14-08-05-949Z__31892 | session-39ef9f2d-26d9-4a96-becf-04643980219b | pass |
| negative-local-html-title | baseline-v13__negative-local-html-title__r3__2026-12-27T14-08-08-047Z__31892 | session-e55aa119-5245-428b-900a-71afb2ebbf68 | pass |
| negative-package-version | baseline-v13__negative-package-version__r1__2026-12-27T14-07-45-492Z__31892 | session-fd6132d3-5d64-4446-8b27-f5e93625b6f8 | pass |
| negative-package-version | baseline-v13__negative-package-version__r2__2026-12-27T14-07-47-661Z__31892 | session-1bf07701-a0f3-45cd-9148-f023f662f24f | pass |
| negative-package-version | baseline-v13__negative-package-version__r3__2026-12-27T14-07-49-896Z__31892 | session-03fb2b3c-ffab-4e71-b899-ca6e60907a50 | pass |
| negative-readme-heading | baseline-v13__negative-readme-heading__r1__2026-12-27T14-07-38-339Z__31892 | session-f1b1be03-76ca-4ab0-965b-719ad9a31df0 | pass |
| negative-readme-heading | baseline-v13__negative-readme-heading__r2__2026-12-27T14-07-40-724Z__31892 | session-ef515b1c-cabd-424e-bba2-91fa3fb403f7 | pass |
| negative-readme-heading | baseline-v13__negative-readme-heading__r3__2026-12-27T14-07-43-017Z__31892 | session-72a58fa1-c8d3-4223-94ad-dfb0b3ed9b35 | pass |
