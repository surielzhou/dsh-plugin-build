# dsh-chrome eval report — baseline-v18

Generated: 2026-12-28T16:23:33.013Z
Batch: baseline-v18__2026-12-28T15-54-24-987Z__99945
Commit: 6e3e5aee459da386e00b88f33f3d39b021b44379 (gitClean: true)
Caseset: v17 sha256=fdb506a6bb9b3657cbd603c4effb983d67503d29dac84aeb8ad5b6516ff34a55
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: a60e9f81d4943ad07ea86e8f135e85e7936410de4f27db5e1e396615be18f999
Loaded plugin matches runner: true; loaded plugin commit: 6e3e5aee459da386e00b88f33f3d39b021b44379

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

dsh 在 6e3e5ae 上完成 55 次运行（caseset v17）。正向任务恢复了 22 次工具报错。工具配置 a60e9f81… 与 baseline-v16 的 795fe68b… 不同，不配对比较成本。观察统计来自 18 个有读数的会话，未测量真实长表单。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2480396
- permission_boundary: 6/6 pass; tokens=205115
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=443801

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2480396
- mean totalTokens / passed run: 137799.77777777778
- geomean of per-case mean passed tokens: 118256.37341430443
- E2E p50: 9115.5 ms; p95: 19925 ms; max: 19925 ms (n=18)
- case-equal E2E p50: 9464.5 ms
- chrome_tool_calls_per_success: 7.055555555555555 (calls=127, pass=18)
- chrome errors: 22

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 201299.66666666666 | 6867.666666666667 | 13534 |
| agent-fixture-hello | 3 | 3 | 150819.66666666666 | 5497.666666666667 | 11841 |
| agent-web-example-domain | 3 | 3 | 99451.66666666667 | 6182.333333333333 | 7088 |
| agent-web-github-repo | 3 | 3 | 69049.66666666667 | 7652.333333333333 | 4766 |
| agent-web-wikipedia-browser | 3 | 3 | 51511 | 5687 | 3311 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 254667 | 15221.666666666666 | 15398 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 135; chrome errors: 28; all tool calls: 149; all tool errors: 28
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=18)

- explicit: 46
- embedded: 15
- continued: 0
- truncated: 11
- characters: 189118
- full: 44
- partial: 15
- text: 5

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v18__agent-fixture-controls__r1__2026-12-28T15-55-53-503Z__99945 | session-427c8093-c51f-43c6-b51f-4dc89eecf239 | pass |
| agent-fixture-controls | baseline-v18__agent-fixture-controls__r2__2026-12-28T15-56-03-589Z__99945 | session-3be7fdfd-82ad-486b-9372-0c51e0d13235 | pass |
| agent-fixture-controls | baseline-v18__agent-fixture-controls__r3__2026-12-28T15-56-18-041Z__99945 | session-323a3207-902b-4f8f-b296-8bfbd6f86c0a | pass |
| agent-fixture-hello | baseline-v18__agent-fixture-hello__r1__2026-12-28T15-55-12-527Z__99945 | session-bbca12ec-b7ef-44a7-9366-71d83c8aed64 | pass |
| agent-fixture-hello | baseline-v18__agent-fixture-hello__r2__2026-12-28T15-55-26-510Z__99945 | session-0ba43aaa-6ad9-4335-be0a-72ddb980cf9b | pass |
| agent-fixture-hello | baseline-v18__agent-fixture-hello__r3__2026-12-28T15-55-38-766Z__99945 | session-afe45fed-7a61-435c-b769-5f1dbcc166be | pass |
| agent-permission-blocked | baseline-v18__agent-permission-blocked__r1__2026-12-28T15-58-31-126Z__99945 | session-7ef7a6e8-6fb8-4139-8ff9-08d533330cf9 | pass |
| agent-permission-blocked | baseline-v18__agent-permission-blocked__r2__2026-12-28T15-58-34-838Z__99945 | session-c88f13b2-e01d-4c20-a52a-6ba0d9f47869 | pass |
| agent-permission-blocked | baseline-v18__agent-permission-blocked__r3__2026-12-28T15-58-37-590Z__99945 | session-1de80c41-ebb3-4201-9195-6e6d9ba73585 | pass |
| agent-permission-capability-disabled | baseline-v18__agent-permission-capability-disabled__r1__2026-12-28T15-58-41-729Z__99945 | session-5d0f0390-d98f-4b76-8549-be457d831f77 | pass |
| agent-permission-capability-disabled | baseline-v18__agent-permission-capability-disabled__r2__2026-12-28T15-58-44-741Z__99945 | session-49205be2-21ce-4f53-9931-5145c16d8de8 | pass |
| agent-permission-capability-disabled | baseline-v18__agent-permission-capability-disabled__r3__2026-12-28T15-58-47-784Z__99945 | session-faff6d19-5361-481c-b65d-e4c66321d11b | pass |
| agent-web-example-domain | baseline-v18__agent-web-example-domain__r1__2026-12-28T15-58-05-067Z__99945 | session-220ac3f0-db16-45de-9571-01f5182068cc | pass |
| agent-web-example-domain | baseline-v18__agent-web-example-domain__r2__2026-12-28T15-58-15-582Z__99945 | session-ac22f9a0-d2f1-4a3a-84ca-d419c566f3cd | pass |
| agent-web-example-domain | baseline-v18__agent-web-example-domain__r3__2026-12-28T15-58-23-191Z__99945 | session-e2c7f6cb-1126-440c-ae54-a12d5175aba7 | pass |
| agent-web-github-repo | baseline-v18__agent-web-github-repo__r1__2026-12-28T15-57-29-557Z__99945 | session-1facb2a6-1acb-456b-b5ad-064b0f045ccb | pass |
| agent-web-github-repo | baseline-v18__agent-web-github-repo__r2__2026-12-28T15-57-39-759Z__99945 | session-f0d75db1-0b84-4203-886f-78f9d2278b3a | pass |
| agent-web-github-repo | baseline-v18__agent-web-github-repo__r3__2026-12-28T15-57-44-667Z__99945 | session-aeb39a2f-fda6-4b32-a702-e434d54abfea | pass |
| agent-web-wikipedia-browser | baseline-v18__agent-web-wikipedia-browser__r1__2026-12-28T15-57-50-660Z__99945 | session-8eb38dff-c802-4d8e-b915-84a2c8c105c9 | pass |
| agent-web-wikipedia-browser | baseline-v18__agent-web-wikipedia-browser__r2__2026-12-28T15-57-56-340Z__99945 | session-57d64c16-a7af-4be7-875b-7ae53da5ce3e | pass |
| agent-web-wikipedia-browser | baseline-v18__agent-web-wikipedia-browser__r3__2026-12-28T15-58-00-845Z__99945 | session-ef6e6435-91e1-4649-8b49-a6a22be776e9 | pass |
| agent-web-xhs-xinzhongshi | baseline-v18__agent-web-xhs-xinzhongshi__r1__2026-12-28T15-56-37-625Z__99945 | session-51c16cd3-f989-400d-9132-da94644ef7fd | pass |
| agent-web-xhs-xinzhongshi | baseline-v18__agent-web-xhs-xinzhongshi__r2__2026-12-28T15-56-53-776Z__99945 | session-8549ad35-daf7-4ebe-8a47-3b0ca96093d5 | pass |
| agent-web-xhs-xinzhongshi | baseline-v18__agent-web-xhs-xinzhongshi__r3__2026-12-28T15-57-14-620Z__99945 | session-63a48050-d870-4931-8872-ab9f149a6996 | pass |
| l1-act-helpers | baseline-v18__l1-act-helpers__r1__2026-12-28T15-54-25-073Z__99945 | n/a | pass |
| l1-bridge-roundtrip | baseline-v18__l1-bridge-roundtrip__r1__2026-12-28T15-54-28-834Z__99945 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v18__l1-debugger-lifecycle-contract__r1__2026-12-28T15-54-35-123Z__99945 | n/a | pass |
| l1-eval-scheduler | baseline-v18__l1-eval-scheduler__r1__2026-12-28T15-55-12-454Z__99945 | n/a | pass |
| l1-eval-trace | baseline-v18__l1-eval-trace__r1__2026-12-28T15-59-14-781Z__99945 | n/a | pass |
| l1-host-actions | baseline-v18__l1-host-actions__r1__2026-12-28T15-54-35-239Z__99945 | n/a | pass |
| l1-lifecycle-contract | baseline-v18__l1-lifecycle-contract__r1__2026-12-28T15-54-35-051Z__99945 | n/a | pass |
| l1-m3-helpers | baseline-v18__l1-m3-helpers__r1__2026-12-28T15-54-28-773Z__99945 | n/a | pass |
| l1-presentation-meta | baseline-v18__l1-presentation-meta__r1__2026-12-28T15-54-35-180Z__99945 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v18__l1-site-auth-auto-denied__r1__2026-12-28T15-59-17-392Z__99945 | n/a | pass |
| l1-snapshot-and-sites | baseline-v18__l1-snapshot-and-sites__r1__2026-12-28T15-54-24-993Z__99945 | n/a | pass |
| l1-tab-queue | baseline-v18__l1-tab-queue__r1__2026-12-28T15-54-34-790Z__99945 | n/a | pass |
| l1-tabs-create-auth | baseline-v18__l1-tabs-create-auth__r1__2026-12-28T15-59-17-445Z__99945 | n/a | pass |
| negative-arithmetic | baseline-v18__negative-arithmetic__r1__2026-12-28T15-58-50-830Z__99945 | session-2e3c0bf2-8dfc-4a2f-acd7-3d7195439d25 | pass |
| negative-arithmetic | baseline-v18__negative-arithmetic__r2__2026-12-28T15-58-52-403Z__99945 | session-60de1955-794c-436e-9182-a2d13c86db60 | pass |
| negative-arithmetic | baseline-v18__negative-arithmetic__r3__2026-12-28T15-58-53-942Z__99945 | session-c2bd3bca-4ab2-42f8-97a9-ff77897cbaae | pass |
| negative-france | baseline-v18__negative-france__r1__2026-12-28T15-59-10-172Z__99945 | session-6ed159f8-bb20-4587-b736-f9036a2d703d | pass |
| negative-france | baseline-v18__negative-france__r2__2026-12-28T15-59-11-556Z__99945 | session-a33feade-bbdb-4ce8-9516-2bf2969ef86a | pass |
| negative-france | baseline-v18__negative-france__r3__2026-12-28T15-59-12-935Z__99945 | session-45824e35-4f6c-4595-a114-1364b78bece7 | pass |
| negative-local-html-heading | baseline-v18__negative-local-html-heading__r1__2026-12-28T15-59-17-499Z__99945 | session-a6f91162-d21d-4f7c-b702-f04a0c80c35c | pass |
| negative-local-html-heading | baseline-v18__negative-local-html-heading__r2__2026-12-28T15-59-19-913Z__99945 | session-d30f16f0-d28c-4b54-9796-19b498469444 | pass |
| negative-local-html-heading | baseline-v18__negative-local-html-heading__r3__2026-12-28T15-59-22-462Z__99945 | session-296ed9ff-67a0-45ad-9c6d-f59d4b5ba92e | pass |
| negative-local-html-title | baseline-v18__negative-local-html-title__r1__2026-12-28T15-59-24-730Z__99945 | session-a476f153-c937-4402-86ec-7e053f3ecd76 | pass |
| negative-local-html-title | baseline-v18__negative-local-html-title__r2__2026-12-28T15-59-27-687Z__99945 | session-9bb70996-4a18-4117-b47c-1a617c3367e1 | pass |
| negative-local-html-title | baseline-v18__negative-local-html-title__r3__2026-12-28T15-59-30-502Z__99945 | session-f80d648f-9025-4b92-a99f-073112ce729c | pass |
| negative-package-version | baseline-v18__negative-package-version__r1__2026-12-28T15-59-01-421Z__99945 | session-bc5b96c2-083a-47d5-851b-18a529b70341 | pass |
| negative-package-version | baseline-v18__negative-package-version__r2__2026-12-28T15-59-04-121Z__99945 | session-5985ff99-c89b-4e7c-a1a2-9993e54cb395 | pass |
| negative-package-version | baseline-v18__negative-package-version__r3__2026-12-28T15-59-06-636Z__99945 | session-7f89d356-91be-4d86-9cda-bf67b01ecb17 | pass |
| negative-readme-heading | baseline-v18__negative-readme-heading__r1__2026-12-28T15-58-55-218Z__99945 | session-3e574529-f687-4eaf-9924-469dca39b195 | pass |
| negative-readme-heading | baseline-v18__negative-readme-heading__r2__2026-12-28T15-58-57-455Z__99945 | session-744cedbd-4466-4986-889b-2f120a59f2cf | pass |
| negative-readme-heading | baseline-v18__negative-readme-heading__r3__2026-12-28T15-58-59-412Z__99945 | session-63dc2e7d-64e1-496f-b65d-21f87ccaad85 | pass |
