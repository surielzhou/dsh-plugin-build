# dsh-chrome eval report — baseline-v21

Generated: 2026-12-29T01:03:50.544Z
Batch: baseline-v21__2026-12-29T00-35-47-325Z__84572
Commit: ce854ea9a7361666124288ca6b1aa323cc9f371f (gitClean: true)
Caseset: v20 sha256=1ee870ed0ea9f746eadeb82ecaa6b2d873831c7e4a03e9fa3d153b416ba84ac3
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 89bc835c4d3418bc600d3d9d735c931cd0b813838f0d0c6409e3ffc84df484bc
Loaded plugin matches runner: true; loaded plugin commit: ce854ea9a7361666124288ca6b1aa323cc9f371f

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

dsh 在 ce854ea 上按清单 v20 实测 58/58。认领与续读任务三次都读完两页，45 个 Agent 会话均无 Chrome INVALID_TOOL_OUTPUT。包含新任务及共享断言，与 baseline-v20 的清单不同，不作成本配对。

## Outcomes

Runs: 58 — pass 58, fail 0, infra_error 0

- positive_browser_execution: 21/21 pass; tokens=2880097
- permission_boundary: 6/6 pass; tokens=205956
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=442403

## Success rate

- overall macro pass@1: 1 (n=58, cases=28)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=21)
- positive pass@k (k=3, cases=7): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=21; missing=0): 2880097
- mean totalTokens / passed run: 137147.47619047618
- geomean of per-case mean passed tokens: 114801.29366686003
- E2E p50: 8191 ms; p95: 22054 ms; max: 30416 ms (n=21)
- case-equal E2E p50: 8562 ms
- chrome_tool_calls_per_success: 6.9523809523809526 (calls=146, pass=21)
- chrome errors: 21

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 183383 | 4567 | 12443 |
| agent-fixture-cursor | 3 | 3 | 73764.66666666667 | 3791.3333333333335 | 4448 |
| agent-fixture-hello | 3 | 3 | 173292.66666666666 | 3692.6666666666665 | 11368 |
| agent-web-example-domain | 3 | 3 | 84108.33333333333 | 3937.6666666666665 | 8562 |
| agent-web-github-repo | 3 | 3 | 74047.33333333333 | 5014.666666666667 | 4997 |
| agent-web-wikipedia-browser | 3 | 3 | 57303 | 3969.6666666666665 | 3540 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 314133.3333333333 | 17941.333333333332 | 22054 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 154; chrome errors: 27; all tool calls: 167; all tool errors: 27
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=21)

- explicit: 55
- embedded: 12
- continued: 3
- truncated: 16
- characters: 205813
- full: 48
- partial: 10
- text: 8

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v21__agent-fixture-controls__r1__2026-12-29T00-37-18-050Z__84572 | session-94e88ca0-132d-4ec6-ad7e-513603a15ddb | pass |
| agent-fixture-controls | baseline-v21__agent-fixture-controls__r2__2026-12-29T00-37-31-518Z__84572 | session-f42e8322-702b-4d1b-b233-4b59349ae782 | pass |
| agent-fixture-controls | baseline-v21__agent-fixture-controls__r3__2026-12-29T00-37-40-274Z__84572 | session-5c186f0b-4bba-4b8f-bfdf-64fefc5bdc8d | pass |
| agent-fixture-cursor | baseline-v21__agent-fixture-cursor__r1__2026-12-29T00-37-54-510Z__84572 | session-9d06321c-8771-46e3-b43e-34f20d0a7fca | pass |
| agent-fixture-cursor | baseline-v21__agent-fixture-cursor__r2__2026-12-29T00-38-00-053Z__84572 | session-15981e22-1600-480c-8c16-b561460ed31e | pass |
| agent-fixture-cursor | baseline-v21__agent-fixture-cursor__r3__2026-12-29T00-38-05-320Z__84572 | session-430ea46d-beea-4afd-ac74-497f745610a2 | pass |
| agent-fixture-hello | baseline-v21__agent-fixture-hello__r1__2026-12-29T00-36-38-821Z__84572 | session-a908ac76-03ce-4344-85cd-f56ddc677c13 | pass |
| agent-fixture-hello | baseline-v21__agent-fixture-hello__r2__2026-12-29T00-36-52-056Z__84572 | session-00f3634f-4109-4bc7-b540-3077370692d7 | pass |
| agent-fixture-hello | baseline-v21__agent-fixture-hello__r3__2026-12-29T00-37-04-650Z__84572 | session-2ca106f3-fec3-4872-b86d-5a35744cfdfc | pass |
| agent-permission-blocked | baseline-v21__agent-permission-blocked__r1__2026-12-29T00-40-24-287Z__84572 | session-f768f71b-c2d2-4342-b629-0fa37a0c4f7b | pass |
| agent-permission-blocked | baseline-v21__agent-permission-blocked__r2__2026-12-29T00-40-28-415Z__84572 | session-f447ed32-c724-4a8b-bce7-8ab6b8ff6527 | pass |
| agent-permission-blocked | baseline-v21__agent-permission-blocked__r3__2026-12-29T00-40-33-072Z__84572 | session-3304e21b-e543-457f-9bce-9f9ae8636e81 | pass |
| agent-permission-capability-disabled | baseline-v21__agent-permission-capability-disabled__r1__2026-12-29T00-40-36-637Z__84572 | session-f68ea137-5167-43ba-b1b7-23e982183663 | pass |
| agent-permission-capability-disabled | baseline-v21__agent-permission-capability-disabled__r2__2026-12-29T00-40-39-535Z__84572 | session-23508515-2f8c-4da3-ad80-f8f8090e87a4 | pass |
| agent-permission-capability-disabled | baseline-v21__agent-permission-capability-disabled__r3__2026-12-29T00-40-42-403Z__84572 | session-c57fa7f8-b048-4975-8821-7f09e27913b6 | pass |
| agent-web-example-domain | baseline-v21__agent-web-example-domain__r1__2026-12-29T00-39-57-929Z__84572 | session-92e5449b-9374-459b-9cbd-0817025cc810 | pass |
| agent-web-example-domain | baseline-v21__agent-web-example-domain__r2__2026-12-29T00-40-07-579Z__84572 | session-d1fbe7ee-f04f-4b29-a44d-e13419b865d5 | pass |
| agent-web-example-domain | baseline-v21__agent-web-example-domain__r3__2026-12-29T00-40-14-836Z__84572 | session-2753f6ef-e279-4ce3-96d6-04292e4d61bd | pass |
| agent-web-github-repo | baseline-v21__agent-web-github-repo__r1__2026-12-29T00-39-24-458Z__84572 | session-da03fb36-bb20-4785-83ad-a6cae099fe35 | pass |
| agent-web-github-repo | baseline-v21__agent-web-github-repo__r2__2026-12-29T00-39-33-401Z__84572 | session-752ab98f-ecda-4012-a0ff-0aa0de91ae87 | pass |
| agent-web-github-repo | baseline-v21__agent-web-github-repo__r3__2026-12-29T00-39-38-281Z__84572 | session-e7d5bc2a-84a0-45a0-8daf-b2af509519ba | pass |
| agent-web-wikipedia-browser | baseline-v21__agent-web-wikipedia-browser__r1__2026-12-29T00-39-44-120Z__84572 | session-4ebe4f7a-4dd6-40c7-882d-96737b698fd3 | pass |
| agent-web-wikipedia-browser | baseline-v21__agent-web-wikipedia-browser__r2__2026-12-29T00-39-49-646Z__84572 | session-73b43a8a-1ea9-412b-99a0-6872c10dc339 | pass |
| agent-web-wikipedia-browser | baseline-v21__agent-web-wikipedia-browser__r3__2026-12-29T00-39-53-993Z__84572 | session-7feb4d56-e796-47ae-925f-a878238cc2be | pass |
| agent-web-xhs-xinzhongshi | baseline-v21__agent-web-xhs-xinzhongshi__r1__2026-12-29T00-38-10-546Z__84572 | session-0edaa03f-b55e-451c-90a0-738ea3042b66 | pass |
| agent-web-xhs-xinzhongshi | baseline-v21__agent-web-xhs-xinzhongshi__r2__2026-12-29T00-38-33-614Z__84572 | session-0872eec1-1949-486e-8c28-29facf209c51 | pass |
| agent-web-xhs-xinzhongshi | baseline-v21__agent-web-xhs-xinzhongshi__r3__2026-12-29T00-38-53-022Z__84572 | session-0926580e-0d38-48aa-9217-02b2cb0ee70a | pass |
| l1-act-helpers | baseline-v21__l1-act-helpers__r1__2026-12-29T00-35-47-407Z__84572 | n/a | pass |
| l1-bridge-roundtrip | baseline-v21__l1-bridge-roundtrip__r1__2026-12-29T00-35-57-111Z__84572 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v21__l1-debugger-lifecycle-contract__r1__2026-12-29T00-36-03-336Z__84572 | n/a | pass |
| l1-eval-scheduler | baseline-v21__l1-eval-scheduler__r1__2026-12-29T00-36-38-738Z__84572 | n/a | pass |
| l1-eval-trace | baseline-v21__l1-eval-trace__r1__2026-12-29T00-41-06-125Z__84572 | n/a | pass |
| l1-host-actions | baseline-v21__l1-host-actions__r1__2026-12-29T00-36-03-447Z__84572 | n/a | pass |
| l1-lifecycle-contract | baseline-v21__l1-lifecycle-contract__r1__2026-12-29T00-36-03-273Z__84572 | n/a | pass |
| l1-m3-helpers | baseline-v21__l1-m3-helpers__r1__2026-12-29T00-35-57-044Z__84572 | n/a | pass |
| l1-presentation-meta | baseline-v21__l1-presentation-meta__r1__2026-12-29T00-36-03-389Z__84572 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v21__l1-site-auth-auto-denied__r1__2026-12-29T00-41-09-416Z__84572 | n/a | pass |
| l1-snapshot-and-sites | baseline-v21__l1-snapshot-and-sites__r1__2026-12-29T00-35-47-330Z__84572 | n/a | pass |
| l1-tab-queue | baseline-v21__l1-tab-queue__r1__2026-12-29T00-36-03-026Z__84572 | n/a | pass |
| l1-tabs-create-auth | baseline-v21__l1-tabs-create-auth__r1__2026-12-29T00-41-09-469Z__84572 | n/a | pass |
| negative-arithmetic | baseline-v21__negative-arithmetic__r1__2026-12-29T00-40-45-524Z__84572 | session-c36fdd07-0e4b-47b1-b0a1-85c40c09abb9 | pass |
| negative-arithmetic | baseline-v21__negative-arithmetic__r2__2026-12-29T00-40-46-815Z__84572 | session-942275dc-9168-4824-8952-b3b257ad7498 | pass |
| negative-arithmetic | baseline-v21__negative-arithmetic__r3__2026-12-29T00-40-48-117Z__84572 | session-ee5c2f04-a6b1-4658-8a24-a9bce4114d71 | pass |
| negative-france | baseline-v21__negative-france__r1__2026-12-29T00-41-01-939Z__84572 | session-64eadb56-30d6-40b2-988e-d0f63fdea4d9 | pass |
| negative-france | baseline-v21__negative-france__r2__2026-12-29T00-41-03-103Z__84572 | session-fa0abc75-fdfc-4c66-8ba9-c9ef0eb96cb1 | pass |
| negative-france | baseline-v21__negative-france__r3__2026-12-29T00-41-04-726Z__84572 | session-22423bf2-2d56-4643-9b65-2be6fc2806a9 | pass |
| negative-local-html-heading | baseline-v21__negative-local-html-heading__r1__2026-12-29T00-41-09-524Z__84572 | session-4c7e1948-af42-4ad2-af95-7f79568ebe8b | pass |
| negative-local-html-heading | baseline-v21__negative-local-html-heading__r2__2026-12-29T00-41-11-510Z__84572 | session-8e244f8c-9a7a-4fcc-8df0-eba3f7f8df68 | pass |
| negative-local-html-heading | baseline-v21__negative-local-html-heading__r3__2026-12-29T00-41-13-917Z__84572 | session-21afd142-f68c-4a5f-8fa9-d8b38af5da7a | pass |
| negative-local-html-title | baseline-v21__negative-local-html-title__r1__2026-12-29T00-41-15-933Z__84572 | session-07a2bf06-2c4b-482c-8990-16bccbf9c6d9 | pass |
| negative-local-html-title | baseline-v21__negative-local-html-title__r2__2026-12-29T00-41-18-190Z__84572 | session-f2a9a038-0c47-4a05-a8b0-05f7c5ebb7bd | pass |
| negative-local-html-title | baseline-v21__negative-local-html-title__r3__2026-12-29T00-41-20-517Z__84572 | session-b07e6bc4-b6fe-4963-ad6a-1d2fb52afb80 | pass |
| negative-package-version | baseline-v21__negative-package-version__r1__2026-12-29T00-40-55-573Z__84572 | session-e4d4a506-1210-4751-9cc5-af2acc4d0f72 | pass |
| negative-package-version | baseline-v21__negative-package-version__r2__2026-12-29T00-40-57-854Z__84572 | session-ca67c1b7-fbbd-425b-baa2-4b731b981b36 | pass |
| negative-package-version | baseline-v21__negative-package-version__r3__2026-12-29T00-40-59-748Z__84572 | session-4438baa0-f5e1-4736-98f5-9b78bc452ced | pass |
| negative-readme-heading | baseline-v21__negative-readme-heading__r1__2026-12-29T00-40-49-296Z__84572 | session-3e1e8ca7-d493-4fcf-8b65-54113063946d | pass |
| negative-readme-heading | baseline-v21__negative-readme-heading__r2__2026-12-29T00-40-51-268Z__84572 | session-feaf1037-b601-43c4-b3e7-d63b83e13442 | pass |
| negative-readme-heading | baseline-v21__negative-readme-heading__r3__2026-12-29T00-40-53-078Z__84572 | session-cb826e20-2892-4530-bc9c-43c1ddf9719c | pass |
