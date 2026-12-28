# dsh-chrome eval report — baseline-v20

Generated: 2026-12-28T17:35:18.711Z
Batch: baseline-v20__2026-12-28T17-17-43-301Z__41635
Commit: 92f6697940877b11054162b11d701ea3df11c9f4 (gitClean: true)
Caseset: v19 sha256=8e3d29f1d05132e73356403a85aa576020b688d1b5a6b3b870300e0da98663a8
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 89bc835c4d3418bc600d3d9d735c931cd0b813838f0d0c6409e3ffc84df484bc
Loaded plugin matches runner: true; loaded plugin commit: 92f6697940877b11054162b11d701ea3df11c9f4

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

dsh 在 92f6697 上以清单 v19 实测 55/55。42 个 Agent 会话没有成功续读（#93）。example-domain r2 的 claim 返回 INVALID_TOOL_OUTPUT，模型改用 create 完成了任务（#94）。保留原判分，该批次未验证修复。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2596884
- permission_boundary: 6/6 pass; tokens=173316
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=444823

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2596884
- mean totalTokens / passed run: 144271.33333333334
- geomean of per-case mean passed tokens: 118057.45265922754
- E2E p50: 9077.5 ms; p95: 25291 ms; max: 25291 ms (n=18)
- case-equal E2E p50: 8628 ms
- chrome_tool_calls_per_success: 7.277777777777778 (calls=131, pass=18)
- chrome errors: 21

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 191181 | 4727.666666666667 | 11928 |
| agent-fixture-hello | 3 | 3 | 161382.33333333334 | 3686.3333333333335 | 10248 |
| agent-web-example-domain | 3 | 3 | 72118.66666666667 | 3297.3333333333335 | 7008 |
| agent-web-github-repo | 3 | 3 | 67590 | 4274.666666666667 | 4779 |
| agent-web-wikipedia-browser | 3 | 3 | 56884.666666666664 | 3551.3333333333335 | 3998 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 316471.3333333333 | 17975.333333333332 | 20669 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 137; chrome errors: 27; all tool calls: 150; all tool errors: 27
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=18)

- explicit: 48
- embedded: 16
- continued: 0
- truncated: 10
- characters: 173115
- full: 45
- partial: 14
- text: 8

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v20__agent-fixture-controls__r1__2026-12-28T17-19-11-478Z__41635 | session-9fa40493-3c90-476f-b014-605859854570 | pass |
| agent-fixture-controls | baseline-v20__agent-fixture-controls__r2__2026-12-28T17-19-26-161Z__41635 | session-d2d8c7cf-9708-4e7a-b655-6c328d552c39 | pass |
| agent-fixture-controls | baseline-v20__agent-fixture-controls__r3__2026-12-28T17-19-39-074Z__41635 | session-79010934-12bc-4d07-83d9-4f9af71b47b1 | pass |
| agent-fixture-hello | baseline-v20__agent-fixture-hello__r1__2026-12-28T17-18-34-929Z__41635 | session-340a2597-48a0-4bec-9993-c0cbf588c378 | pass |
| agent-fixture-hello | baseline-v20__agent-fixture-hello__r2__2026-12-28T17-18-46-638Z__41635 | session-a7ddb09f-27fe-4479-953f-8c4891723bbd | pass |
| agent-fixture-hello | baseline-v20__agent-fixture-hello__r3__2026-12-28T17-18-59-975Z__41635 | session-e2617083-004a-4971-b48f-cf0e9d44c9f6 | pass |
| agent-permission-blocked | baseline-v20__agent-permission-blocked__r1__2026-12-28T17-21-55-132Z__41635 | session-f413c665-be23-4f76-8f4f-7b5aa1c6a2a0 | pass |
| agent-permission-blocked | baseline-v20__agent-permission-blocked__r2__2026-12-28T17-21-58-079Z__41635 | session-72dda5cb-bf3d-453a-a2e7-c47cace6420a | pass |
| agent-permission-blocked | baseline-v20__agent-permission-blocked__r3__2026-12-28T17-22-00-583Z__41635 | session-e23d052a-96d7-4964-ad6c-e74df03aee8c | pass |
| agent-permission-capability-disabled | baseline-v20__agent-permission-capability-disabled__r1__2026-12-28T17-22-03-060Z__41635 | session-39aa7f52-88eb-416b-a64b-a12650409980 | pass |
| agent-permission-capability-disabled | baseline-v20__agent-permission-capability-disabled__r2__2026-12-28T17-22-05-964Z__41635 | session-9ea60c4c-e1a5-43b2-97f9-24a3714fa8ee | pass |
| agent-permission-capability-disabled | baseline-v20__agent-permission-capability-disabled__r3__2026-12-28T17-22-09-168Z__41635 | session-749bc941-9926-4266-be1c-44d811193f94 | pass |
| agent-web-example-domain | baseline-v20__agent-web-example-domain__r1__2026-12-28T17-21-33-378Z__41635 | session-d4ce7d0b-fb25-406f-b7bb-a1911dd40d15 | pass |
| agent-web-example-domain | baseline-v20__agent-web-example-domain__r2__2026-12-28T17-21-37-442Z__41635 | session-fd0508d3-f992-48b2-b008-c88d3f3bd7a6 | pass |
| agent-web-example-domain | baseline-v20__agent-web-example-domain__r3__2026-12-28T17-21-47-319Z__41635 | session-ee26781a-5ec1-45a2-8696-369912441cb8 | pass |
| agent-web-github-repo | baseline-v20__agent-web-github-repo__r1__2026-12-28T17-21-01-416Z__41635 | session-fb8d63ef-a4d1-4f36-9883-9cbf755c516e | pass |
| agent-web-github-repo | baseline-v20__agent-web-github-repo__r2__2026-12-28T17-21-07-965Z__41635 | session-81106d05-15d4-46a7-81f0-5070989d5621 | pass |
| agent-web-github-repo | baseline-v20__agent-web-github-repo__r3__2026-12-28T17-21-13-754Z__41635 | session-fd95767e-1f86-480c-a3f9-0d4e933b68aa | pass |
| agent-web-wikipedia-browser | baseline-v20__agent-web-wikipedia-browser__r1__2026-12-28T17-21-19-500Z__41635 | session-6ea79d96-7b7f-4772-b973-03fc1614d872 | pass |
| agent-web-wikipedia-browser | baseline-v20__agent-web-wikipedia-browser__r2__2026-12-28T17-21-24-327Z__41635 | session-0c00e719-dc6e-40f3-8888-04114ef64ac7 | pass |
| agent-web-wikipedia-browser | baseline-v20__agent-web-wikipedia-browser__r3__2026-12-28T17-21-29-352Z__41635 | session-7c803bbd-61e7-48db-adfc-24a37b0a4536 | pass |
| agent-web-xhs-xinzhongshi | baseline-v20__agent-web-xhs-xinzhongshi__r1__2026-12-28T17-19-52-380Z__41635 | session-7295303b-2ae5-4bae-ab72-3e7c179b8ede | pass |
| agent-web-xhs-xinzhongshi | baseline-v20__agent-web-xhs-xinzhongshi__r2__2026-12-28T17-20-19-088Z__41635 | session-d02c1404-c0e0-4129-924c-ef6f3d7e02bb | pass |
| agent-web-xhs-xinzhongshi | baseline-v20__agent-web-xhs-xinzhongshi__r3__2026-12-28T17-20-39-511Z__41635 | session-2c253d4c-88db-4f65-81b8-a9173ee9d4f4 | pass |
| l1-act-helpers | baseline-v20__l1-act-helpers__r1__2026-12-28T17-17-43-384Z__41635 | n/a | pass |
| l1-bridge-roundtrip | baseline-v20__l1-bridge-roundtrip__r1__2026-12-28T17-17-53-075Z__41635 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v20__l1-debugger-lifecycle-contract__r1__2026-12-28T17-17-59-384Z__41635 | n/a | pass |
| l1-eval-scheduler | baseline-v20__l1-eval-scheduler__r1__2026-12-28T17-18-34-858Z__41635 | n/a | pass |
| l1-eval-trace | baseline-v20__l1-eval-trace__r1__2026-12-28T17-22-33-886Z__41635 | n/a | pass |
| l1-host-actions | baseline-v20__l1-host-actions__r1__2026-12-28T17-17-59-556Z__41635 | n/a | pass |
| l1-lifecycle-contract | baseline-v20__l1-lifecycle-contract__r1__2026-12-28T17-17-59-292Z__41635 | n/a | pass |
| l1-m3-helpers | baseline-v20__l1-m3-helpers__r1__2026-12-28T17-17-53-004Z__41635 | n/a | pass |
| l1-presentation-meta | baseline-v20__l1-presentation-meta__r1__2026-12-28T17-17-59-469Z__41635 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v20__l1-site-auth-auto-denied__r1__2026-12-28T17-22-36-949Z__41635 | n/a | pass |
| l1-snapshot-and-sites | baseline-v20__l1-snapshot-and-sites__r1__2026-12-28T17-17-43-305Z__41635 | n/a | pass |
| l1-tab-queue | baseline-v20__l1-tab-queue__r1__2026-12-28T17-17-59-033Z__41635 | n/a | pass |
| l1-tabs-create-auth | baseline-v20__l1-tabs-create-auth__r1__2026-12-28T17-22-36-997Z__41635 | n/a | pass |
| negative-arithmetic | baseline-v20__negative-arithmetic__r1__2026-12-28T17-22-12-385Z__41635 | session-8befabea-51a0-464a-ac1a-b744827e5f6f | pass |
| negative-arithmetic | baseline-v20__negative-arithmetic__r2__2026-12-28T17-22-13-788Z__41635 | session-2d8f8db1-aa63-4f06-b374-c3a1e5aad55c | pass |
| negative-arithmetic | baseline-v20__negative-arithmetic__r3__2026-12-28T17-22-15-197Z__41635 | session-00c45391-aefe-4ea9-98e9-57b5d389a8c1 | pass |
| negative-france | baseline-v20__negative-france__r1__2026-12-28T17-22-29-377Z__41635 | session-9186060c-490b-4c02-89ec-902fe0c1903e | pass |
| negative-france | baseline-v20__negative-france__r2__2026-12-28T17-22-30-770Z__41635 | session-23994593-fd7f-4b9a-9ed8-f15e53853c2d | pass |
| negative-france | baseline-v20__negative-france__r3__2026-12-28T17-22-32-388Z__41635 | session-9ab4226e-f722-4d3c-a9cf-4fe1713dafac | pass |
| negative-local-html-heading | baseline-v20__negative-local-html-heading__r1__2026-12-28T17-22-37-044Z__41635 | session-c142c306-d7c1-42d5-8d67-7ab65d399b03 | pass |
| negative-local-html-heading | baseline-v20__negative-local-html-heading__r2__2026-12-28T17-22-39-636Z__41635 | session-1654d17b-cf7d-4504-9743-5d0b97636b8b | pass |
| negative-local-html-heading | baseline-v20__negative-local-html-heading__r3__2026-12-28T17-22-42-028Z__41635 | session-e17bf660-7677-4527-b1d9-57393eaf4dad | pass |
| negative-local-html-title | baseline-v20__negative-local-html-title__r1__2026-12-28T17-22-43-886Z__41635 | session-6f9f6f33-17fa-4c3f-a489-7785f3b5ea5a | pass |
| negative-local-html-title | baseline-v20__negative-local-html-title__r2__2026-12-28T17-22-45-708Z__41635 | session-c1dc4868-bf55-4322-9725-6c1c2bed199f | pass |
| negative-local-html-title | baseline-v20__negative-local-html-title__r3__2026-12-28T17-22-47-658Z__41635 | session-951d36d1-04d7-4d5c-8a7a-e0ec640c7ede | pass |
| negative-package-version | baseline-v20__negative-package-version__r1__2026-12-28T17-22-22-568Z__41635 | session-7cf0b128-9788-402c-9a7e-98ff31a3dbcf | pass |
| negative-package-version | baseline-v20__negative-package-version__r2__2026-12-28T17-22-24-489Z__41635 | session-ebc8f358-4eca-4006-b2c4-2f3860ba2b73 | pass |
| negative-package-version | baseline-v20__negative-package-version__r3__2026-12-28T17-22-27-292Z__41635 | session-2d88937c-c9e4-4134-92cd-c85683f9a426 | pass |
| negative-readme-heading | baseline-v20__negative-readme-heading__r1__2026-12-28T17-22-16-596Z__41635 | session-855624c2-9f40-4f83-86bf-580a94cfa7be | pass |
| negative-readme-heading | baseline-v20__negative-readme-heading__r2__2026-12-28T17-22-18-536Z__41635 | session-a138e62f-3ee2-4c9b-be80-14171bf7ac11 | pass |
| negative-readme-heading | baseline-v20__negative-readme-heading__r3__2026-12-28T17-22-20-589Z__41635 | session-e4126a15-d488-45d4-a2f8-4c3ce26a04c6 | pass |
