# dsh-chrome eval report — baseline-v2

Generated: 2026-12-26T14:32:16.940Z
Batch: baseline-v2__2026-12-26T14-27-35-951Z__94450
Commit: f274d480d5be09458de7a9ca0d34071b655729fd (gitClean: true)
Caseset: v2 sha256=961ddaedb90a9ce59fbe1deee41d8bd12340e94e508a70292f65828b9613da0b
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Loaded plugin matches runner: true; loaded plugin commit: f274d480d5be09458de7a9ca0d34071b655729fd

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 53 — pass 53, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2868135
- permission_boundary: 6/6 pass; tokens=285936
- l1_script: 11/11 pass; tokens=0
- negative: 18/18 pass; tokens=664183

## Success rate

- overall macro pass@1: 1 (n=53, cases=25)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (passed runs): 2868135
- mean totalTokens / passed run: 159340.83333333334
- geomean of per-case mean passed tokens: 148903.6612952546
- E2E p50: 6586.5 ms; p95: 21646 ms; max: 21646 ms (n=18)
- case-equal E2E p50: 6918 ms
- chrome_tool_calls_per_success: 5.777777777777778 (calls=104, pass=18)
- chrome errors: 0

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 165625 | 2382.3333333333335 | 6068 |
| agent-fixture-hello | 3 | 3 | 181381.66666666666 | 2565.6666666666665 | 7768 |
| agent-web-example-domain | 3 | 3 | 131265.33333333334 | 3820 | 8875 |
| agent-web-github-repo | 3 | 3 | 108462 | 4952.666666666667 | 5178 |
| agent-web-wikipedia-browser | 3 | 3 | 91851.33333333333 | 3830 | 4610 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 277459.6666666667 | 12969 | 16602 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 111; chrome errors: 6; all tool calls: 123; all tool errors: 6
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v2__agent-fixture-controls__r1__2026-12-26T14-28-21-204Z__94450 | session-8fbf4314-b239-4913-a8dc-500381959276 | pass |
| agent-fixture-controls | baseline-v2__agent-fixture-controls__r2__2026-12-26T14-28-27-896Z__94450 | session-cc49e0ba-c44b-4173-8ea3-1ff498fee9f3 | pass |
| agent-fixture-controls | baseline-v2__agent-fixture-controls__r3__2026-12-26T14-28-34-869Z__94450 | session-63f350a0-9db7-417b-b4fc-2e8571748ea3 | pass |
| agent-fixture-hello | baseline-v2__agent-fixture-hello__r1__2026-12-26T14-27-41-945Z__94450 | session-70b7d8ad-36c8-4b84-ace6-abb94d6a4efd | pass |
| agent-fixture-hello | baseline-v2__agent-fixture-hello__r2__2026-12-26T14-28-03-737Z__94450 | session-4b7611a5-2629-432c-9da9-19146254cc24 | pass |
| agent-fixture-hello | baseline-v2__agent-fixture-hello__r3__2026-12-26T14-28-12-471Z__94450 | session-733b5baf-1590-424d-859e-3073559502a3 | pass |
| agent-permission-blocked | baseline-v2__agent-permission-blocked__r1__2026-12-26T14-30-39-596Z__94450 | session-929aea5c-894d-4e09-afe7-9c034a072d2f | pass |
| agent-permission-blocked | baseline-v2__agent-permission-blocked__r2__2026-12-26T14-30-43-202Z__94450 | session-9f5d6010-dca8-441f-8f7d-c0ef7c3b64e5 | pass |
| agent-permission-blocked | baseline-v2__agent-permission-blocked__r3__2026-12-26T14-30-46-880Z__94450 | session-e712f24a-891c-4a60-8c6d-ff359345dfdb | pass |
| agent-permission-capability-disabled | baseline-v2__agent-permission-capability-disabled__r1__2026-12-26T14-30-51-033Z__94450 | session-04de8f96-b36c-43eb-aaac-16ebd7ebf05b | pass |
| agent-permission-capability-disabled | baseline-v2__agent-permission-capability-disabled__r2__2026-12-26T14-30-54-114Z__94450 | session-41fb4b4a-44e1-41ce-b4e7-3c09dea3e27d | pass |
| agent-permission-capability-disabled | baseline-v2__agent-permission-capability-disabled__r3__2026-12-26T14-30-57-334Z__94450 | session-d0267795-f233-4454-a0b5-f211d1f322f4 | pass |
| agent-web-example-domain | baseline-v2__agent-web-example-domain__r1__2026-12-26T14-30-10-197Z__94450 | session-aacd46ca-717a-406d-bb9e-f9e1cd2f13f5 | pass |
| agent-web-example-domain | baseline-v2__agent-web-example-domain__r2__2026-12-26T14-30-19-966Z__94450 | session-589d0ee8-ab08-4c18-90cf-af83ca57a156 | pass |
| agent-web-example-domain | baseline-v2__agent-web-example-domain__r3__2026-12-26T14-30-26-734Z__94450 | session-7f3d1f32-bc40-4068-9675-b9f458f4e1f9 | pass |
| agent-web-github-repo | baseline-v2__agent-web-github-repo__r1__2026-12-26T14-29-35-656Z__94450 | session-af137b92-ac32-4e54-8628-0dd82fd12a81 | pass |
| agent-web-github-repo | baseline-v2__agent-web-github-repo__r2__2026-12-26T14-29-42-690Z__94450 | session-0d09fefc-3b68-42fb-b2ad-76fdc7c9e0ad | pass |
| agent-web-github-repo | baseline-v2__agent-web-github-repo__r3__2026-12-26T14-29-48-884Z__94450 | session-4066139a-03d5-4bf9-b63b-f44b6f523443 | pass |
| agent-web-wikipedia-browser | baseline-v2__agent-web-wikipedia-browser__r1__2026-12-26T14-29-53-279Z__94450 | session-13ba8727-e562-4933-835d-36b084fd2946 | pass |
| agent-web-wikipedia-browser | baseline-v2__agent-web-wikipedia-browser__r2__2026-12-26T14-29-58-863Z__94450 | session-ac695382-43be-4567-a184-ee010f52aa1c | pass |
| agent-web-wikipedia-browser | baseline-v2__agent-web-wikipedia-browser__r3__2026-12-26T14-30-05-665Z__94450 | session-87f68360-f2aa-4e70-b6cd-3ed37cdf729d | pass |
| agent-web-xhs-xinzhongshi | baseline-v2__agent-web-xhs-xinzhongshi__r1__2026-12-26T14-28-43-140Z__94450 | session-aa05f288-5b6b-406d-ac04-259a31a05344 | pass |
| agent-web-xhs-xinzhongshi | baseline-v2__agent-web-xhs-xinzhongshi__r2__2026-12-26T14-29-00-669Z__94450 | session-b06b8e5c-c2fc-4c6b-ae61-33d356bb2279 | pass |
| agent-web-xhs-xinzhongshi | baseline-v2__agent-web-xhs-xinzhongshi__r3__2026-12-26T14-29-13-019Z__94450 | session-a8cbc3be-ac2a-4006-88cf-aec48a5ab662 | pass |
| l1-act-helpers | baseline-v2__l1-act-helpers__r1__2026-12-26T14-27-36-026Z__94450 | n/a | pass |
| l1-bridge-roundtrip | baseline-v2__l1-bridge-roundtrip__r1__2026-12-26T14-27-36-157Z__94450 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v2__l1-debugger-lifecycle-contract__r1__2026-12-26T14-27-41-835Z__94450 | n/a | pass |
| l1-eval-trace | baseline-v2__l1-eval-trace__r1__2026-12-26T14-31-26-008Z__94450 | n/a | pass |
| l1-lifecycle-contract | baseline-v2__l1-lifecycle-contract__r1__2026-12-26T14-27-41-777Z__94450 | n/a | pass |
| l1-m3-helpers | baseline-v2__l1-m3-helpers__r1__2026-12-26T14-27-36-092Z__94450 | n/a | pass |
| l1-presentation-meta | baseline-v2__l1-presentation-meta__r1__2026-12-26T14-27-41-890Z__94450 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v2__l1-site-auth-auto-denied__r1__2026-12-26T14-31-26-068Z__94450 | n/a | pass |
| l1-snapshot-and-sites | baseline-v2__l1-snapshot-and-sites__r1__2026-12-26T14-27-35-956Z__94450 | n/a | pass |
| l1-tab-queue | baseline-v2__l1-tab-queue__r1__2026-12-26T14-27-41-617Z__94450 | n/a | pass |
| l1-tabs-create-auth | baseline-v2__l1-tabs-create-auth__r1__2026-12-26T14-31-26-115Z__94450 | n/a | pass |
| negative-arithmetic | baseline-v2__negative-arithmetic__r1__2026-12-26T14-31-00-680Z__94450 | session-e2aca85e-2218-4192-903d-b4fe67d797d0 | pass |
| negative-arithmetic | baseline-v2__negative-arithmetic__r2__2026-12-26T14-31-02-616Z__94450 | session-4ce196e0-29fb-4121-b9b1-2b53eb2be47e | pass |
| negative-arithmetic | baseline-v2__negative-arithmetic__r3__2026-12-26T14-31-04-362Z__94450 | session-c74d5435-7afa-4e07-8360-4364a504894a | pass |
| negative-france | baseline-v2__negative-france__r1__2026-12-26T14-31-20-720Z__94450 | session-90702f84-0e7a-4b58-b1d1-e76d4ba37d68 | pass |
| negative-france | baseline-v2__negative-france__r2__2026-12-26T14-31-22-616Z__94450 | session-3fd5cec3-0e6d-415c-a6b5-b488157e498c | pass |
| negative-france | baseline-v2__negative-france__r3__2026-12-26T14-31-24-400Z__94450 | session-317e8f56-fc06-4ddc-aa7b-138e5ffdd966 | pass |
| negative-local-html-heading | baseline-v2__negative-local-html-heading__r1__2026-12-26T14-31-26-166Z__94450 | session-72cc245a-927f-4908-987f-0f34dfba9ac8 | pass |
| negative-local-html-heading | baseline-v2__negative-local-html-heading__r2__2026-12-26T14-31-28-196Z__94450 | session-dbc84704-607b-49de-b994-57d4d49f518c | pass |
| negative-local-html-heading | baseline-v2__negative-local-html-heading__r3__2026-12-26T14-31-30-500Z__94450 | session-68545dc5-7330-4b59-a94b-39c25229fef0 | pass |
| negative-local-html-title | baseline-v2__negative-local-html-title__r1__2026-12-26T14-31-33-124Z__94450 | session-0f2860a7-01ea-42cf-af58-cbe316a19f73 | pass |
| negative-local-html-title | baseline-v2__negative-local-html-title__r2__2026-12-26T14-31-35-338Z__94450 | session-e06a1e49-c9c2-4e7b-bdcd-588b5534739e | pass |
| negative-local-html-title | baseline-v2__negative-local-html-title__r3__2026-12-26T14-31-38-081Z__94450 | session-cacab8fb-720a-4db4-b042-55319a07b9d6 | pass |
| negative-package-version | baseline-v2__negative-package-version__r1__2026-12-26T14-31-13-603Z__94450 | session-d5f6a52f-b30e-40b2-b502-badb41546c58 | pass |
| negative-package-version | baseline-v2__negative-package-version__r2__2026-12-26T14-31-16-001Z__94450 | session-2b7eaaa9-cbb5-43ff-a0d3-b2d4163b6da4 | pass |
| negative-package-version | baseline-v2__negative-package-version__r3__2026-12-26T14-31-18-614Z__94450 | session-1205b0db-13bc-4191-ae16-408251e92594 | pass |
| negative-readme-heading | baseline-v2__negative-readme-heading__r1__2026-12-26T14-31-06-168Z__94450 | session-3828f16e-f075-4dbc-8858-5d3c90517a33 | pass |
| negative-readme-heading | baseline-v2__negative-readme-heading__r2__2026-12-26T14-31-08-415Z__94450 | session-76e477ef-8efe-4d4a-87ea-ebc3931b4d70 | pass |
| negative-readme-heading | baseline-v2__negative-readme-heading__r3__2026-12-26T14-31-11-524Z__94450 | session-d3c5d76e-25be-4248-9796-24433cbea4df | pass |

