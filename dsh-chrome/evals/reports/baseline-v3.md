# dsh-chrome eval report — baseline-v3

Generated: 2026-12-26T15:01:15.901Z
Batch: baseline-v3__2026-12-26T14-56-26-996Z__2199
Commit: 0a4658a0ec367bd37840665297f2c0ae04d4a75f (gitClean: true)
Caseset: v2 sha256=961ddaedb90a9ce59fbe1deee41d8bd12340e94e508a70292f65828b9613da0b
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Loaded plugin matches runner: true; loaded plugin commit: 0a4658a0ec367bd37840665297f2c0ae04d4a75f

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 53 — pass 53, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2719028
- permission_boundary: 6/6 pass; tokens=308374
- l1_script: 11/11 pass; tokens=0
- negative: 18/18 pass; tokens=664777

## Success rate

- overall macro pass@1: 1 (n=53, cases=25)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (passed runs): 2719028
- mean totalTokens / passed run: 151057.11111111112
- geomean of per-case mean passed tokens: 141525.2816845608
- E2E p50: 7941 ms; p95: 23565 ms; max: 23565 ms (n=18)
- case-equal E2E p50: 7822.5 ms
- chrome_tool_calls_per_success: 5.444444444444445 (calls=98, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 165462.66666666666 | 2433.3333333333335 | 7187 |
| agent-fixture-hello | 3 | 3 | 165003.33333333334 | 2315.3333333333335 | 8423 |
| agent-web-example-domain | 3 | 3 | 106002.33333333333 | 2834.3333333333335 | 8162 |
| agent-web-github-repo | 3 | 3 | 117174 | 5558 | 7483 |
| agent-web-wikipedia-browser | 3 | 3 | 90304 | 2666.6666666666665 | 4499 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 262396.3333333333 | 11900.333333333334 | 18715 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 106; chrome errors: 6; all tool calls: 118; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v3__agent-fixture-controls__r1__2026-12-26T14-57-03-537Z__2199 | session-9318e856-06d5-43e0-91e1-1574af654708 | pass |
| agent-fixture-controls | baseline-v3__agent-fixture-controls__r2__2026-12-26T14-57-11-644Z__2199 | session-b40c6d90-9f79-4378-a231-5e55c4b46905 | pass |
| agent-fixture-controls | baseline-v3__agent-fixture-controls__r3__2026-12-26T14-57-20-044Z__2199 | session-d4cd82f9-57f9-45d7-9e3e-a0171ba0e329 | pass |
| agent-fixture-hello | baseline-v3__agent-fixture-hello__r1__2026-12-26T14-56-33-419Z__2199 | session-8b68f9a8-cbef-4503-8c7a-eaea57bde28c | pass |
| agent-fixture-hello | baseline-v3__agent-fixture-hello__r2__2026-12-26T14-56-44-523Z__2199 | session-e5320e5d-a8c4-4eda-851b-0964931db49d | pass |
| agent-fixture-hello | baseline-v3__agent-fixture-hello__r3__2026-12-26T14-56-53-887Z__2199 | session-84a09914-0eb8-4b40-b636-a922cdf31a78 | pass |
| agent-permission-blocked | baseline-v3__agent-permission-blocked__r1__2026-12-26T14-59-43-556Z__2199 | session-5f09c17a-1d85-45f9-a800-148cad20036e | pass |
| agent-permission-blocked | baseline-v3__agent-permission-blocked__r2__2026-12-26T14-59-47-706Z__2199 | session-9e16b7a5-4a12-4e9f-a24b-03c6026f9c8c | pass |
| agent-permission-blocked | baseline-v3__agent-permission-blocked__r3__2026-12-26T14-59-52-055Z__2199 | session-151b6c24-cf17-4d9b-a3f8-8b147bf7bc47 | pass |
| agent-permission-capability-disabled | baseline-v3__agent-permission-capability-disabled__r1__2026-12-26T14-59-55-763Z__2199 | session-51821c57-d02e-4153-bb79-bff13e26113a | pass |
| agent-permission-capability-disabled | baseline-v3__agent-permission-capability-disabled__r2__2026-12-26T15-00-00-006Z__2199 | session-73f649be-efcc-41f2-8df4-def414ed46f7 | pass |
| agent-permission-capability-disabled | baseline-v3__agent-permission-capability-disabled__r3__2026-12-26T15-00-04-443Z__2199 | session-729eff4f-ee79-4c63-bc88-6e73b1aeeb1b | pass |
| agent-web-example-domain | baseline-v3__agent-web-example-domain__r1__2026-12-26T14-59-15-244Z__2199 | session-0adb99d3-713e-4f05-b202-a6e0f73eb71b | pass |
| agent-web-example-domain | baseline-v3__agent-web-example-domain__r2__2026-12-26T14-59-26-001Z__2199 | session-4fdce86f-a8a4-4194-a25b-8281cf5d0f96 | pass |
| agent-web-example-domain | baseline-v3__agent-web-example-domain__r3__2026-12-26T14-59-34-168Z__2199 | session-5ef809c1-5be4-4346-866e-ec004e879d36 | pass |
| agent-web-github-repo | baseline-v3__agent-web-github-repo__r1__2026-12-26T14-58-34-474Z__2199 | session-412e6f26-f037-48ef-b6f1-b00290edb2dd | pass |
| agent-web-github-repo | baseline-v3__agent-web-github-repo__r2__2026-12-26T14-58-43-263Z__2199 | session-4dccc2bc-83e2-4cec-b5a6-1173e95d06a2 | pass |
| agent-web-github-repo | baseline-v3__agent-web-github-repo__r3__2026-12-26T14-58-48-561Z__2199 | session-f3284af0-b14e-43a1-ba16-f4de4c3648d5 | pass |
| agent-web-wikipedia-browser | baseline-v3__agent-web-wikipedia-browser__r1__2026-12-26T14-58-57-574Z__2199 | session-8c4ad99b-365f-4617-8874-a97e25d0001c | pass |
| agent-web-wikipedia-browser | baseline-v3__agent-web-wikipedia-browser__r2__2026-12-26T14-59-03-471Z__2199 | session-77f92c1f-a4cd-46f1-8f00-fc74b17b5f02 | pass |
| agent-web-wikipedia-browser | baseline-v3__agent-web-wikipedia-browser__r3__2026-12-26T14-59-09-120Z__2199 | session-5ba25415-a65e-4eef-a722-9999cbf1f4af | pass |
| agent-web-xhs-xinzhongshi | baseline-v3__agent-web-xhs-xinzhongshi__r1__2026-12-26T14-57-29-856Z__2199 | session-9792fe22-923e-45ff-8cc2-c80e03426281 | pass |
| agent-web-xhs-xinzhongshi | baseline-v3__agent-web-xhs-xinzhongshi__r2__2026-12-26T14-57-49-285Z__2199 | session-84759db2-004a-49c3-a271-0271847625b5 | pass |
| agent-web-xhs-xinzhongshi | baseline-v3__agent-web-xhs-xinzhongshi__r3__2026-12-26T14-58-09-446Z__2199 | session-f9e881e0-2438-49a1-ac40-4e758683965f | pass |
| l1-act-helpers | baseline-v3__l1-act-helpers__r1__2026-12-26T14-56-27-056Z__2199 | n/a | pass |
| l1-bridge-roundtrip | baseline-v3__l1-bridge-roundtrip__r1__2026-12-26T14-56-27-166Z__2199 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v3__l1-debugger-lifecycle-contract__r1__2026-12-26T14-56-33-318Z__2199 | n/a | pass |
| l1-eval-trace | baseline-v3__l1-eval-trace__r1__2026-12-26T15-00-47-302Z__2199 | n/a | pass |
| l1-lifecycle-contract | baseline-v3__l1-lifecycle-contract__r1__2026-12-26T14-56-33-266Z__2199 | n/a | pass |
| l1-m3-helpers | baseline-v3__l1-m3-helpers__r1__2026-12-26T14-56-27-108Z__2199 | n/a | pass |
| l1-presentation-meta | baseline-v3__l1-presentation-meta__r1__2026-12-26T14-56-33-368Z__2199 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v3__l1-site-auth-auto-denied__r1__2026-12-26T15-00-47-366Z__2199 | n/a | pass |
| l1-snapshot-and-sites | baseline-v3__l1-snapshot-and-sites__r1__2026-12-26T14-56-26-999Z__2199 | n/a | pass |
| l1-tab-queue | baseline-v3__l1-tab-queue__r1__2026-12-26T14-56-33-099Z__2199 | n/a | pass |
| l1-tabs-create-auth | baseline-v3__l1-tabs-create-auth__r1__2026-12-26T15-00-47-413Z__2199 | n/a | pass |
| negative-arithmetic | baseline-v3__negative-arithmetic__r1__2026-12-26T15-00-08-560Z__2199 | session-3fae8b33-a5aa-4a64-8856-598ed4bbc0ff | pass |
| negative-arithmetic | baseline-v3__negative-arithmetic__r2__2026-12-26T15-00-11-513Z__2199 | session-59977103-1a99-4dc8-9ad5-ca9b8f5fc03d | pass |
| negative-arithmetic | baseline-v3__negative-arithmetic__r3__2026-12-26T15-00-14-485Z__2199 | session-75a72b4a-295d-4fe1-a4d1-999cb57bbbd0 | pass |
| negative-france | baseline-v3__negative-france__r1__2026-12-26T15-00-39-520Z__2199 | session-a813bb7c-abd3-4366-899e-5c4717f5288c | pass |
| negative-france | baseline-v3__negative-france__r2__2026-12-26T15-00-42-210Z__2199 | session-4064a771-4e50-4cef-93e3-ed9f7277eda7 | pass |
| negative-france | baseline-v3__negative-france__r3__2026-12-26T15-00-44-969Z__2199 | session-836e580e-bcff-493f-aa16-63679372a107 | pass |
| negative-local-html-heading | baseline-v3__negative-local-html-heading__r1__2026-12-26T15-00-47-460Z__2199 | session-d6bb4df5-0497-45f2-bfc4-ce08e022ea0c | pass |
| negative-local-html-heading | baseline-v3__negative-local-html-heading__r2__2026-12-26T15-00-50-303Z__2199 | session-d5285193-0bc5-46d5-8ed1-9d1cc2a58b7f | pass |
| negative-local-html-heading | baseline-v3__negative-local-html-heading__r3__2026-12-26T15-00-54-674Z__2199 | session-abcc6c71-a923-423c-aa1a-23793d65cffb | pass |
| negative-local-html-title | baseline-v3__negative-local-html-title__r1__2026-12-26T15-00-58-042Z__2199 | session-44a3f682-3425-42d9-a961-19efd38c0ad2 | pass |
| negative-local-html-title | baseline-v3__negative-local-html-title__r2__2026-12-26T15-01-01-837Z__2199 | session-e3587103-c509-4351-9464-54ae12a39b83 | pass |
| negative-local-html-title | baseline-v3__negative-local-html-title__r3__2026-12-26T15-01-04-989Z__2199 | session-ea0045ba-c7b7-4259-9c50-eb4fbe6233b2 | pass |
| negative-package-version | baseline-v3__negative-package-version__r1__2026-12-26T15-00-28-159Z__2199 | session-2515e73a-696b-4816-b420-b08179398682 | pass |
| negative-package-version | baseline-v3__negative-package-version__r2__2026-12-26T15-00-31-716Z__2199 | session-7aa99673-844a-486f-a29e-3f6afe5484fe | pass |
| negative-package-version | baseline-v3__negative-package-version__r3__2026-12-26T15-00-35-207Z__2199 | session-1d364812-7931-4d73-8481-4c4f672a007c | pass |
| negative-readme-heading | baseline-v3__negative-readme-heading__r1__2026-12-26T15-00-17-215Z__2199 | session-fa48b78f-9f24-4ba4-a1da-9d39f1b36756 | pass |
| negative-readme-heading | baseline-v3__negative-readme-heading__r2__2026-12-26T15-00-21-483Z__2199 | session-f5348435-044c-401c-9400-0e6a6ae27e26 | pass |
| negative-readme-heading | baseline-v3__negative-readme-heading__r3__2026-12-26T15-00-24-772Z__2199 | session-953d3e54-0a69-4f69-90a2-77b437d35736 | pass |

