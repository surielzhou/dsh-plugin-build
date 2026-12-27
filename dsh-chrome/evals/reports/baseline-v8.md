# dsh-chrome eval report — baseline-v8

Generated: 2026-12-27T13:48:54.272Z
Batch: baseline-v8__2026-12-27T10-25-04-177Z__41932
Commit: cb00a76afe4def80fa3088c0954efb2639c0279e (gitClean: true)
Caseset: v6 sha256=f1c3d22cb8dd05209d884b422705bb2728f4126e5c671018eca2d2b31dda1f58
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1f7df8226cc47d4101485bbf468f50c279598623973dbd9a53ddbf67d8457d83
Loaded plugin matches runner: true; loaded plugin commit: cb00a76afe4def80fa3088c0954efb2639c0279e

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

- positive_browser_execution: 18/18 pass; tokens=3183732
- permission_boundary: 6/6 pass; tokens=310990
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=669149

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 3183732
- mean totalTokens / passed run: 176874
- geomean of per-case mean passed tokens: 160651.3532705162
- E2E p50: 7170.5 ms; p95: 26968 ms; max: 26968 ms (n=18)
- case-equal E2E p50: 7002 ms
- chrome_tool_calls_per_success: 6.222222222222222 (calls=112, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 184457 | 2953 | 7260 |
| agent-fixture-hello | 3 | 3 | 183793.66666666666 | 2716.3333333333335 | 7508 |
| agent-web-example-domain | 3 | 3 | 122804.33333333333 | 3209.6666666666665 | 6744 |
| agent-web-github-repo | 3 | 3 | 126225 | 5563.666666666667 | 5147 |
| agent-web-wikipedia-browser | 3 | 3 | 93285 | 4623.666666666667 | 4013 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 350679 | 16343 | 21163 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 120; chrome errors: 6; all tool calls: 132; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v8__agent-fixture-controls__r1__2026-12-27T10-25-48-575Z__41932 | session-31c91fac-9dc5-4093-96ee-166102708faa | pass |
| agent-fixture-controls | baseline-v8__agent-fixture-controls__r2__2026-12-27T10-25-59-111Z__41932 | session-f3960a93-080c-4262-9182-1cdf43cde309 | pass |
| agent-fixture-controls | baseline-v8__agent-fixture-controls__r3__2026-12-27T10-26-08-165Z__41932 | session-64b3fc61-778f-483f-b07d-14ea98ac7e35 | pass |
| agent-fixture-hello | baseline-v8__agent-fixture-hello__r1__2026-12-27T10-25-15-752Z__41932 | session-819cb8dd-f069-4468-9adf-49e485d4d22c | pass |
| agent-fixture-hello | baseline-v8__agent-fixture-hello__r2__2026-12-27T10-25-27-368Z__41932 | session-7014b409-66c5-4cf4-be46-cda588a7556a | pass |
| agent-fixture-hello | baseline-v8__agent-fixture-hello__r3__2026-12-27T10-25-37-751Z__41932 | session-401065c6-e301-437c-a814-b036fcd6de35 | pass |
| agent-permission-blocked | baseline-v8__agent-permission-blocked__r1__2026-12-27T10-28-39-272Z__41932 | session-0d3b245f-7615-4283-9d81-5fb8ec0c94b0 | pass |
| agent-permission-blocked | baseline-v8__agent-permission-blocked__r2__2026-12-27T10-28-44-642Z__41932 | session-05e8a952-d79d-4a5c-9c94-ad96290ba739 | pass |
| agent-permission-blocked | baseline-v8__agent-permission-blocked__r3__2026-12-27T10-28-49-627Z__41932 | session-1ecd1ee8-3d1f-4175-be01-5af5aa3592be | pass |
| agent-permission-capability-disabled | baseline-v8__agent-permission-capability-disabled__r1__2026-12-27T10-28-55-059Z__41932 | session-8dde252e-e162-4ad4-a8a9-9838639df1cd | pass |
| agent-permission-capability-disabled | baseline-v8__agent-permission-capability-disabled__r2__2026-12-27T10-28-59-991Z__41932 | session-10e70f26-72f2-476e-9153-32ddd2bd663e | pass |
| agent-permission-capability-disabled | baseline-v8__agent-permission-capability-disabled__r3__2026-12-27T10-29-03-180Z__41932 | session-4e7170ee-33df-486e-9e4c-f1c95769a43c | pass |
| agent-web-example-domain | baseline-v8__agent-web-example-domain__r1__2026-12-27T10-28-12-637Z__41932 | session-6328cb96-05f3-4eca-8612-9800e956169b | pass |
| agent-web-example-domain | baseline-v8__agent-web-example-domain__r2__2026-12-27T10-28-21-017Z__41932 | session-f1e81735-9e6b-43c3-a2d8-2b258275e453 | pass |
| agent-web-example-domain | baseline-v8__agent-web-example-domain__r3__2026-12-27T10-28-30-592Z__41932 | session-73e08d29-f912-48ba-82a2-ec7fa4613ec0 | pass |
| agent-web-github-repo | baseline-v8__agent-web-github-repo__r1__2026-12-27T10-27-31-242Z__41932 | session-fb88dadd-ed77-4a1f-a43d-57a59c3979c9 | pass |
| agent-web-github-repo | baseline-v8__agent-web-github-repo__r2__2026-12-27T10-27-40-486Z__41932 | session-404b96f7-2f79-494b-bfd9-5ef5d1e87cea | pass |
| agent-web-github-repo | baseline-v8__agent-web-github-repo__r3__2026-12-27T10-27-48-352Z__41932 | session-23ee5b6c-9f71-4ad1-93ba-799a4056cc40 | pass |
| agent-web-wikipedia-browser | baseline-v8__agent-web-wikipedia-browser__r1__2026-12-27T10-27-56-573Z__41932 | session-de37db79-7dae-49a7-9acd-9b087ea53ef9 | pass |
| agent-web-wikipedia-browser | baseline-v8__agent-web-wikipedia-browser__r2__2026-12-27T10-28-01-841Z__41932 | session-c4a44c10-e000-43ef-8e7e-25eededc78e9 | pass |
| agent-web-wikipedia-browser | baseline-v8__agent-web-wikipedia-browser__r3__2026-12-27T10-28-07-038Z__41932 | session-748352ec-f807-4a56-b697-e66b5d58ad04 | pass |
| agent-web-xhs-xinzhongshi | baseline-v8__agent-web-xhs-xinzhongshi__r1__2026-12-27T10-26-17-660Z__41932 | session-1ca88c58-3814-4de1-84f9-abc425387d42 | pass |
| agent-web-xhs-xinzhongshi | baseline-v8__agent-web-xhs-xinzhongshi__r2__2026-12-27T10-26-38-104Z__41932 | session-b52f0a65-40cd-4136-a935-416378345c4d | pass |
| agent-web-xhs-xinzhongshi | baseline-v8__agent-web-xhs-xinzhongshi__r3__2026-12-27T10-27-07-780Z__41932 | session-0b192375-5360-4006-a8c5-dac1692019ec | pass |
| l1-act-helpers | baseline-v8__l1-act-helpers__r1__2026-12-27T10-25-04-262Z__41932 | n/a | pass |
| l1-bridge-roundtrip | baseline-v8__l1-bridge-roundtrip__r1__2026-12-27T10-25-04-418Z__41932 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v8__l1-debugger-lifecycle-contract__r1__2026-12-27T10-25-10-832Z__41932 | n/a | pass |
| l1-eval-scheduler | baseline-v8__l1-eval-scheduler__r1__2026-12-27T10-25-15-630Z__41932 | n/a | pass |
| l1-eval-trace | baseline-v8__l1-eval-trace__r1__2026-12-27T10-29-39-221Z__41932 | n/a | pass |
| l1-host-actions | baseline-v8__l1-host-actions__r1__2026-12-27T10-25-11-024Z__41932 | n/a | pass |
| l1-lifecycle-contract | baseline-v8__l1-lifecycle-contract__r1__2026-12-27T10-25-10-712Z__41932 | n/a | pass |
| l1-m3-helpers | baseline-v8__l1-m3-helpers__r1__2026-12-27T10-25-04-341Z__41932 | n/a | pass |
| l1-presentation-meta | baseline-v8__l1-presentation-meta__r1__2026-12-27T10-25-10-928Z__41932 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v8__l1-site-auth-auto-denied__r1__2026-12-27T10-29-39-317Z__41932 | n/a | pass |
| l1-snapshot-and-sites | baseline-v8__l1-snapshot-and-sites__r1__2026-12-27T10-25-04-182Z__41932 | n/a | pass |
| l1-tab-queue | baseline-v8__l1-tab-queue__r1__2026-12-27T10-25-10-400Z__41932 | n/a | pass |
| l1-tabs-create-auth | baseline-v8__l1-tabs-create-auth__r1__2026-12-27T10-29-39-385Z__41932 | n/a | pass |
| negative-arithmetic | baseline-v8__negative-arithmetic__r1__2026-12-27T10-29-06-341Z__41932 | session-ebac11db-34dd-49e2-a304-a91259d22c39 | pass |
| negative-arithmetic | baseline-v8__negative-arithmetic__r2__2026-12-27T10-29-08-739Z__41932 | session-70831ccd-8909-418f-b62a-9428cc1c1449 | pass |
| negative-arithmetic | baseline-v8__negative-arithmetic__r3__2026-12-27T10-29-10-518Z__41932 | session-83d763f6-571f-4ebf-8a31-1b7383ab21e8 | pass |
| negative-france | baseline-v8__negative-france__r1__2026-12-27T10-29-31-315Z__41932 | session-3786abf5-9343-4ff8-8ffd-92a3de9cf1e1 | pass |
| negative-france | baseline-v8__negative-france__r2__2026-12-27T10-29-33-387Z__41932 | session-afca63f0-78b3-48a5-a87e-d5b20d5a6cc9 | pass |
| negative-france | baseline-v8__negative-france__r3__2026-12-27T10-29-36-080Z__41932 | session-11db5ac8-dc51-4c6a-8bc5-3dbcd0c9d389 | pass |
| negative-local-html-heading | baseline-v8__negative-local-html-heading__r1__2026-12-27T10-29-39-454Z__41932 | session-c94c0b3f-a069-492a-86bb-1c4d7f7b3f76 | pass |
| negative-local-html-heading | baseline-v8__negative-local-html-heading__r2__2026-12-27T10-29-43-854Z__41932 | session-8359c4ba-4672-4c2a-8c90-692fcf7a2ca2 | pass |
| negative-local-html-heading | baseline-v8__negative-local-html-heading__r3__2026-12-27T10-29-46-986Z__41932 | session-cb10e2a7-483b-4665-b663-8617ddf0ebc8 | pass |
| negative-local-html-title | baseline-v8__negative-local-html-title__r1__2026-12-27T10-29-50-189Z__41932 | session-c53a7360-b9f3-439e-ad85-68a9ab68b9e2 | pass |
| negative-local-html-title | baseline-v8__negative-local-html-title__r2__2026-12-27T10-29-52-871Z__41932 | session-d803a78a-64b6-408d-aaf0-b4a0a9c26354 | pass |
| negative-local-html-title | baseline-v8__negative-local-html-title__r3__2026-12-27T10-29-55-583Z__41932 | session-6fcfcff2-8ce8-4e86-9286-f9f55e2bc7fc | pass |
| negative-package-version | baseline-v8__negative-package-version__r1__2026-12-27T10-29-21-329Z__41932 | session-3fc3e4e3-c8e6-413d-a0a5-b12d505cf610 | pass |
| negative-package-version | baseline-v8__negative-package-version__r2__2026-12-27T10-29-25-629Z__41932 | session-621211d0-e2db-4245-92ce-5aede3d8a38c | pass |
| negative-package-version | baseline-v8__negative-package-version__r3__2026-12-27T10-29-28-082Z__41932 | session-e6d47fd4-98c8-4b61-a9cf-aa61b3e7fd7f | pass |
| negative-readme-heading | baseline-v8__negative-readme-heading__r1__2026-12-27T10-29-12-643Z__41932 | session-6a17f74d-3d09-4075-887c-dabf0074bc12 | pass |
| negative-readme-heading | baseline-v8__negative-readme-heading__r2__2026-12-27T10-29-15-235Z__41932 | session-03bb85f2-7951-4e9f-ab38-3fe6fb150473 | pass |
| negative-readme-heading | baseline-v8__negative-readme-heading__r3__2026-12-27T10-29-18-059Z__41932 | session-8823a8a2-e27d-49ab-be48-fe84d6a40214 | pass |
