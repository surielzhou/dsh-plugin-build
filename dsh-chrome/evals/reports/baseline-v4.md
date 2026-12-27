# dsh-chrome eval report — baseline-v4

Generated: 2026-12-27T01:54:56.668Z
Batch: baseline-v4__2026-12-27T01-50-06-109Z__38112
Commit: 669bcc6bbf2a1648946f008aec1b8990c81cf7ec (gitClean: true)
Caseset: v2 sha256=961ddaedb90a9ce59fbe1deee41d8bd12340e94e508a70292f65828b9613da0b
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Loaded plugin matches runner: true; loaded plugin commit: 669bcc6bbf2a1648946f008aec1b8990c81cf7ec

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 53 — pass 53, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=3144580
- permission_boundary: 6/6 pass; tokens=285706
- l1_script: 11/11 pass; tokens=0
- negative: 18/18 pass; tokens=664250

## Success rate

- overall macro pass@1: 1 (n=53, cases=25)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (passed runs): 3144580
- mean totalTokens / passed run: 174698.88888888888
- geomean of per-case mean passed tokens: 157103.32351606354
- E2E p50: 8276 ms; p95: 25873 ms; max: 25873 ms (n=18)
- case-equal E2E p50: 8480 ms
- chrome_tool_calls_per_success: 6.222222222222222 (calls=112, pass=18)
- chrome errors: 1

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 174008.66666666666 | 2616.6666666666665 | 7109 |
| agent-fixture-hello | 3 | 3 | 181577.66666666666 | 2719 | 10401 |
| agent-web-example-domain | 3 | 3 | 155131 | 4261.666666666667 | 9851 |
| agent-web-github-repo | 3 | 3 | 106218.66666666667 | 3306.6666666666665 | 6202 |
| agent-web-wikipedia-browser | 3 | 3 | 82900 | 2601.3333333333335 | 5100 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 348357.3333333333 | 16069.333333333334 | 23562 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 119; chrome errors: 7; all tool calls: 131; all tool errors: 7
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v4__agent-fixture-controls__r1__2026-12-27T01-50-51-924Z__38112 | session-947567f8-8728-4428-9407-9700369b68cc | pass |
| agent-fixture-controls | baseline-v4__agent-fixture-controls__r2__2026-12-27T01-50-59-989Z__38112 | session-831fafdc-28e0-4373-a818-60055562bb71 | pass |
| agent-fixture-controls | baseline-v4__agent-fixture-controls__r3__2026-12-27T01-51-08-800Z__38112 | session-5729cd78-fdcd-4181-8510-8afbb19801ef | pass |
| agent-fixture-hello | baseline-v4__agent-fixture-hello__r1__2026-12-27T01-50-12-770Z__38112 | session-f5012ea0-6d90-4e07-9c91-64a58b297442 | pass |
| agent-fixture-hello | baseline-v4__agent-fixture-hello__r2__2026-12-27T01-50-30-122Z__38112 | session-f14329f2-aeef-4c17-8e83-83d27c5dc94d | pass |
| agent-fixture-hello | baseline-v4__agent-fixture-hello__r3__2026-12-27T01-50-41-692Z__38112 | session-bbc6fddb-2e11-4436-8032-33c2c652e30f | pass |
| agent-permission-blocked | baseline-v4__agent-permission-blocked__r1__2026-12-27T01-53-49-128Z__38112 | session-6cc5ade8-b8a3-4c80-b65f-ee69c34735bd | pass |
| agent-permission-blocked | baseline-v4__agent-permission-blocked__r2__2026-12-27T01-53-53-448Z__38112 | session-8fff75cc-7912-40f3-bdc2-1a9c101cad15 | pass |
| agent-permission-blocked | baseline-v4__agent-permission-blocked__r3__2026-12-27T01-53-57-192Z__38112 | session-ea6520c3-8edc-4ab9-8e41-0916b244c5d1 | pass |
| agent-permission-capability-disabled | baseline-v4__agent-permission-capability-disabled__r1__2026-12-27T01-54-00-327Z__38112 | session-d805b5e7-0650-417e-a459-fd88b28b2941 | pass |
| agent-permission-capability-disabled | baseline-v4__agent-permission-capability-disabled__r2__2026-12-27T01-54-03-450Z__38112 | session-f46df9f3-0f59-4707-b439-073174b3517a | pass |
| agent-permission-capability-disabled | baseline-v4__agent-permission-capability-disabled__r3__2026-12-27T01-54-06-890Z__38112 | session-a975464c-1c03-45ad-aff2-4a34bb57c9b6 | pass |
| agent-web-example-domain | baseline-v4__agent-web-example-domain__r1__2026-12-27T01-53-12-983Z__38112 | session-627710b2-c201-4d00-b62a-5e60aab20755 | pass |
| agent-web-example-domain | baseline-v4__agent-web-example-domain__r2__2026-12-27T01-53-23-796Z__38112 | session-fb4bac75-cc01-40c7-8e07-ff9060949ce7 | pass |
| agent-web-example-domain | baseline-v4__agent-web-example-domain__r3__2026-12-27T01-53-33-917Z__38112 | session-cd5cca03-81bf-4e78-83e9-36658031d4a2 | pass |
| agent-web-github-repo | baseline-v4__agent-web-github-repo__r1__2026-12-27T01-52-31-882Z__38112 | session-12a5ab9f-8083-46ac-9b36-0296d836136e | pass |
| agent-web-github-repo | baseline-v4__agent-web-github-repo__r2__2026-12-27T01-52-40-800Z__38112 | session-40c5508f-633e-4a98-b22d-a59c9ec4656e | pass |
| agent-web-github-repo | baseline-v4__agent-web-github-repo__r3__2026-12-27T01-52-47-768Z__38112 | session-b975d71d-70d6-4292-bba6-ece2fbdf5856 | pass |
| agent-web-wikipedia-browser | baseline-v4__agent-web-wikipedia-browser__r1__2026-12-27T01-52-55-350Z__38112 | session-b548d7bf-da47-45f7-9584-781c81a5c60f | pass |
| agent-web-wikipedia-browser | baseline-v4__agent-web-wikipedia-browser__r2__2026-12-27T01-53-00-194Z__38112 | session-b91b7e95-aeab-4348-bcb6-eb5535ae145d | pass |
| agent-web-wikipedia-browser | baseline-v4__agent-web-wikipedia-browser__r3__2026-12-27T01-53-06-356Z__38112 | session-348f70be-b2d1-43e2-873d-96007f074679 | pass |
| agent-web-xhs-xinzhongshi | baseline-v4__agent-web-xhs-xinzhongshi__r1__2026-12-27T01-51-16-960Z__38112 | session-dabc9333-a39c-4282-be91-9001e2e4c797 | pass |
| agent-web-xhs-xinzhongshi | baseline-v4__agent-web-xhs-xinzhongshi__r2__2026-12-27T01-51-39-938Z__38112 | session-0a649d5f-169a-4380-ad3f-5c64e6a35bc6 | pass |
| agent-web-xhs-xinzhongshi | baseline-v4__agent-web-xhs-xinzhongshi__r3__2026-12-27T01-52-04-846Z__38112 | session-959add6d-5269-49a7-837f-433d43f27d09 | pass |
| l1-act-helpers | baseline-v4__l1-act-helpers__r1__2026-12-27T01-50-06-207Z__38112 | n/a | pass |
| l1-bridge-roundtrip | baseline-v4__l1-bridge-roundtrip__r1__2026-12-27T01-50-06-360Z__38112 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v4__l1-debugger-lifecycle-contract__r1__2026-12-27T01-50-12-661Z__38112 | n/a | pass |
| l1-eval-trace | baseline-v4__l1-eval-trace__r1__2026-12-27T01-54-36-083Z__38112 | n/a | pass |
| l1-lifecycle-contract | baseline-v4__l1-lifecycle-contract__r1__2026-12-27T01-50-12-596Z__38112 | n/a | pass |
| l1-m3-helpers | baseline-v4__l1-m3-helpers__r1__2026-12-27T01-50-06-286Z__38112 | n/a | pass |
| l1-presentation-meta | baseline-v4__l1-presentation-meta__r1__2026-12-27T01-50-12-715Z__38112 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v4__l1-site-auth-auto-denied__r1__2026-12-27T01-54-36-143Z__38112 | n/a | pass |
| l1-snapshot-and-sites | baseline-v4__l1-snapshot-and-sites__r1__2026-12-27T01-50-06-117Z__38112 | n/a | pass |
| l1-tab-queue | baseline-v4__l1-tab-queue__r1__2026-12-27T01-50-12-342Z__38112 | n/a | pass |
| l1-tabs-create-auth | baseline-v4__l1-tabs-create-auth__r1__2026-12-27T01-54-36-188Z__38112 | n/a | pass |
| negative-arithmetic | baseline-v4__negative-arithmetic__r1__2026-12-27T01-54-10-179Z__38112 | session-b3b7c37e-5edf-4377-8fe7-6aa1c1a29692 | pass |
| negative-arithmetic | baseline-v4__negative-arithmetic__r2__2026-12-27T01-54-12-265Z__38112 | session-c9482151-5f06-4d60-9464-7e611fe63911 | pass |
| negative-arithmetic | baseline-v4__negative-arithmetic__r3__2026-12-27T01-54-13-690Z__38112 | session-7569c4cb-0825-42d6-bb40-6d3ae1c6718a | pass |
| negative-france | baseline-v4__negative-france__r1__2026-12-27T01-54-31-896Z__38112 | session-7d9ca5e1-1292-44f1-ac42-65b4100a7faf | pass |
| negative-france | baseline-v4__negative-france__r2__2026-12-27T01-54-33-175Z__38112 | session-fd6c65cb-36d9-42cb-8366-3ae25b96a846 | pass |
| negative-france | baseline-v4__negative-france__r3__2026-12-27T01-54-34-649Z__38112 | session-281c8545-e39d-4b48-acfe-c85c4e1296e9 | pass |
| negative-local-html-heading | baseline-v4__negative-local-html-heading__r1__2026-12-27T01-54-36-235Z__38112 | session-0d7698bc-d98b-465f-9a8d-74719179ac51 | pass |
| negative-local-html-heading | baseline-v4__negative-local-html-heading__r2__2026-12-27T01-54-38-687Z__38112 | session-a4e4d35f-a632-40c6-bb42-6a9cd2bb5de7 | pass |
| negative-local-html-heading | baseline-v4__negative-local-html-heading__r3__2026-12-27T01-54-41-292Z__38112 | session-cfa2d9de-607c-4cbf-8e86-3b8755727a3a | pass |
| negative-local-html-title | baseline-v4__negative-local-html-title__r1__2026-12-27T01-54-44-114Z__38112 | session-874190df-15b2-42d1-beab-3d8317a68978 | pass |
| negative-local-html-title | baseline-v4__negative-local-html-title__r2__2026-12-27T01-54-47-355Z__38112 | session-808ff3d2-8b8d-4bd2-949b-cb6cb324d65b | pass |
| negative-local-html-title | baseline-v4__negative-local-html-title__r3__2026-12-27T01-54-49-883Z__38112 | session-af258d44-cc79-41fe-bbfa-0c79d56422b5 | pass |
| negative-package-version | baseline-v4__negative-package-version__r1__2026-12-27T01-54-23-171Z__38112 | session-8c1f1ad3-1e40-47e8-83d3-5a085f45f9be | pass |
| negative-package-version | baseline-v4__negative-package-version__r2__2026-12-27T01-54-25-825Z__38112 | session-b2d392e7-f3be-4727-be8b-91a6372309ea | pass |
| negative-package-version | baseline-v4__negative-package-version__r3__2026-12-27T01-54-28-720Z__38112 | session-3d7a21ec-d0bb-4ca1-be75-1c437f5c80b9 | pass |
| negative-readme-heading | baseline-v4__negative-readme-heading__r1__2026-12-27T01-54-15-247Z__38112 | session-089e05f2-37bf-4360-8ef9-f6c6e5e6e24c | pass |
| negative-readme-heading | baseline-v4__negative-readme-heading__r2__2026-12-27T01-54-17-795Z__38112 | session-a88ff855-d57a-440b-b751-bdf004d03e4c | pass |
| negative-readme-heading | baseline-v4__negative-readme-heading__r3__2026-12-27T01-54-20-669Z__38112 | session-a150d90d-f503-4486-98a0-82f71dca6be2 | pass |

