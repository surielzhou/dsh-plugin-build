# dsh-chrome eval report — baseline-v5

Generated: 2026-12-27T05:11:31.614Z
Batch: baseline-v5__2026-12-27T05-07-08-988Z__74680
Commit: c87efece2583eae97a01da148fcbc5593f35a45e (gitClean: true)
Caseset: v3 sha256=cfb414103272897d5b0ca66568e1093073dd2e6aba5088364855bee2399ecf56
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Loaded plugin matches runner: true; loaded plugin commit: c87efece2583eae97a01da148fcbc5593f35a45e

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 53 — pass 53, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2928218
- permission_boundary: 6/6 pass; tokens=308714
- l1_script: 11/11 pass; tokens=0
- negative: 18/18 pass; tokens=686667

## Success rate

- overall macro pass@1: 1 (n=53, cases=25)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2928218
- mean totalTokens / passed run: 162678.77777777778
- geomean of per-case mean passed tokens: 149701.79331534062
- E2E p50: 7159 ms; p95: 21324 ms; max: 21324 ms (n=18)
- case-equal E2E p50: 7703.5 ms
- chrome_tool_calls_per_success: 5.833333333333333 (calls=105, pass=18)
- chrome errors: 1

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 181620.66666666666 | 2676.6666666666665 | 7807 |
| agent-fixture-hello | 3 | 3 | 172774.33333333334 | 2363.6666666666665 | 7600 |
| agent-web-example-domain | 3 | 3 | 130928.66666666667 | 3696.6666666666665 | 9645 |
| agent-web-github-repo | 3 | 3 | 92466.33333333333 | 4658.333333333333 | 4549 |
| agent-web-wikipedia-browser | 3 | 3 | 98994 | 3420.6666666666665 | 4252 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 299288.6666666667 | 13208.666666666666 | 18675 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 113; chrome errors: 7; all tool calls: 126; all tool errors: 7
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v5__agent-fixture-controls__r1__2026-12-27T05-07-41-607Z__74680 | session-062f44c0-8022-4142-bcd4-6a76344fbbec | pass |
| agent-fixture-controls | baseline-v5__agent-fixture-controls__r2__2026-12-27T05-07-49-354Z__74680 | session-1106166b-2bf7-4329-9951-17538a388ce1 | pass |
| agent-fixture-controls | baseline-v5__agent-fixture-controls__r3__2026-12-27T05-07-58-053Z__74680 | session-9c6b6e99-4ef6-40bc-b296-5c7b329f88e9 | pass |
| agent-fixture-hello | baseline-v5__agent-fixture-hello__r1__2026-12-27T05-07-15-531Z__74680 | session-df5ba6e5-72f7-43a8-8a46-0f504b138625 | pass |
| agent-fixture-hello | baseline-v5__agent-fixture-hello__r2__2026-12-27T05-07-25-446Z__74680 | session-f8a9027e-2b86-4f69-a116-87158e38ca65 | pass |
| agent-fixture-hello | baseline-v5__agent-fixture-hello__r3__2026-12-27T05-07-32-898Z__74680 | session-33408e3a-1183-4238-b953-f87aa5b7cd09 | pass |
| agent-permission-blocked | baseline-v5__agent-permission-blocked__r1__2026-12-27T05-10-13-795Z__74680 | session-ac2915a0-e9c0-45f3-b9d9-e5a7463fa52d | pass |
| agent-permission-blocked | baseline-v5__agent-permission-blocked__r2__2026-12-27T05-10-17-695Z__74680 | session-5ef719a1-cb57-4141-b50a-36b2bf567f45 | pass |
| agent-permission-blocked | baseline-v5__agent-permission-blocked__r3__2026-12-27T05-10-23-182Z__74680 | session-7de4ebd0-fe44-4728-a107-1c7480d1e53f | pass |
| agent-permission-capability-disabled | baseline-v5__agent-permission-capability-disabled__r1__2026-12-27T05-10-27-176Z__74680 | session-101e2d45-1ab2-40ec-bbd4-648e08033aed | pass |
| agent-permission-capability-disabled | baseline-v5__agent-permission-capability-disabled__r2__2026-12-27T05-10-31-455Z__74680 | session-19eb3a8c-c008-428f-bd1f-989aa1be6666 | pass |
| agent-permission-capability-disabled | baseline-v5__agent-permission-capability-disabled__r3__2026-12-27T05-10-35-207Z__74680 | session-8df69ba2-4ce4-485d-af96-867fef5c2497 | pass |
| agent-web-example-domain | baseline-v5__agent-web-example-domain__r1__2026-12-27T05-09-43-442Z__74680 | session-7b1f3656-3cad-4f3e-a5c4-57d1eccabe29 | pass |
| agent-web-example-domain | baseline-v5__agent-web-example-domain__r2__2026-12-27T05-09-54-340Z__74680 | session-b2aa6cb0-26eb-4a26-a439-e1c55e1e6a27 | pass |
| agent-web-example-domain | baseline-v5__agent-web-example-domain__r3__2026-12-27T05-10-05-271Z__74680 | session-511789ac-8f0f-42f2-81f9-32c54724b9a4 | pass |
| agent-web-github-repo | baseline-v5__agent-web-github-repo__r1__2026-12-27T05-09-07-657Z__74680 | session-94fd1a2a-e9d5-4816-a6fc-b27460fb8c5f | pass |
| agent-web-github-repo | baseline-v5__agent-web-github-repo__r2__2026-12-27T05-09-15-264Z__74680 | session-cce87128-6bbe-43f6-886e-0f82db064657 | pass |
| agent-web-github-repo | baseline-v5__agent-web-github-repo__r3__2026-12-27T05-09-21-097Z__74680 | session-aee43a37-c082-41fb-925e-f76f9865ce13 | pass |
| agent-web-wikipedia-browser | baseline-v5__agent-web-wikipedia-browser__r1__2026-12-27T05-09-26-615Z__74680 | session-e2eda286-aaa5-46ba-9ea9-cf926bf57130 | pass |
| agent-web-wikipedia-browser | baseline-v5__agent-web-wikipedia-browser__r2__2026-12-27T05-09-31-551Z__74680 | session-80ea14b9-2506-4b5c-8fb9-68a542b63944 | pass |
| agent-web-wikipedia-browser | baseline-v5__agent-web-wikipedia-browser__r3__2026-12-27T05-09-36-988Z__74680 | session-b909f6de-7ee6-48cc-9c2e-5518cfe3883d | pass |
| agent-web-xhs-xinzhongshi | baseline-v5__agent-web-xhs-xinzhongshi__r1__2026-12-27T05-08-07-145Z__74680 | session-b451fda1-4b34-4379-bfbe-229c688de37e | pass |
| agent-web-xhs-xinzhongshi | baseline-v5__agent-web-xhs-xinzhongshi__r2__2026-12-27T05-08-29-453Z__74680 | session-f48b6e60-97f2-4fb3-9579-130f581518c6 | pass |
| agent-web-xhs-xinzhongshi | baseline-v5__agent-web-xhs-xinzhongshi__r3__2026-12-27T05-08-49-467Z__74680 | session-df17bac5-caf4-4aea-a8de-416bf9c5aac1 | pass |
| l1-act-helpers | baseline-v5__l1-act-helpers__r1__2026-12-27T05-07-09-055Z__74680 | n/a | pass |
| l1-bridge-roundtrip | baseline-v5__l1-bridge-roundtrip__r1__2026-12-27T05-07-09-158Z__74680 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v5__l1-debugger-lifecycle-contract__r1__2026-12-27T05-07-15-423Z__74680 | n/a | pass |
| l1-eval-trace | baseline-v5__l1-eval-trace__r1__2026-12-27T05-11-09-814Z__74680 | n/a | pass |
| l1-lifecycle-contract | baseline-v5__l1-lifecycle-contract__r1__2026-12-27T05-07-15-356Z__74680 | n/a | pass |
| l1-m3-helpers | baseline-v5__l1-m3-helpers__r1__2026-12-27T05-07-09-107Z__74680 | n/a | pass |
| l1-presentation-meta | baseline-v5__l1-presentation-meta__r1__2026-12-27T05-07-15-474Z__74680 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v5__l1-site-auth-auto-denied__r1__2026-12-27T05-11-09-892Z__74680 | n/a | pass |
| l1-snapshot-and-sites | baseline-v5__l1-snapshot-and-sites__r1__2026-12-27T05-07-08-992Z__74680 | n/a | pass |
| l1-tab-queue | baseline-v5__l1-tab-queue__r1__2026-12-27T05-07-15-079Z__74680 | n/a | pass |
| l1-tabs-create-auth | baseline-v5__l1-tabs-create-auth__r1__2026-12-27T05-11-09-949Z__74680 | n/a | pass |
| negative-arithmetic | baseline-v5__negative-arithmetic__r1__2026-12-27T05-10-38-254Z__74680 | session-50e137ca-0a9b-4994-a829-054b3dc6ae3e | pass |
| negative-arithmetic | baseline-v5__negative-arithmetic__r2__2026-12-27T05-10-40-570Z__74680 | session-b0c0ba67-d718-44b0-b8a6-f55d2201844e | pass |
| negative-arithmetic | baseline-v5__negative-arithmetic__r3__2026-12-27T05-10-42-644Z__74680 | session-ff14d32a-9954-44ba-acc5-f12d2624b153 | pass |
| negative-france | baseline-v5__negative-france__r1__2026-12-27T05-11-03-171Z__74680 | session-f13df245-621a-4ed4-b19b-e358e560c8d5 | pass |
| negative-france | baseline-v5__negative-france__r2__2026-12-27T05-11-05-221Z__74680 | session-3cf4b8e4-7a6b-4a71-9121-19cc728b6bb4 | pass |
| negative-france | baseline-v5__negative-france__r3__2026-12-27T05-11-07-735Z__74680 | session-d0b5ba29-8da1-4735-a43d-05bae6c8fc56 | pass |
| negative-local-html-heading | baseline-v5__negative-local-html-heading__r1__2026-12-27T05-11-10-012Z__74680 | session-2f3d84a8-acbc-46df-bf2d-15f32d90ae78 | pass |
| negative-local-html-heading | baseline-v5__negative-local-html-heading__r2__2026-12-27T05-11-12-892Z__74680 | session-07bd9bdb-7388-4067-a2e0-7884e7f5975d | pass |
| negative-local-html-heading | baseline-v5__negative-local-html-heading__r3__2026-12-27T05-11-16-032Z__74680 | session-b8a1c9ca-9bf0-4c8c-9a1f-032f9e2be5f2 | pass |
| negative-local-html-title | baseline-v5__negative-local-html-title__r1__2026-12-27T05-11-18-886Z__74680 | session-2c0d45a0-7931-4a20-bb93-4c04a76e23b7 | pass |
| negative-local-html-title | baseline-v5__negative-local-html-title__r2__2026-12-27T05-11-21-729Z__74680 | session-43e4d706-63b6-4a84-8fe4-04873b2a3875 | pass |
| negative-local-html-title | baseline-v5__negative-local-html-title__r3__2026-12-27T05-11-24-148Z__74680 | session-11273d92-13cf-4b9d-ad44-11571610b7e0 | pass |
| negative-package-version | baseline-v5__negative-package-version__r1__2026-12-27T05-10-54-203Z__74680 | session-4e13329b-20e0-4837-84f1-9e486e84d5ce | pass |
| negative-package-version | baseline-v5__negative-package-version__r2__2026-12-27T05-10-57-535Z__74680 | session-e983809e-2485-4314-8fe9-f4a2f81de34d | pass |
| negative-package-version | baseline-v5__negative-package-version__r3__2026-12-27T05-11-00-325Z__74680 | session-c2a87888-5842-4a86-8604-80ffdb97fde2 | pass |
| negative-readme-heading | baseline-v5__negative-readme-heading__r1__2026-12-27T05-10-44-754Z__74680 | session-e32ce725-55e1-41fd-87e3-de94eff2f6d3 | pass |
| negative-readme-heading | baseline-v5__negative-readme-heading__r2__2026-12-27T05-10-48-203Z__74680 | session-43ff9fbb-81e1-4929-afac-1f1f3590e35f | pass |
| negative-readme-heading | baseline-v5__negative-readme-heading__r3__2026-12-27T05-10-51-344Z__74680 | session-e06dd33d-b083-4594-baeb-0ae062e71ca3 | pass |
