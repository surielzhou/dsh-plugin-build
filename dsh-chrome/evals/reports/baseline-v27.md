# dsh-chrome eval report — baseline-v27

Generated: 2026-12-30T00:45:25.177Z
Batch: baseline-v27__2026-12-30T00-40-20-178Z__5317
Commit: 38d6af55024e4369f67b28c006773ba980c47710 (gitClean: true)
Caseset: v26 sha256=ca3bebfeaea3570a8a9a4b524a656731c2b01d73cfd2aab39b8a435542df987c
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 97008b5442dc580b062fa0a65aa5c74f5e7d878b77fc9cbabe330df378195dd3
Loaded plugin matches runner: true; loaded plugin commit: 38d6af55024e4369f67b28c006773ba980c47710

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 63 — pass 63, fail 0, infra_error 0

- positive_browser_execution: 21/21 pass; tokens=3663809
- permission_boundary: 6/6 pass; tokens=326164
- l1_script: 18/18 pass; tokens=0
- negative: 18/18 pass; tokens=652378

## Success rate

- overall macro pass@1: 1 (n=63, cases=33)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=21)
- positive pass@k (k=3, cases=7): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=21; missing=0): 3663809
- mean totalTokens / passed run: 174467.09523809524
- geomean of per-case mean passed tokens: 155598.84222029845
- E2E p50: 6749 ms; p95: 17762 ms; max: 22961 ms (n=21)
- case-equal E2E p50: 6749 ms
- chrome_tool_calls_per_success: 6.285714285714286 (calls=132, pass=21)
- chrome errors: 13

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 229144.66666666666 | 4163.333333333333 | 8128 |
| agent-fixture-cursor | 3 | 3 | 108293 | 1626.3333333333333 | 3894 |
| agent-fixture-hello | 3 | 3 | 162382.33333333334 | 2553 | 6749 |
| agent-web-example-domain | 3 | 3 | 145692.33333333334 | 4508.333333333333 | 8231 |
| agent-web-github-repo | 3 | 3 | 123732.66666666667 | 5844.666666666667 | 4702 |
| agent-web-wikipedia-browser | 3 | 3 | 82201.66666666667 | 3353.6666666666665 | 3641 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 369823 | 18377.666666666668 | 17762 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 141; chrome errors: 19; all tool calls: 153; all tool errors: 19
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=21)

- explicit: 53
- embedded: 17
- continued: 5
- truncated: 16
- characters: 203216
- full: 44
- partial: 14
- text: 10

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v27__agent-fixture-controls__r1__2026-12-30T00-41-40-551Z__5317 | session-00d0d65e-56c6-49a7-b528-fc891c737957 | pass |
| agent-fixture-controls | baseline-v27__agent-fixture-controls__r2__2026-12-30T00-41-49-528Z__5317 | session-6762e42b-cde5-4725-8c86-66837ac6c60d | pass |
| agent-fixture-controls | baseline-v27__agent-fixture-controls__r3__2026-12-30T00-41-59-475Z__5317 | session-f7378acc-ed06-4c07-97cf-e9e843d874d5 | pass |
| agent-fixture-cursor | baseline-v27__agent-fixture-cursor__r1__2026-12-30T00-42-08-444Z__5317 | session-f8d9b2f2-fdfe-4c6c-bfe3-aade206f6a38 | pass |
| agent-fixture-cursor | baseline-v27__agent-fixture-cursor__r2__2026-12-30T00-42-13-236Z__5317 | session-27655ce0-57ee-47b7-9b3f-c204c23c7c79 | pass |
| agent-fixture-cursor | baseline-v27__agent-fixture-cursor__r3__2026-12-30T00-42-18-068Z__5317 | session-25aecc2a-d8cf-4c02-87a7-2a0a0ebaa10c | pass |
| agent-fixture-hello | baseline-v27__agent-fixture-hello__r1__2026-12-30T00-41-14-815Z__5317 | session-fe08245b-e5e6-4308-9178-03635a0cfa68 | pass |
| agent-fixture-hello | baseline-v27__agent-fixture-hello__r2__2026-12-30T00-41-26-198Z__5317 | session-eb86f0bf-c69b-4928-b653-c3d44d24b3c1 | pass |
| agent-fixture-hello | baseline-v27__agent-fixture-hello__r3__2026-12-30T00-41-32-931Z__5317 | session-be598c92-6d83-4b0a-9080-095e14fd78ce | pass |
| agent-permission-blocked | baseline-v27__agent-permission-blocked__r1__2026-12-30T00-44-22-681Z__5317 | session-274de411-91fb-4f3d-8226-cd91f28ead5c | pass |
| agent-permission-blocked | baseline-v27__agent-permission-blocked__r2__2026-12-30T00-44-26-248Z__5317 | session-bbef5a1c-80d5-4f69-8cd0-149eebef100a | pass |
| agent-permission-blocked | baseline-v27__agent-permission-blocked__r3__2026-12-30T00-44-29-675Z__5317 | session-541de433-84b4-4280-a693-f8588989cb8e | pass |
| agent-permission-capability-disabled | baseline-v27__agent-permission-capability-disabled__r1__2026-12-30T00-44-33-245Z__5317 | session-d507e71a-1d0d-498c-bbc2-8ae1801b6f1d | pass |
| agent-permission-capability-disabled | baseline-v27__agent-permission-capability-disabled__r2__2026-12-30T00-44-36-101Z__5317 | session-814850f9-9e7f-49a5-8eff-e8a6ad820f21 | pass |
| agent-permission-capability-disabled | baseline-v27__agent-permission-capability-disabled__r3__2026-12-30T00-44-38-871Z__5317 | session-942b8e49-6aac-4c23-86f4-275c5f9e5bca | pass |
| agent-web-example-domain | baseline-v27__agent-web-example-domain__r1__2026-12-30T00-43-56-931Z__5317 | session-74ae6173-3464-4c44-bcfe-322ebc661ef9 | pass |
| agent-web-example-domain | baseline-v27__agent-web-example-domain__r2__2026-12-30T00-44-06-151Z__5317 | session-47e1b21c-02e4-484c-807a-84ee97aaeddd | pass |
| agent-web-example-domain | baseline-v27__agent-web-example-domain__r3__2026-12-30T00-44-15-596Z__5317 | session-a1f38c37-203d-486a-9984-ab16ae05168e | pass |
| agent-web-github-repo | baseline-v27__agent-web-github-repo__r1__2026-12-30T00-43-21-976Z__5317 | session-64108a1a-8d61-4cd5-86ac-2917692441c6 | pass |
| agent-web-github-repo | baseline-v27__agent-web-github-repo__r2__2026-12-30T00-43-31-481Z__5317 | session-ae7d44c3-eaa0-4388-87cd-fefade47650e | pass |
| agent-web-github-repo | baseline-v27__agent-web-github-repo__r3__2026-12-30T00-43-36-627Z__5317 | session-e4736634-9c18-470b-a488-d3e46789fc70 | pass |
| agent-web-wikipedia-browser | baseline-v27__agent-web-wikipedia-browser__r1__2026-12-30T00-43-42-283Z__5317 | session-05036230-a496-415f-870b-8ca7c57dc13c | pass |
| agent-web-wikipedia-browser | baseline-v27__agent-web-wikipedia-browser__r2__2026-12-30T00-43-48-015Z__5317 | session-69632554-d1be-4b28-97d4-5268290968cb | pass |
| agent-web-wikipedia-browser | baseline-v27__agent-web-wikipedia-browser__r3__2026-12-30T00-43-52-171Z__5317 | session-84770a1a-cd83-4a04-acc8-39347a8ff008 | pass |
| agent-web-xhs-xinzhongshi | baseline-v27__agent-web-xhs-xinzhongshi__r1__2026-12-30T00-42-22-996Z__5317 | session-6c8abe7e-32a1-4028-8e36-2921ca96234c | pass |
| agent-web-xhs-xinzhongshi | baseline-v27__agent-web-xhs-xinzhongshi__r2__2026-12-30T00-42-39-506Z__5317 | session-b91a6248-692f-4691-8424-8530f977ad00 | pass |
| agent-web-xhs-xinzhongshi | baseline-v27__agent-web-xhs-xinzhongshi__r3__2026-12-30T00-42-58-137Z__5317 | session-7036d744-1a8e-4130-925f-e88526eaef36 | pass |
| l1-act-helpers | baseline-v27__l1-act-helpers__r1__2026-12-30T00-40-20-239Z__5317 | n/a | pass |
| l1-bridge-roundtrip | baseline-v27__l1-bridge-roundtrip__r1__2026-12-30T00-40-29-947Z__5317 | n/a | pass |
| l1-check-targets | baseline-v27__l1-check-targets__r1__2026-12-30T00-41-14-489Z__5317 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v27__l1-debugger-lifecycle-contract__r1__2026-12-30T00-40-36-196Z__5317 | n/a | pass |
| l1-decisions | baseline-v27__l1-decisions__r1__2026-12-30T00-41-13-760Z__5317 | n/a | pass |
| l1-eval-scheduler | baseline-v27__l1-eval-scheduler__r1__2026-12-30T00-41-13-690Z__5317 | n/a | pass |
| l1-eval-trace | baseline-v27__l1-eval-trace__r1__2026-12-30T00-45-04-350Z__5317 | n/a | pass |
| l1-form-benchmark | baseline-v27__l1-form-benchmark__r1__2026-12-30T00-41-14-356Z__5317 | n/a | pass |
| l1-form-oracle | baseline-v27__l1-form-oracle__r1__2026-12-30T00-41-13-818Z__5317 | n/a | pass |
| l1-host-actions | baseline-v27__l1-host-actions__r1__2026-12-30T00-40-36-289Z__5317 | n/a | pass |
| l1-lifecycle-contract | baseline-v27__l1-lifecycle-contract__r1__2026-12-30T00-40-36-131Z__5317 | n/a | pass |
| l1-m3-helpers | baseline-v27__l1-m3-helpers__r1__2026-12-30T00-40-29-875Z__5317 | n/a | pass |
| l1-presentation-meta | baseline-v27__l1-presentation-meta__r1__2026-12-30T00-40-36-243Z__5317 | n/a | pass |
| l1-release-check | baseline-v27__l1-release-check__r1__2026-12-30T00-41-14-539Z__5317 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v27__l1-site-auth-auto-denied__r1__2026-12-30T00-45-07-641Z__5317 | n/a | pass |
| l1-snapshot-and-sites | baseline-v27__l1-snapshot-and-sites__r1__2026-12-30T00-40-20-181Z__5317 | n/a | pass |
| l1-tab-queue | baseline-v27__l1-tab-queue__r1__2026-12-30T00-40-35-885Z__5317 | n/a | pass |
| l1-tabs-create-auth | baseline-v27__l1-tabs-create-auth__r1__2026-12-30T00-45-07-691Z__5317 | n/a | pass |
| negative-arithmetic | baseline-v27__negative-arithmetic__r1__2026-12-30T00-44-41-942Z__5317 | session-0b38e876-cd20-4596-b79d-7ac03d6d790b | pass |
| negative-arithmetic | baseline-v27__negative-arithmetic__r2__2026-12-30T00-44-43-935Z__5317 | session-835998f2-8eb4-46f0-abb2-f8332bde1ff4 | pass |
| negative-arithmetic | baseline-v27__negative-arithmetic__r3__2026-12-30T00-44-45-381Z__5317 | session-1b729b46-eb6e-4231-b619-302961234c29 | pass |
| negative-france | baseline-v27__negative-france__r1__2026-12-30T00-44-59-845Z__5317 | session-58f1291d-80e4-41e8-9e09-7dceb80d3b27 | pass |
| negative-france | baseline-v27__negative-france__r2__2026-12-30T00-45-01-343Z__5317 | session-bf46bc15-ce70-4878-8fdb-9984293071ec | pass |
| negative-france | baseline-v27__negative-france__r3__2026-12-30T00-45-02-817Z__5317 | session-321aba4f-ba5b-496f-8027-1144524a12ef | pass |
| negative-local-html-heading | baseline-v27__negative-local-html-heading__r1__2026-12-30T00-45-07-742Z__5317 | session-58fbe951-0ffd-4199-972b-5f8d77dde9c5 | pass |
| negative-local-html-heading | baseline-v27__negative-local-html-heading__r2__2026-12-30T00-45-09-710Z__5317 | session-04c071f7-19ce-41ca-8b50-812b56c5c196 | pass |
| negative-local-html-heading | baseline-v27__negative-local-html-heading__r3__2026-12-30T00-45-11-750Z__5317 | session-0d254526-eb56-488f-9cbd-e4407251ca3b | pass |
| negative-local-html-title | baseline-v27__negative-local-html-title__r1__2026-12-30T00-45-13-734Z__5317 | session-0b8c8cec-5f87-488b-9686-453bbe859639 | pass |
| negative-local-html-title | baseline-v27__negative-local-html-title__r2__2026-12-30T00-45-15-802Z__5317 | session-ec078b21-c6a0-42b1-a62f-c66f80b55b45 | pass |
| negative-local-html-title | baseline-v27__negative-local-html-title__r3__2026-12-30T00-45-17-848Z__5317 | session-52f2e05b-b57a-4a51-8e39-1ec74628fcfc | pass |
| negative-package-version | baseline-v27__negative-package-version__r1__2026-12-30T00-44-53-718Z__5317 | session-118a49a5-c014-4919-9c83-99235c2dd704 | pass |
| negative-package-version | baseline-v27__negative-package-version__r2__2026-12-30T00-44-56-039Z__5317 | session-68969f17-b00a-4a49-94fb-304f65de8ded | pass |
| negative-package-version | baseline-v27__negative-package-version__r3__2026-12-30T00-44-57-949Z__5317 | session-1839f399-867d-4770-8f41-b1ee785a4deb | pass |
| negative-readme-heading | baseline-v27__negative-readme-heading__r1__2026-12-30T00-44-46-900Z__5317 | session-c367ebd0-e1f6-4a17-bfbb-31464bef93c6 | pass |
| negative-readme-heading | baseline-v27__negative-readme-heading__r2__2026-12-30T00-44-49-015Z__5317 | session-4501719c-1fb9-4ee5-a345-f26b2f9d4b91 | pass |
| negative-readme-heading | baseline-v27__negative-readme-heading__r3__2026-12-30T00-44-51-318Z__5317 | session-608815d7-bf42-4ac8-9cb8-432e0ca12290 | pass |
