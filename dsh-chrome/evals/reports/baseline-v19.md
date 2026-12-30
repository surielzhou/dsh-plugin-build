# dsh-chrome eval report — baseline-v19

Generated: 2026-12-28T17:03:37.096Z
Batch: baseline-v19__2026-12-28T16-44-26-826Z__20758
Commit: c2b07a6bab6b09b62ed33aa798b194a989631420 (gitClean: true)
Caseset: v18 sha256=6465e65777bfa48dece4361dc72aae5c6834f97a86fdaea271a54a35d9bd5ba5
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 89bc835c4d3418bc600d3d9d735c931cd0b813838f0d0c6409e3ffc84df484bc
Loaded plugin matches runner: true; loaded plugin commit: c2b07a6bab6b09b62ed33aa798b194a989631420

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

本批次未接受。dsh 在 c2b07a6 上使用清单 v18，53/55 通过。agent-web-github-repo 的 r1、r3 以游标续读结束，旧版 trace 清空了正文证据（#90）。保留原始结果，离线重算不替代新批次。

## Outcomes

Runs: 55 — pass 53, fail 2, infra_error 0

- positive_browser_execution: 16/18 pass; tokens=2989909
- permission_boundary: 6/6 pass; tokens=205730
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=442560

## Success rate

- overall macro pass@1: 0.9753086419753086 (n=55, cases=27)
- overall micro pass@1: 0.9636363636363636
- positive macro pass@1: 0.888888888888889 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 0.8333333333333334

## Positive browser execution

- totalTokens (token-valid passed runs, n=16; missing=0): 2759801
- mean totalTokens / passed run: 172487.5625
- geomean of per-case mean passed tokens: 140128.69320767804
- E2E p50: 9422.5 ms; p95: 28514 ms; max: 28514 ms (n=18)
- case-equal E2E p50: 10428 ms
- chrome_tool_calls_per_success: 9.3125 (calls=149, pass=16)
- chrome errors: 28

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 213972 | 7636 | 14966 |
| agent-fixture-hello | 3 | 3 | 159525.66666666666 | 6011 | 11782 |
| agent-web-example-domain | 3 | 3 | 89603.66666666667 | 6190.333333333333 | 9074 |
| agent-web-github-repo | 3 | 1 | 111425 | 5827 | 7763 |
| agent-web-wikipedia-browser | 3 | 3 | 62132.666666666664 | 5599.333333333333 | 3639 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 357558 | 20107.333333333332 | 21340 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 157; chrome errors: 34; all tool calls: 170; all tool errors: 34
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=18)

- explicit: 50
- embedded: 21
- continued: 3
- truncated: 16
- characters: 217268
- full: 49
- partial: 17
- text: 5

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v19__agent-fixture-controls__r1__2026-12-28T16-45-53-704Z__20758 | session-9a3cc3ae-2baa-44cf-8353-1a782b7e796e | pass |
| agent-fixture-controls | baseline-v19__agent-fixture-controls__r2__2026-12-28T16-46-07-627Z__20758 | session-0f53cbc8-a436-4e56-b18a-a7985cb3788d | pass |
| agent-fixture-controls | baseline-v19__agent-fixture-controls__r3__2026-12-28T16-46-23-358Z__20758 | session-0db7a4e2-0a2a-46bf-a563-0e50ecf83f29 | pass |
| agent-fixture-hello | baseline-v19__agent-fixture-hello__r1__2026-12-28T16-45-16-467Z__20758 | session-169237a4-0322-4d20-9c9c-6183e1ae8dd3 | pass |
| agent-fixture-hello | baseline-v19__agent-fixture-hello__r2__2026-12-28T16-45-32-511Z__20758 | session-c5233ef5-281b-44df-b09b-9c65cf5852ac | pass |
| agent-fixture-hello | baseline-v19__agent-fixture-hello__r3__2026-12-28T16-45-45-137Z__20758 | session-40d52172-44f8-4b58-86f5-de28213f6eaa | pass |
| agent-permission-blocked | baseline-v19__agent-permission-blocked__r1__2026-12-28T16-48-55-708Z__20758 | session-7695e29d-cf4b-437b-af5b-6a75e65d8ab3 | pass |
| agent-permission-blocked | baseline-v19__agent-permission-blocked__r2__2026-12-28T16-48-59-733Z__20758 | session-eac16fae-e0d4-44e8-a47a-b8676911a01c | pass |
| agent-permission-blocked | baseline-v19__agent-permission-blocked__r3__2026-12-28T16-49-03-418Z__20758 | session-5cc3ed4c-dea9-4e0a-b2dd-f89603754036 | pass |
| agent-permission-capability-disabled | baseline-v19__agent-permission-capability-disabled__r1__2026-12-28T16-49-06-040Z__20758 | session-53dfa28c-cf64-4d82-adb4-66a085d3ce3f | pass |
| agent-permission-capability-disabled | baseline-v19__agent-permission-capability-disabled__r2__2026-12-28T16-49-09-112Z__20758 | session-81ff67df-b015-46b2-8080-a7d7896588be | pass |
| agent-permission-capability-disabled | baseline-v19__agent-permission-capability-disabled__r3__2026-12-28T16-49-12-168Z__20758 | session-4c71c8e2-7294-425a-9185-afc9f3084ef5 | pass |
| agent-web-example-domain | baseline-v19__agent-web-example-domain__r1__2026-12-28T16-48-28-427Z__20758 | session-e317b11d-76ce-4e30-bb14-06506dd8394c | pass |
| agent-web-example-domain | baseline-v19__agent-web-example-domain__r2__2026-12-28T16-48-35-384Z__20758 | session-be87549e-1991-45e8-b060-a667ed26f7f8 | pass |
| agent-web-example-domain | baseline-v19__agent-web-example-domain__r3__2026-12-28T16-48-45-176Z__20758 | session-a6fd5345-7e8b-4321-b171-5897b667591b | pass |
| agent-web-github-repo | baseline-v19__agent-web-github-repo__r1__2026-12-28T16-47-51-407Z__20758 | session-6f8a8d71-738e-4757-88df-ab1cf72b7854 | fail |
| agent-web-github-repo | baseline-v19__agent-web-github-repo__r2__2026-12-28T16-47-58-392Z__20758 | session-25c0ad32-6ab6-4f61-a237-d55afe6a218b | pass |
| agent-web-github-repo | baseline-v19__agent-web-github-repo__r3__2026-12-28T16-48-07-124Z__20758 | session-c51a0c12-4131-4511-9cc2-d6e4160ebe66 | fail |
| agent-web-wikipedia-browser | baseline-v19__agent-web-wikipedia-browser__r1__2026-12-28T16-48-14-567Z__20758 | session-a6d58289-5e18-4c81-8dfd-83a8c9cdab8f | pass |
| agent-web-wikipedia-browser | baseline-v19__agent-web-wikipedia-browser__r2__2026-12-28T16-48-18-793Z__20758 | session-af07c3d2-d1c8-478d-b4b3-f8d0cbc70af7 | pass |
| agent-web-wikipedia-browser | baseline-v19__agent-web-wikipedia-browser__r3__2026-12-28T16-48-23-172Z__20758 | session-52de2f0f-0426-4b41-843f-04bfa351ed9c | pass |
| agent-web-xhs-xinzhongshi | baseline-v19__agent-web-xhs-xinzhongshi__r1__2026-12-28T16-46-39-217Z__20758 | session-215d9cd4-8c2e-4bd3-a5c6-01d47a145379 | pass |
| agent-web-xhs-xinzhongshi | baseline-v19__agent-web-xhs-xinzhongshi__r2__2026-12-28T16-46-59-110Z__20758 | session-20ec4ed7-8bd0-4e00-b809-a6c9dd66b04c | pass |
| agent-web-xhs-xinzhongshi | baseline-v19__agent-web-xhs-xinzhongshi__r3__2026-12-28T16-47-21-720Z__20758 | session-399ace19-9f93-4325-b19a-7f4bb988f032 | pass |
| l1-act-helpers | baseline-v19__l1-act-helpers__r1__2026-12-28T16-44-26-887Z__20758 | n/a | pass |
| l1-bridge-roundtrip | baseline-v19__l1-bridge-roundtrip__r1__2026-12-28T16-44-35-493Z__20758 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v19__l1-debugger-lifecycle-contract__r1__2026-12-28T16-44-41-759Z__20758 | n/a | pass |
| l1-eval-scheduler | baseline-v19__l1-eval-scheduler__r1__2026-12-28T16-45-16-394Z__20758 | n/a | pass |
| l1-eval-trace | baseline-v19__l1-eval-trace__r1__2026-12-28T16-49-36-366Z__20758 | n/a | pass |
| l1-host-actions | baseline-v19__l1-host-actions__r1__2026-12-28T16-44-41-857Z__20758 | n/a | pass |
| l1-lifecycle-contract | baseline-v19__l1-lifecycle-contract__r1__2026-12-28T16-44-41-687Z__20758 | n/a | pass |
| l1-m3-helpers | baseline-v19__l1-m3-helpers__r1__2026-12-28T16-44-35-428Z__20758 | n/a | pass |
| l1-presentation-meta | baseline-v19__l1-presentation-meta__r1__2026-12-28T16-44-41-804Z__20758 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v19__l1-site-auth-auto-denied__r1__2026-12-28T16-49-39-221Z__20758 | n/a | pass |
| l1-snapshot-and-sites | baseline-v19__l1-snapshot-and-sites__r1__2026-12-28T16-44-26-829Z__20758 | n/a | pass |
| l1-tab-queue | baseline-v19__l1-tab-queue__r1__2026-12-28T16-44-41-432Z__20758 | n/a | pass |
| l1-tabs-create-auth | baseline-v19__l1-tabs-create-auth__r1__2026-12-28T16-49-39-267Z__20758 | n/a | pass |
| negative-arithmetic | baseline-v19__negative-arithmetic__r1__2026-12-28T16-49-15-390Z__20758 | session-9f69d49d-30c2-4303-9320-d5925d3a3def | pass |
| negative-arithmetic | baseline-v19__negative-arithmetic__r2__2026-12-28T16-49-16-689Z__20758 | session-eae12fdb-1287-4218-9df6-6429ed0afbe0 | pass |
| negative-arithmetic | baseline-v19__negative-arithmetic__r3__2026-12-28T16-49-18-025Z__20758 | session-521e1d4d-c2ac-4f89-afa4-c9dbdc855530 | pass |
| negative-france | baseline-v19__negative-france__r1__2026-12-28T16-49-32-151Z__20758 | session-65ae328c-762b-473b-a26a-d0556e133398 | pass |
| negative-france | baseline-v19__negative-france__r2__2026-12-28T16-49-33-660Z__20758 | session-7aec3166-f15b-4488-b788-1937b4b43464 | pass |
| negative-france | baseline-v19__negative-france__r3__2026-12-28T16-49-35-205Z__20758 | session-13f7a1c4-9350-4763-a14e-d9c2fff10386 | pass |
| negative-local-html-heading | baseline-v19__negative-local-html-heading__r1__2026-12-28T16-49-39-315Z__20758 | session-1a1107f6-a2c0-452f-bb34-4485021f2edb | pass |
| negative-local-html-heading | baseline-v19__negative-local-html-heading__r2__2026-12-28T16-49-41-653Z__20758 | session-54f1f739-bc9b-476b-b5a7-8928996ef6c1 | pass |
| negative-local-html-heading | baseline-v19__negative-local-html-heading__r3__2026-12-28T16-49-43-667Z__20758 | session-8dbeec6b-b703-42a7-b173-43dc75cedc8d | pass |
| negative-local-html-title | baseline-v19__negative-local-html-title__r1__2026-12-28T16-49-45-595Z__20758 | session-16027def-abbf-4710-b102-bd9950bc5d1d | pass |
| negative-local-html-title | baseline-v19__negative-local-html-title__r2__2026-12-28T16-49-47-557Z__20758 | session-24b4d367-a46a-4efb-8f4a-a2ef05106f14 | pass |
| negative-local-html-title | baseline-v19__negative-local-html-title__r3__2026-12-28T16-49-49-728Z__20758 | session-73723d48-95b2-49a2-a0c0-6e7b03be290b | pass |
| negative-package-version | baseline-v19__negative-package-version__r1__2026-12-28T16-49-26-199Z__20758 | session-6408dc89-0877-46fd-a29d-5ec3d0233f09 | pass |
| negative-package-version | baseline-v19__negative-package-version__r2__2026-12-28T16-49-28-008Z__20758 | session-7d186c67-3032-444f-b944-d0c3a76177e2 | pass |
| negative-package-version | baseline-v19__negative-package-version__r3__2026-12-28T16-49-30-267Z__20758 | session-080748c4-c6bc-42b3-8f6a-ed16aef8e9ab | pass |
| negative-readme-heading | baseline-v19__negative-readme-heading__r1__2026-12-28T16-49-19-250Z__20758 | session-a1ba1922-d97f-4d55-864c-673cfa92e532 | pass |
| negative-readme-heading | baseline-v19__negative-readme-heading__r2__2026-12-28T16-49-21-787Z__20758 | session-3e280131-f1a5-4475-9fe8-14c12316a57b | pass |
| negative-readme-heading | baseline-v19__negative-readme-heading__r3__2026-12-28T16-49-23-903Z__20758 | session-b7e577a3-1db5-4c04-a48b-c630a4fb2bd5 | pass |
