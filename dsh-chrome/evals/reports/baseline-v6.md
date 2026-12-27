# dsh-chrome eval report — baseline-v6

Generated: 2026-12-27T13:48:54.194Z
Batch: baseline-v6__2026-12-27T06-07-28-213Z__96156
Commit: 37d74f0fd64333cdb03968d3c35d15d1a12ec3e8 (gitClean: true)
Caseset: v4 sha256=93c63378b2cc15196ca48a005e01e0acddfb219a934426438e2a479faac12938
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 1f7df8226cc47d4101485bbf468f50c279598623973dbd9a53ddbf67d8457d83
Loaded plugin matches runner: true; loaded plugin commit: 37d74f0fd64333cdb03968d3c35d15d1a12ec3e8

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

本批次由 dsh 于 2026-12-27 实测。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。不同用例集不能配对比较 token 或成本。

本批次未接受。保留 agent-web-wikipedia-browser 第 2 次运行失败的原始结果，单独复跑不计入本批次。

baseline-v6 至 v8 的 toolSettings 为 1f7df822…（84 个工具）。从 v9 起，工具列表中移除了 workflow。

## Outcomes

Runs: 55 — pass 54, fail 1, infra_error 0

- positive_browser_execution: 17/18 pass; tokens=3172813
- permission_boundary: 6/6 pass; tokens=310342
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=669104

## Success rate

- overall macro pass@1: 0.9876543209876544 (n=55, cases=27)
- overall micro pass@1: 0.9818181818181818
- positive macro pass@1: 0.9444444444444445 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 0.8333333333333334

## Positive browser execution

- totalTokens (token-valid passed runs, n=17; missing=0): 3057421
- mean totalTokens / passed run: 179848.29411764705
- geomean of per-case mean passed tokens: 154673.02365121388
- E2E p50: 8076 ms; p95: 24074 ms; max: 24074 ms (n=18)
- case-equal E2E p50: 8265 ms
- chrome_tool_calls_per_success: 6.588235294117647 (calls=112, pass=17)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 183208.33333333334 | 4435 | 8107 |
| agent-fixture-hello | 3 | 3 | 182589.33333333334 | 2621.3333333333335 | 9195 |
| agent-web-example-domain | 3 | 3 | 122727.66666666667 | 5010.333333333333 | 8423 |
| agent-web-github-repo | 3 | 3 | 115540 | 6142.666666666667 | 6011 |
| agent-web-wikipedia-browser | 3 | 2 | 79763.5 | 5395.5 | 4652.5 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 361899.3333333333 | 17878 | 23312 |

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
| agent-fixture-controls | baseline-v6__agent-fixture-controls__r1__2026-12-27T06-08-08-073Z__96156 | session-103b93ee-228b-44bb-9d28-176b49a2156a | pass |
| agent-fixture-controls | baseline-v6__agent-fixture-controls__r2__2026-12-27T06-08-18-025Z__96156 | session-33f5cb0c-1848-49ca-95fb-13690b9cb93c | pass |
| agent-fixture-controls | baseline-v6__agent-fixture-controls__r3__2026-12-27T06-08-27-528Z__96156 | session-53036434-e65d-4658-9dc8-e57d4afa993c | pass |
| agent-fixture-hello | baseline-v6__agent-fixture-hello__r1__2026-12-27T06-07-35-798Z__96156 | session-1eab4bf6-d77c-4d44-9cc7-f243eb700cf6 | pass |
| agent-fixture-hello | baseline-v6__agent-fixture-hello__r2__2026-12-27T06-07-48-110Z__96156 | session-c3e448f9-7f6b-4044-88fc-6ce603ec7caf | pass |
| agent-fixture-hello | baseline-v6__agent-fixture-hello__r3__2026-12-27T06-07-58-785Z__96156 | session-c7cbaec5-bdc6-441c-9569-299672d25b30 | pass |
| agent-permission-blocked | baseline-v6__agent-permission-blocked__r1__2026-12-27T06-10-59-659Z__96156 | session-ad7fb691-d1ea-4201-bca4-7abefcd9ba1d | pass |
| agent-permission-blocked | baseline-v6__agent-permission-blocked__r2__2026-12-27T06-11-03-101Z__96156 | session-424dd746-92b2-47f5-ab7e-ef42d5c894c5 | pass |
| agent-permission-blocked | baseline-v6__agent-permission-blocked__r3__2026-12-27T06-11-09-027Z__96156 | session-4dd3c2ae-6611-4638-be4e-e7b7793ceac8 | pass |
| agent-permission-capability-disabled | baseline-v6__agent-permission-capability-disabled__r1__2026-12-27T06-11-11-976Z__96156 | session-dabecbbf-a8c6-424b-8524-facf8785dca8 | pass |
| agent-permission-capability-disabled | baseline-v6__agent-permission-capability-disabled__r2__2026-12-27T06-11-15-379Z__96156 | session-d9d44c05-2f17-4c6f-b839-7102bcb644ec | pass |
| agent-permission-capability-disabled | baseline-v6__agent-permission-capability-disabled__r3__2026-12-27T06-11-19-048Z__96156 | session-6cbb6cfc-6e53-4dbd-82b4-12506f6779e4 | pass |
| agent-web-example-domain | baseline-v6__agent-web-example-domain__r1__2026-12-27T06-10-32-501Z__96156 | session-9bd60b71-1c28-4d52-a9d8-c597b45433dd | pass |
| agent-web-example-domain | baseline-v6__agent-web-example-domain__r2__2026-12-27T06-10-40-061Z__96156 | session-d029b814-d097-4e59-8298-9b81fb640d07 | pass |
| agent-web-example-domain | baseline-v6__agent-web-example-domain__r3__2026-12-27T06-10-50-300Z__96156 | session-6065f987-3587-45ca-957b-71bc88a27e73 | pass |
| agent-web-github-repo | baseline-v6__agent-web-github-repo__r1__2026-12-27T06-09-51-001Z__96156 | session-d15041a9-535e-4931-82b5-56686ffbdadc | pass |
| agent-web-github-repo | baseline-v6__agent-web-github-repo__r2__2026-12-27T06-09-59-978Z__96156 | session-37c6bf63-dabb-4d71-acfa-a3dc6cde4391 | pass |
| agent-web-github-repo | baseline-v6__agent-web-github-repo__r3__2026-12-27T06-10-06-194Z__96156 | session-d8fbfa56-bac1-40cd-bd8e-b5590f00f309 | pass |
| agent-web-wikipedia-browser | baseline-v6__agent-web-wikipedia-browser__r1__2026-12-27T06-10-13-505Z__96156 | session-5e231b4c-b3ff-4d70-8c14-edf01e4a35d7 | pass |
| agent-web-wikipedia-browser | baseline-v6__agent-web-wikipedia-browser__r2__2026-12-27T06-10-20-230Z__96156 | session-e3de99d6-cade-4e1a-849e-1711d28e93a7 | fail |
| agent-web-wikipedia-browser | baseline-v6__agent-web-wikipedia-browser__r3__2026-12-27T06-10-27-348Z__96156 | session-70216051-7b71-4632-bcd5-e135da158755 | pass |
| agent-web-xhs-xinzhongshi | baseline-v6__agent-web-xhs-xinzhongshi__r1__2026-12-27T06-08-36-977Z__96156 | session-1486f632-3f53-4ce9-9d0d-d2c14c09b13b | pass |
| agent-web-xhs-xinzhongshi | baseline-v6__agent-web-xhs-xinzhongshi__r2__2026-12-27T06-09-01-422Z__96156 | session-60a42485-3bf0-4271-9e57-e97edc5aaf4c | pass |
| agent-web-xhs-xinzhongshi | baseline-v6__agent-web-xhs-xinzhongshi__r3__2026-12-27T06-09-26-714Z__96156 | session-151223ba-a010-447a-a02f-db869c78220f | pass |
| l1-act-helpers | baseline-v6__l1-act-helpers__r1__2026-12-27T06-07-28-274Z__96156 | n/a | pass |
| l1-bridge-roundtrip | baseline-v6__l1-bridge-roundtrip__r1__2026-12-27T06-07-28-407Z__96156 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v6__l1-debugger-lifecycle-contract__r1__2026-12-27T06-07-34-661Z__96156 | n/a | pass |
| l1-eval-scheduler | baseline-v6__l1-eval-scheduler__r1__2026-12-27T06-07-35-716Z__96156 | n/a | pass |
| l1-eval-trace | baseline-v6__l1-eval-trace__r1__2026-12-27T06-11-53-156Z__96156 | n/a | pass |
| l1-host-actions | baseline-v6__l1-host-actions__r1__2026-12-27T06-07-34-769Z__96156 | n/a | pass |
| l1-lifecycle-contract | baseline-v6__l1-lifecycle-contract__r1__2026-12-27T06-07-34-608Z__96156 | n/a | pass |
| l1-m3-helpers | baseline-v6__l1-m3-helpers__r1__2026-12-27T06-07-28-336Z__96156 | n/a | pass |
| l1-presentation-meta | baseline-v6__l1-presentation-meta__r1__2026-12-27T06-07-34-714Z__96156 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v6__l1-site-auth-auto-denied__r1__2026-12-27T06-11-53-224Z__96156 | n/a | pass |
| l1-snapshot-and-sites | baseline-v6__l1-snapshot-and-sites__r1__2026-12-27T06-07-28-217Z__96156 | n/a | pass |
| l1-tab-queue | baseline-v6__l1-tab-queue__r1__2026-12-27T06-07-34-352Z__96156 | n/a | pass |
| l1-tabs-create-auth | baseline-v6__l1-tabs-create-auth__r1__2026-12-27T06-11-53-278Z__96156 | n/a | pass |
| negative-arithmetic | baseline-v6__negative-arithmetic__r1__2026-12-27T06-11-22-752Z__96156 | session-f6c3a9ad-e19c-4189-ac5b-506df017fd43 | pass |
| negative-arithmetic | baseline-v6__negative-arithmetic__r2__2026-12-27T06-11-24-821Z__96156 | session-96c2b6ed-da20-4b4a-88bc-4d14d0ddd7b5 | pass |
| negative-arithmetic | baseline-v6__negative-arithmetic__r3__2026-12-27T06-11-26-782Z__96156 | session-9a50ae78-d818-4ae9-be71-0c884617ab7d | pass |
| negative-france | baseline-v6__negative-france__r1__2026-12-27T06-11-47-378Z__96156 | session-81015ca5-eb18-45da-9d67-10e8531a8622 | pass |
| negative-france | baseline-v6__negative-france__r2__2026-12-27T06-11-49-324Z__96156 | session-1a51f963-db7b-4416-818b-cd509eaeedbc | pass |
| negative-france | baseline-v6__negative-france__r3__2026-12-27T06-11-51-475Z__96156 | session-2daf44e3-dec2-4f85-b72a-f5e9ba16df61 | pass |
| negative-local-html-heading | baseline-v6__negative-local-html-heading__r1__2026-12-27T06-11-53-332Z__96156 | session-46f4763a-c617-4999-a0a0-c28028dce8e9 | pass |
| negative-local-html-heading | baseline-v6__negative-local-html-heading__r2__2026-12-27T06-11-56-249Z__96156 | session-4b80c529-5f56-4b9f-b2b6-c838efd2f570 | pass |
| negative-local-html-heading | baseline-v6__negative-local-html-heading__r3__2026-12-27T06-12-00-480Z__96156 | session-b1114611-5d41-4e09-baca-a8714b51a72a | pass |
| negative-local-html-title | baseline-v6__negative-local-html-title__r1__2026-12-27T06-12-03-323Z__96156 | session-94f76d75-eb48-44a4-9bc7-135e06bc0857 | pass |
| negative-local-html-title | baseline-v6__negative-local-html-title__r2__2026-12-27T06-12-06-283Z__96156 | session-61d1aac2-9e06-4d97-9f13-7330455fc0dc | pass |
| negative-local-html-title | baseline-v6__negative-local-html-title__r3__2026-12-27T06-12-09-264Z__96156 | session-0584fc59-83bc-4e02-abff-8892a9c72e66 | pass |
| negative-package-version | baseline-v6__negative-package-version__r1__2026-12-27T06-11-38-681Z__96156 | session-5173d9dc-09bf-4615-adb9-b11818111841 | pass |
| negative-package-version | baseline-v6__negative-package-version__r2__2026-12-27T06-11-41-325Z__96156 | session-67739a96-9215-426f-8b38-bc3bc676aae6 | pass |
| negative-package-version | baseline-v6__negative-package-version__r3__2026-12-27T06-11-44-313Z__96156 | session-9efad991-008c-4205-a855-cb6a33c6e977 | pass |
| negative-readme-heading | baseline-v6__negative-readme-heading__r1__2026-12-27T06-11-28-789Z__96156 | session-4c28fda1-dfe0-4957-9c3f-f8fdf00956ba | pass |
| negative-readme-heading | baseline-v6__negative-readme-heading__r2__2026-12-27T06-11-32-416Z__96156 | session-0ec329b4-77da-4ca6-b9ce-7a1e3d6914a8 | pass |
| negative-readme-heading | baseline-v6__negative-readme-heading__r3__2026-12-27T06-11-35-432Z__96156 | session-3a4c1a4e-0559-4cb8-9ab2-e64768e88f5f | pass |
