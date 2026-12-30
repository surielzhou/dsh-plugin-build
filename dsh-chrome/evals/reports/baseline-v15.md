# dsh-chrome eval report — baseline-v15

Generated: 2026-12-27T16:02:21.060Z
Batch: baseline-v15__2026-12-27T15-37-18-646Z__58702
Commit: 28bc566ae7b1aaaacacca4dcae51e092e2ed3f31 (gitClean: true)
Caseset: v14 sha256=76c3b509d99f6f80106389b8ba9aa9a89a838f0555c676372fc3d992903bc667
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 795fe68bc62c0b88e27eec5ce2600e1475cbf98f9e146b5be02f33b5c20059e6
Loaded plugin matches runner: true; loaded plugin commit: 28bc566ae7b1aaaacacca4dcae51e092e2ed3f31

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

本批次由 dsh 于 2026-12-27 实测。13 条 L1 脚本不创建会话，42 条 Agent 运行可按 sessionId 回查。不同用例集不能配对比较 token 或成本。

baseline-v15 使用 caseset v14，工具配置为 795fe68b…（32 个工具）。正向任务有 4 次 TAB_RESTRICTED，均在拒绝后恢复并通过。与前一批清单不同，不计算配对成本比值。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2058771
- permission_boundary: 6/6 pass; tokens=186416
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=437981

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2058771
- mean totalTokens / passed run: 114376.16666666667
- geomean of per-case mean passed tokens: 102232.47802881594
- E2E p50: 6738.5 ms; p95: 33416 ms; max: 33416 ms (n=18)
- case-equal E2E p50: 6764 ms
- chrome_tool_calls_per_success: 5.944444444444445 (calls=107, pass=18)
- chrome errors: 4

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 122524.66666666667 | 3058 | 6843 |
| agent-fixture-hello | 3 | 3 | 121371.66666666667 | 2715.6666666666665 | 7075 |
| agent-web-example-domain | 3 | 3 | 70927.66666666667 | 2746.3333333333335 | 6685 |
| agent-web-github-repo | 3 | 3 | 72907.66666666667 | 5195.666666666667 | 5283 |
| agent-web-wikipedia-browser | 3 | 3 | 63044.666666666664 | 4207.333333333333 | 4533 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 235480.66666666666 | 14851.333333333334 | 19395 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 114; chrome errors: 10; all tool calls: 126; all tool errors: 10
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v15__agent-fixture-controls__r1__2026-12-27T15-38-39-146Z__58702 | session-8f6c20ea-f7c9-42ad-8211-a4a748019ce1 | pass |
| agent-fixture-controls | baseline-v15__agent-fixture-controls__r2__2026-12-27T15-38-46-920Z__58702 | session-56bf39b7-c23f-48de-90cb-b812c3a84d4d | pass |
| agent-fixture-controls | baseline-v15__agent-fixture-controls__r3__2026-12-27T15-38-55-153Z__58702 | session-b7e989a1-3efd-4d55-a09e-77669233af20 | pass |
| agent-fixture-hello | baseline-v15__agent-fixture-hello__r1__2026-12-27T15-37-46-916Z__58702 | session-277b118e-bbbf-4e74-94dd-ef5b80477bf3 | pass |
| agent-fixture-hello | baseline-v15__agent-fixture-hello__r2__2026-12-27T15-38-23-240Z__58702 | session-03b82cba-6cb3-49c9-bdb7-806612784078 | pass |
| agent-fixture-hello | baseline-v15__agent-fixture-hello__r3__2026-12-27T15-38-31-464Z__58702 | session-a0771f93-9ea8-4eae-80f9-962e4e54b787 | pass |
| agent-permission-blocked | baseline-v15__agent-permission-blocked__r1__2026-12-27T15-41-03-656Z__58702 | session-672a7306-e220-4c1f-b38a-216622d7834e | pass |
| agent-permission-blocked | baseline-v15__agent-permission-blocked__r2__2026-12-27T15-41-06-692Z__58702 | session-435788ec-bccc-436d-8710-106347d420a1 | pass |
| agent-permission-blocked | baseline-v15__agent-permission-blocked__r3__2026-12-27T15-41-10-738Z__58702 | session-f7376a22-2dc8-4a93-8907-ca96c145a2bb | pass |
| agent-permission-capability-disabled | baseline-v15__agent-permission-capability-disabled__r1__2026-12-27T15-41-13-762Z__58702 | session-58470dcb-8ccd-494b-bbb0-7929841da35f | pass |
| agent-permission-capability-disabled | baseline-v15__agent-permission-capability-disabled__r2__2026-12-27T15-41-16-980Z__58702 | session-1422d2ca-0f5e-4455-938f-edc562817a5b | pass |
| agent-permission-capability-disabled | baseline-v15__agent-permission-capability-disabled__r3__2026-12-27T15-41-20-184Z__58702 | session-4d63cb00-eb0d-4121-a57d-8b2bb68c654d | pass |
| agent-web-example-domain | baseline-v15__agent-web-example-domain__r1__2026-12-27T15-40-42-610Z__58702 | session-285b0022-182a-4fd1-bfdb-3c0ff2273e31 | pass |
| agent-web-example-domain | baseline-v15__agent-web-example-domain__r2__2026-12-27T15-40-50-072Z__58702 | session-dace9bba-3bdd-4297-93a6-a107c628f0a5 | pass |
| agent-web-example-domain | baseline-v15__agent-web-example-domain__r3__2026-12-27T15-40-57-765Z__58702 | session-e4a6e308-22cc-4267-a4bd-a99bac9da64a | pass |
| agent-web-github-repo | baseline-v15__agent-web-github-repo__r1__2026-12-27T15-40-09-129Z__58702 | session-7b5c76ea-d7ce-4081-bd62-270b684a735c | pass |
| agent-web-github-repo | baseline-v15__agent-web-github-repo__r2__2026-12-27T15-40-15-452Z__58702 | session-7316d50a-3703-4bb7-87b9-7193b8247177 | pass |
| agent-web-github-repo | baseline-v15__agent-web-github-repo__r3__2026-12-27T15-40-22-160Z__58702 | session-84a7bd93-1f3e-4372-9d19-7914fe2175b5 | pass |
| agent-web-wikipedia-browser | baseline-v15__agent-web-wikipedia-browser__r1__2026-12-27T15-40-26-323Z__58702 | session-debd3dfa-367f-419a-8dcc-a430ae14e4db | pass |
| agent-web-wikipedia-browser | baseline-v15__agent-web-wikipedia-browser__r2__2026-12-27T15-40-31-020Z__58702 | session-3d12ceac-2eab-437b-8939-6e36ab72538c | pass |
| agent-web-wikipedia-browser | baseline-v15__agent-web-wikipedia-browser__r3__2026-12-27T15-40-36-360Z__58702 | session-f2aeed9c-e3ca-4363-a6b4-7012fc3192f4 | pass |
| agent-web-xhs-xinzhongshi | baseline-v15__agent-web-xhs-xinzhongshi__r1__2026-12-27T15-39-03-493Z__58702 | session-f353efb7-9d5c-4931-a7b4-e1aa3b453867 | pass |
| agent-web-xhs-xinzhongshi | baseline-v15__agent-web-xhs-xinzhongshi__r2__2026-12-27T15-39-22-996Z__58702 | session-19e56290-ecf8-473f-a05f-af9e22cc380b | pass |
| agent-web-xhs-xinzhongshi | baseline-v15__agent-web-xhs-xinzhongshi__r3__2026-12-27T15-39-47-921Z__58702 | session-29f82fa8-32ff-4069-b5b7-a84e3208b787 | pass |
| l1-act-helpers | baseline-v15__l1-act-helpers__r1__2026-12-27T15-37-18-722Z__58702 | n/a | pass |
| l1-bridge-roundtrip | baseline-v15__l1-bridge-roundtrip__r1__2026-12-27T15-37-18-849Z__58702 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v15__l1-debugger-lifecycle-contract__r1__2026-12-27T15-37-25-103Z__58702 | n/a | pass |
| l1-eval-scheduler | baseline-v15__l1-eval-scheduler__r1__2026-12-27T15-37-46-835Z__58702 | n/a | pass |
| l1-eval-trace | baseline-v15__l1-eval-trace__r1__2026-12-27T15-41-48-345Z__58702 | n/a | pass |
| l1-host-actions | baseline-v15__l1-host-actions__r1__2026-12-27T15-37-25-234Z__58702 | n/a | pass |
| l1-lifecycle-contract | baseline-v15__l1-lifecycle-contract__r1__2026-12-27T15-37-25-033Z__58702 | n/a | pass |
| l1-m3-helpers | baseline-v15__l1-m3-helpers__r1__2026-12-27T15-37-18-791Z__58702 | n/a | pass |
| l1-presentation-meta | baseline-v15__l1-presentation-meta__r1__2026-12-27T15-37-25-172Z__58702 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v15__l1-site-auth-auto-denied__r1__2026-12-27T15-41-48-466Z__58702 | n/a | pass |
| l1-snapshot-and-sites | baseline-v15__l1-snapshot-and-sites__r1__2026-12-27T15-37-18-649Z__58702 | n/a | pass |
| l1-tab-queue | baseline-v15__l1-tab-queue__r1__2026-12-27T15-37-24-784Z__58702 | n/a | pass |
| l1-tabs-create-auth | baseline-v15__l1-tabs-create-auth__r1__2026-12-27T15-41-48-556Z__58702 | n/a | pass |
| negative-arithmetic | baseline-v15__negative-arithmetic__r1__2026-12-27T15-41-23-414Z__58702 | session-cb7ef0a3-5b59-4cf2-887b-636c517375b2 | pass |
| negative-arithmetic | baseline-v15__negative-arithmetic__r2__2026-12-27T15-41-25-175Z__58702 | session-bfbf0bc8-4329-4679-b5c0-b65286e65326 | pass |
| negative-arithmetic | baseline-v15__negative-arithmetic__r3__2026-12-27T15-41-27-263Z__58702 | session-b2039a23-9ffa-4d94-90bd-b08ed83b6229 | pass |
| negative-france | baseline-v15__negative-france__r1__2026-12-27T15-41-43-531Z__58702 | session-a955e45c-c449-48ef-a288-d8749c392e57 | pass |
| negative-france | baseline-v15__negative-france__r2__2026-12-27T15-41-45-243Z__58702 | session-b439036d-3631-42f7-8780-bd3374754157 | pass |
| negative-france | baseline-v15__negative-france__r3__2026-12-27T15-41-46-724Z__58702 | session-a9d226fe-14a8-4fb5-88e9-5d66a14c367e | pass |
| negative-local-html-heading | baseline-v15__negative-local-html-heading__r1__2026-12-27T15-41-48-647Z__58702 | session-8e10684e-9d83-4028-a220-147457956255 | pass |
| negative-local-html-heading | baseline-v15__negative-local-html-heading__r2__2026-12-27T15-41-51-398Z__58702 | session-3de49384-2a35-4247-ab3d-14cf9d2a773b | pass |
| negative-local-html-heading | baseline-v15__negative-local-html-heading__r3__2026-12-27T15-41-53-687Z__58702 | session-2847d6a4-9d66-4a27-bd28-a9d14d6c884f | pass |
| negative-local-html-title | baseline-v15__negative-local-html-title__r1__2026-12-27T15-41-55-938Z__58702 | session-74d04b13-2126-4334-97ac-e0a5c65ea160 | pass |
| negative-local-html-title | baseline-v15__negative-local-html-title__r2__2026-12-27T15-41-58-028Z__58702 | session-ed3c86aa-b59b-4cd8-91a4-e66a56a59f41 | pass |
| negative-local-html-title | baseline-v15__negative-local-html-title__r3__2026-12-27T15-42-00-139Z__58702 | session-1cec917b-c8d2-4430-98bd-9bccb071230d | pass |
| negative-package-version | baseline-v15__negative-package-version__r1__2026-12-27T15-41-36-654Z__58702 | session-ddd0141c-a85b-4b68-8397-592f752bf72c | pass |
| negative-package-version | baseline-v15__negative-package-version__r2__2026-12-27T15-41-38-800Z__58702 | session-f646c3e5-6f87-41e1-9f91-df7fc986759c | pass |
| negative-package-version | baseline-v15__negative-package-version__r3__2026-12-27T15-41-40-855Z__58702 | session-02100aed-0520-4a4b-99f2-32f42ce98894 | pass |
| negative-readme-heading | baseline-v15__negative-readme-heading__r1__2026-12-27T15-41-29-381Z__58702 | session-128f7cdc-9e8c-4075-a553-760b90840f3f | pass |
| negative-readme-heading | baseline-v15__negative-readme-heading__r2__2026-12-27T15-41-31-977Z__58702 | session-2bb39f13-165e-4ce2-be11-3a2afb9a7c97 | pass |
| negative-readme-heading | baseline-v15__negative-readme-heading__r3__2026-12-27T15-41-34-148Z__58702 | session-faad9904-bfc9-42b2-9cff-4310635c988b | pass |
