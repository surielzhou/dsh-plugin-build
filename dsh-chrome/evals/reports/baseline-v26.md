# dsh-chrome eval report — baseline-v26

Generated: 2026-12-29T16:56:12.945Z
Batch: baseline-v26__2026-12-29T16-51-04-265Z__89822
Commit: 11ed235d039b627fc6fb9f08226a12c764e54b02 (gitClean: true)
Caseset: v25 sha256=a7323de1ebc8d328ba29ae54a55b39c0cef0dbb6760fb2818fc862e5ce756bf8
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 09e083e66c15c17906be5bade445600bbd1225b0eb92962036fdf12aed007c1b
Loaded plugin matches runner: true; loaded plugin commit: 11ed235d039b627fc6fb9f08226a12c764e54b02

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 63 — pass 63, fail 0, infra_error 0

- positive_browser_execution: 21/21 pass; tokens=2512340
- permission_boundary: 6/6 pass; tokens=222211
- l1_script: 18/18 pass; tokens=0
- negative: 18/18 pass; tokens=463619

## Success rate

- overall macro pass@1: 1 (n=63, cases=33)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=21)
- positive pass@k (k=3, cases=7): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=21; missing=0): 2512340
- mean totalTokens / passed run: 119635.23809523809
- geomean of per-case mean passed tokens: 101844.53733383978
- E2E p50: 5959 ms; p95: 18557 ms; max: 28394 ms (n=21)
- case-equal E2E p50: 5643 ms
- chrome_tool_calls_per_success: 6 (calls=126, pass=21)
- chrome errors: 15

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 133283.66666666666 | 3705 | 7999 |
| agent-fixture-cursor | 3 | 3 | 74165.66666666667 | 1717.6666666666667 | 4437 |
| agent-fixture-hello | 3 | 3 | 111405.66666666667 | 2349.6666666666665 | 6850 |
| agent-web-example-domain | 3 | 3 | 73363.33333333333 | 3304.6666666666665 | 5643 |
| agent-web-github-repo | 3 | 3 | 82060.66666666667 | 5986 | 4861 |
| agent-web-wikipedia-browser | 3 | 3 | 55764 | 2217.3333333333335 | 3865 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 307403.6666666667 | 18209 | 18557 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 135; chrome errors: 21; all tool calls: 149; all tool errors: 21
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=21)

- explicit: 45
- embedded: 14
- continued: 5
- truncated: 15
- characters: 183049
- full: 39
- partial: 9
- text: 8

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v26__agent-fixture-controls__r1__2026-12-29T16-52-28-622Z__89822 | session-93d84aad-760e-4eab-b61d-b43a584c55a7 | pass |
| agent-fixture-controls | baseline-v26__agent-fixture-controls__r2__2026-12-29T16-52-37-595Z__89822 | session-ce1aeda4-eaa7-4e3b-884a-decfd53f59ec | pass |
| agent-fixture-controls | baseline-v26__agent-fixture-controls__r3__2026-12-29T16-52-46-420Z__89822 | session-60f5e37e-b155-4586-a7fb-61ec9746daa1 | pass |
| agent-fixture-cursor | baseline-v26__agent-fixture-cursor__r1__2026-12-29T16-52-54-715Z__89822 | session-a12f26b2-dbfb-44f7-a3f6-e85dac9722d3 | pass |
| agent-fixture-cursor | baseline-v26__agent-fixture-cursor__r2__2026-12-29T16-52-59-678Z__89822 | session-7ec0e4b6-7b46-440a-b474-81805f9d51ed | pass |
| agent-fixture-cursor | baseline-v26__agent-fixture-cursor__r3__2026-12-29T16-53-04-864Z__89822 | session-842181b5-6c05-4968-9bba-788cb239f1eb | pass |
| agent-fixture-hello | baseline-v26__agent-fixture-hello__r1__2026-12-29T16-51-58-434Z__89822 | session-3ea82547-c192-4438-85fa-174647954bac | pass |
| agent-fixture-hello | baseline-v26__agent-fixture-hello__r2__2026-12-29T16-52-13-611Z__89822 | session-5dafb0f1-aa65-4f96-adc4-97b95b670bbf | pass |
| agent-fixture-hello | baseline-v26__agent-fixture-hello__r3__2026-12-29T16-52-21-261Z__89822 | session-41bd2f94-234f-4bbf-b74c-78f6f733d4ae | pass |
| agent-permission-blocked | baseline-v26__agent-permission-blocked__r1__2026-12-29T16-55-08-553Z__89822 | session-03adb9f8-1c63-45c8-ad7d-17979f36b572 | pass |
| agent-permission-blocked | baseline-v26__agent-permission-blocked__r2__2026-12-29T16-55-12-253Z__89822 | session-8861a14f-deb4-4dcc-a870-3cb3ee8f7627 | pass |
| agent-permission-blocked | baseline-v26__agent-permission-blocked__r3__2026-12-29T16-55-16-199Z__89822 | session-13fae091-436b-476f-87dd-986960f43112 | pass |
| agent-permission-capability-disabled | baseline-v26__agent-permission-capability-disabled__r1__2026-12-29T16-55-19-736Z__89822 | session-c1c6b0e2-08e0-4c29-8ed1-dce5bdc22870 | pass |
| agent-permission-capability-disabled | baseline-v26__agent-permission-capability-disabled__r2__2026-12-29T16-55-22-826Z__89822 | session-96a99c8f-f042-44e5-b917-91573fc2f8ff | pass |
| agent-permission-capability-disabled | baseline-v26__agent-permission-capability-disabled__r3__2026-12-29T16-55-25-791Z__89822 | session-da9bd22d-7136-4719-a1fe-13c91fcbab2e | pass |
| agent-web-example-domain | baseline-v26__agent-web-example-domain__r1__2026-12-29T16-54-47-426Z__89822 | session-5bbe1d34-36ac-43c0-a622-41b3c0c6a7aa | pass |
| agent-web-example-domain | baseline-v26__agent-web-example-domain__r2__2026-12-29T16-54-53-644Z__89822 | session-0f0735e8-7658-4e3d-b506-a06827d154b3 | pass |
| agent-web-example-domain | baseline-v26__agent-web-example-domain__r3__2026-12-29T16-55-00-050Z__89822 | session-bdb7522b-d365-49b5-981a-87e9344f3d2f | pass |
| agent-web-github-repo | baseline-v26__agent-web-github-repo__r1__2026-12-29T16-54-16-027Z__89822 | session-d73b6244-0402-45d2-ba46-5881f2ea6b52 | pass |
| agent-web-github-repo | baseline-v26__agent-web-github-repo__r2__2026-12-29T16-54-21-655Z__89822 | session-fdae63df-7ad5-4ec8-9231-10a887f8efd6 | pass |
| agent-web-github-repo | baseline-v26__agent-web-github-repo__r3__2026-12-29T16-54-28-463Z__89822 | session-c45f3195-bd24-44f6-8680-0ef32071db00 | pass |
| agent-web-wikipedia-browser | baseline-v26__agent-web-wikipedia-browser__r1__2026-12-29T16-54-34-153Z__89822 | session-de4efe50-ceeb-4c62-a3db-f8395d88e630 | pass |
| agent-web-wikipedia-browser | baseline-v26__agent-web-wikipedia-browser__r2__2026-12-29T16-54-38-099Z__89822 | session-65666a76-e86a-4109-b1ea-a9c12c6abcd8 | pass |
| agent-web-wikipedia-browser | baseline-v26__agent-web-wikipedia-browser__r3__2026-12-29T16-54-42-837Z__89822 | session-b1e7e2de-b647-4cad-8f41-f7024e9e502c | pass |
| agent-web-xhs-xinzhongshi | baseline-v26__agent-web-xhs-xinzhongshi__r1__2026-12-29T16-53-10-037Z__89822 | session-dbd549ba-af9f-4e45-9c8e-00f105336140 | pass |
| agent-web-xhs-xinzhongshi | baseline-v26__agent-web-xhs-xinzhongshi__r2__2026-12-29T16-53-39-363Z__89822 | session-1258f916-23c0-4b61-b59c-39e0a893388d | pass |
| agent-web-xhs-xinzhongshi | baseline-v26__agent-web-xhs-xinzhongshi__r3__2026-12-29T16-53-58-802Z__89822 | session-c23842a7-100f-4146-9e9e-a5cb8d7de3a8 | pass |
| l1-act-helpers | baseline-v26__l1-act-helpers__r1__2026-12-29T16-51-04-325Z__89822 | n/a | pass |
| l1-bridge-roundtrip | baseline-v26__l1-bridge-roundtrip__r1__2026-12-29T16-51-14-046Z__89822 | n/a | pass |
| l1-check-targets | baseline-v26__l1-check-targets__r1__2026-12-29T16-51-58-149Z__89822 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v26__l1-debugger-lifecycle-contract__r1__2026-12-29T16-51-20-351Z__89822 | n/a | pass |
| l1-decisions | baseline-v26__l1-decisions__r1__2026-12-29T16-51-57-440Z__89822 | n/a | pass |
| l1-eval-scheduler | baseline-v26__l1-eval-scheduler__r1__2026-12-29T16-51-57-370Z__89822 | n/a | pass |
| l1-eval-trace | baseline-v26__l1-eval-trace__r1__2026-12-29T16-55-49-650Z__89822 | n/a | pass |
| l1-form-benchmark | baseline-v26__l1-form-benchmark__r1__2026-12-29T16-51-58-027Z__89822 | n/a | pass |
| l1-form-oracle | baseline-v26__l1-form-oracle__r1__2026-12-29T16-51-57-490Z__89822 | n/a | pass |
| l1-host-actions | baseline-v26__l1-host-actions__r1__2026-12-29T16-51-20-451Z__89822 | n/a | pass |
| l1-lifecycle-contract | baseline-v26__l1-lifecycle-contract__r1__2026-12-29T16-51-20-278Z__89822 | n/a | pass |
| l1-m3-helpers | baseline-v26__l1-m3-helpers__r1__2026-12-29T16-51-13-981Z__89822 | n/a | pass |
| l1-presentation-meta | baseline-v26__l1-presentation-meta__r1__2026-12-29T16-51-20-402Z__89822 | n/a | pass |
| l1-release-check | baseline-v26__l1-release-check__r1__2026-12-29T16-51-58-203Z__89822 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v26__l1-site-auth-auto-denied__r1__2026-12-29T16-55-52-553Z__89822 | n/a | pass |
| l1-snapshot-and-sites | baseline-v26__l1-snapshot-and-sites__r1__2026-12-29T16-51-04-268Z__89822 | n/a | pass |
| l1-tab-queue | baseline-v26__l1-tab-queue__r1__2026-12-29T16-51-20-001Z__89822 | n/a | pass |
| l1-tabs-create-auth | baseline-v26__l1-tabs-create-auth__r1__2026-12-29T16-55-52-599Z__89822 | n/a | pass |
| negative-arithmetic | baseline-v26__negative-arithmetic__r1__2026-12-29T16-55-28-770Z__89822 | session-f5a68870-3404-4962-8ab7-0a373064481d | pass |
| negative-arithmetic | baseline-v26__negative-arithmetic__r2__2026-12-29T16-55-30-049Z__89822 | session-8d5bc8d8-adbd-4995-b193-c7a1dd08404e | pass |
| negative-arithmetic | baseline-v26__negative-arithmetic__r3__2026-12-29T16-55-31-362Z__89822 | session-ada3cf0b-db44-4d8e-9237-337212856a32 | pass |
| negative-france | baseline-v26__negative-france__r1__2026-12-29T16-55-45-529Z__89822 | session-ae34871d-5e2c-4ef4-ae58-3a2ee220c1cc | pass |
| negative-france | baseline-v26__negative-france__r2__2026-12-29T16-55-46-880Z__89822 | session-a6231317-a5d5-4dac-a85c-945799cf4296 | pass |
| negative-france | baseline-v26__negative-france__r3__2026-12-29T16-55-48-206Z__89822 | session-85255718-0f50-4373-9160-61642a094ec6 | pass |
| negative-local-html-heading | baseline-v26__negative-local-html-heading__r1__2026-12-29T16-55-52-643Z__89822 | session-9ad22137-5c54-4569-84cd-fd83e1310d41 | pass |
| negative-local-html-heading | baseline-v26__negative-local-html-heading__r2__2026-12-29T16-55-54-739Z__89822 | session-a3900710-f436-49a6-97e9-a518a39fcbd9 | pass |
| negative-local-html-heading | baseline-v26__negative-local-html-heading__r3__2026-12-29T16-55-56-728Z__89822 | session-34819852-720f-45cc-8d19-fe1bcb873e8d | pass |
| negative-local-html-title | baseline-v26__negative-local-html-title__r1__2026-12-29T16-55-58-830Z__89822 | session-96973f93-6a01-4706-b1b4-fbd3d7a240bf | pass |
| negative-local-html-title | baseline-v26__negative-local-html-title__r2__2026-12-29T16-56-01-978Z__89822 | session-7217c652-c79c-40b9-af94-1c78d9dd2ff2 | pass |
| negative-local-html-title | baseline-v26__negative-local-html-title__r3__2026-12-29T16-56-04-059Z__89822 | session-19eac16f-2ab6-48fb-8c33-f46dc6f8ab2d | pass |
| negative-package-version | baseline-v26__negative-package-version__r1__2026-12-29T16-55-38-937Z__89822 | session-d3380537-a3ce-4e8b-9e69-38dc805c4e6e | pass |
| negative-package-version | baseline-v26__negative-package-version__r2__2026-12-29T16-55-41-003Z__89822 | session-80b3748f-5a50-4730-bacb-148b3782a239 | pass |
| negative-package-version | baseline-v26__negative-package-version__r3__2026-12-29T16-55-43-250Z__89822 | session-c58ac5f8-9751-46f8-b210-055868975dfe | pass |
| negative-readme-heading | baseline-v26__negative-readme-heading__r1__2026-12-29T16-55-32-637Z__89822 | session-a19130a1-d277-4b23-a9c5-91d155689d8e | pass |
| negative-readme-heading | baseline-v26__negative-readme-heading__r2__2026-12-29T16-55-34-665Z__89822 | session-6ea197c6-701b-4de6-aac3-29a881d68976 | pass |
| negative-readme-heading | baseline-v26__negative-readme-heading__r3__2026-12-29T16-55-36-876Z__89822 | session-c2323b3f-1dc5-47dc-90a9-95a709469b2d | pass |
