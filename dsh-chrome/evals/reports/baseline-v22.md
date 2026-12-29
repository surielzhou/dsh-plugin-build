# dsh-chrome eval report — baseline-v22

Generated: 2026-12-29T16:15:50.936Z
Batch: baseline-v22__2026-12-29T16-07-43-277Z__74230
Commit: 345eebd66f0e3d70abbde6091606c584bd593ed7 (gitClean: true)
Caseset: v21 sha256=b9e374df63e02f8dbf2945c85ab67cdd47d35e7411ba9d044ddd3d07c1800583
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 89bc835c4d3418bc600d3d9d735c931cd0b813838f0d0c6409e3ffc84df484bc
Loaded plugin matches runner: true; loaded plugin commit: 345eebd66f0e3d70abbde6091606c584bd593ed7

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 58 — pass 58, fail 0, infra_error 0

- positive_browser_execution: 21/21 pass; tokens=3254948
- permission_boundary: 6/6 pass; tokens=205489
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=444956

## Success rate

- overall macro pass@1: 1 (n=58, cases=28)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=21)
- positive pass@k (k=3, cases=7): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=21; missing=0): 3254948
- mean totalTokens / passed run: 154997.52380952382
- geomean of per-case mean passed tokens: 121997.53348093877
- E2E p50: 8764 ms; p95: 33916 ms; max: 120141 ms (n=21)
- case-equal E2E p50: 8764 ms
- chrome_tool_calls_per_success: 7.619047619047619 (calls=160, pass=21)
- chrome errors: 27

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 207082.66666666666 | 5610.666666666667 | 15402 |
| agent-fixture-cursor | 3 | 3 | 73996.66666666667 | 1634 | 4556 |
| agent-fixture-hello | 3 | 3 | 169978 | 3919.3333333333335 | 17610 |
| agent-web-example-domain | 3 | 3 | 78063 | 3823 | 8764 |
| agent-web-github-repo | 3 | 3 | 74983.66666666667 | 5140.333333333333 | 4768 |
| agent-web-wikipedia-browser | 3 | 3 | 63155 | 4317.666666666667 | 4389 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 417723.6666666667 | 19899.666666666668 | 30129 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 168; chrome errors: 33; all tool calls: 180; all tool errors: 33
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=21)

- explicit: 60
- embedded: 18
- continued: 5
- truncated: 20
- characters: 206974
- full: 51
- partial: 16
- text: 9

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v22__agent-fixture-controls__r1__2026-12-29T16-11-08-194Z__74230 | session-55ba99d5-ce59-4579-b291-09c0d042f0cc | pass |
| agent-fixture-controls | baseline-v22__agent-fixture-controls__r2__2026-12-29T16-11-24-597Z__74230 | session-375fb023-dba8-4b69-89ab-2aa360317e1f | pass |
| agent-fixture-controls | baseline-v22__agent-fixture-controls__r3__2026-12-29T16-11-37-556Z__74230 | session-9fef81fa-b1b2-440c-8857-9ddeb811cff6 | pass |
| agent-fixture-cursor | baseline-v22__agent-fixture-cursor__r1__2026-12-29T16-11-56-943Z__74230 | session-2560bd52-1dc0-48e8-b940-c422fae6d8fe | pass |
| agent-fixture-cursor | baseline-v22__agent-fixture-cursor__r2__2026-12-29T16-12-03-090Z__74230 | session-9167ae4b-459b-456f-9d6e-e2b5608640f1 | pass |
| agent-fixture-cursor | baseline-v22__agent-fixture-cursor__r3__2026-12-29T16-12-08-444Z__74230 | session-0c4dae6e-3cd6-4d88-a660-f307310cba9d | pass |
| agent-fixture-hello | baseline-v22__agent-fixture-hello__r1__2026-12-29T16-08-34-778Z__74230 | session-bace495e-c4bb-44a9-884f-f4b8ce6a55e8 | pass |
| agent-fixture-hello | baseline-v22__agent-fixture-hello__r2__2026-12-29T16-08-55-132Z__74230 | session-b8616048-db9f-4aad-b582-a37d56f3fd57 | pass |
| agent-fixture-hello | baseline-v22__agent-fixture-hello__r3__2026-12-29T16-10-56-109Z__74230 | session-eb52a8be-fd68-4246-ba3e-53d172644baa | pass |
| agent-permission-blocked | baseline-v22__agent-permission-blocked__r1__2026-12-29T16-14-40-512Z__74230 | session-6f503bbb-a353-4221-88da-4e63c632b53c | pass |
| agent-permission-blocked | baseline-v22__agent-permission-blocked__r2__2026-12-29T16-14-44-664Z__74230 | session-3c5a4401-c5cb-4520-ab47-8e411193cf24 | pass |
| agent-permission-blocked | baseline-v22__agent-permission-blocked__r3__2026-12-29T16-14-47-074Z__74230 | session-856e55d7-bfcb-4356-94d0-3a35cc1e16fc | pass |
| agent-permission-capability-disabled | baseline-v22__agent-permission-capability-disabled__r1__2026-12-29T16-14-51-523Z__74230 | session-b55d922c-a3c2-41ef-9e27-fecf020d904a | pass |
| agent-permission-capability-disabled | baseline-v22__agent-permission-capability-disabled__r2__2026-12-29T16-14-54-463Z__74230 | session-824aef63-24c0-4590-ac53-f3429de02258 | pass |
| agent-permission-capability-disabled | baseline-v22__agent-permission-capability-disabled__r3__2026-12-29T16-14-57-663Z__74230 | session-ba345c1d-d210-429f-a8ba-61e27929b584 | pass |
| agent-web-example-domain | baseline-v22__agent-web-example-domain__r1__2026-12-29T16-14-12-765Z__74230 | session-12d57286-398f-45a1-80eb-6049f515d439 | pass |
| agent-web-example-domain | baseline-v22__agent-web-example-domain__r2__2026-12-29T16-14-19-407Z__74230 | session-261fa5af-8cda-4eb1-929b-44e368ce3cdf | pass |
| agent-web-example-domain | baseline-v22__agent-web-example-domain__r3__2026-12-29T16-14-28-977Z__74230 | session-502a1e04-b04d-46c5-8f20-c06d8022162c | pass |
| agent-web-github-repo | baseline-v22__agent-web-github-repo__r1__2026-12-29T16-13-38-855Z__74230 | session-cde73e0d-615f-4d75-8e94-1a1fbfad21dc | pass |
| agent-web-github-repo | baseline-v22__agent-web-github-repo__r2__2026-12-29T16-13-45-828Z__74230 | session-4dff20e0-ccca-4ed0-bd7d-3819f13b2e6d | pass |
| agent-web-github-repo | baseline-v22__agent-web-github-repo__r3__2026-12-29T16-13-50-932Z__74230 | session-bd9f12e8-a077-4bab-8853-90e84c961eae | pass |
| agent-web-wikipedia-browser | baseline-v22__agent-web-wikipedia-browser__r1__2026-12-29T16-13-56-511Z__74230 | session-b77991d9-df0f-4a58-99fa-81d7999b0838 | pass |
| agent-web-wikipedia-browser | baseline-v22__agent-web-wikipedia-browser__r2__2026-12-29T16-14-01-996Z__74230 | session-84d60686-3c6c-4fdf-b303-990d67be6df4 | pass |
| agent-web-wikipedia-browser | baseline-v22__agent-web-wikipedia-browser__r3__2026-12-29T16-14-07-160Z__74230 | session-723015d7-b8ae-4e19-af71-6ca77fc6170d | pass |
| agent-web-xhs-xinzhongshi | baseline-v22__agent-web-xhs-xinzhongshi__r1__2026-12-29T16-12-13-721Z__74230 | session-e63d584b-e372-470d-a0cf-4f626f10bd14 | pass |
| agent-web-xhs-xinzhongshi | baseline-v22__agent-web-xhs-xinzhongshi__r2__2026-12-29T16-12-48-414Z__74230 | session-fa0030bd-07a3-4eae-9c11-d0279c9fa8ff | pass |
| agent-web-xhs-xinzhongshi | baseline-v22__agent-web-xhs-xinzhongshi__r3__2026-12-29T16-13-07-767Z__74230 | session-c6dfdeb0-7afd-4e7e-b999-40badc66356d | pass |
| l1-act-helpers | baseline-v22__l1-act-helpers__r1__2026-12-29T16-07-43-346Z__74230 | n/a | pass |
| l1-bridge-roundtrip | baseline-v22__l1-bridge-roundtrip__r1__2026-12-29T16-07-53-039Z__74230 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v22__l1-debugger-lifecycle-contract__r1__2026-12-29T16-07-59-312Z__74230 | n/a | pass |
| l1-eval-scheduler | baseline-v22__l1-eval-scheduler__r1__2026-12-29T16-08-34-704Z__74230 | n/a | pass |
| l1-eval-trace | baseline-v22__l1-eval-trace__r1__2026-12-29T16-15-25-873Z__74230 | n/a | pass |
| l1-host-actions | baseline-v22__l1-host-actions__r1__2026-12-29T16-07-59-417Z__74230 | n/a | pass |
| l1-lifecycle-contract | baseline-v22__l1-lifecycle-contract__r1__2026-12-29T16-07-59-243Z__74230 | n/a | pass |
| l1-m3-helpers | baseline-v22__l1-m3-helpers__r1__2026-12-29T16-07-52-966Z__74230 | n/a | pass |
| l1-presentation-meta | baseline-v22__l1-presentation-meta__r1__2026-12-29T16-07-59-365Z__74230 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v22__l1-site-auth-auto-denied__r1__2026-12-29T16-15-28-889Z__74230 | n/a | pass |
| l1-snapshot-and-sites | baseline-v22__l1-snapshot-and-sites__r1__2026-12-29T16-07-43-279Z__74230 | n/a | pass |
| l1-tab-queue | baseline-v22__l1-tab-queue__r1__2026-12-29T16-07-58-985Z__74230 | n/a | pass |
| l1-tabs-create-auth | baseline-v22__l1-tabs-create-auth__r1__2026-12-29T16-15-28-937Z__74230 | n/a | pass |
| negative-arithmetic | baseline-v22__negative-arithmetic__r1__2026-12-29T16-15-00-895Z__74230 | session-e73bd488-9e87-46ba-b0d4-f39b828cda44 | pass |
| negative-arithmetic | baseline-v22__negative-arithmetic__r2__2026-12-29T16-15-02-600Z__74230 | session-9fbdf61f-28c9-4831-a30c-6332e67bd1d2 | pass |
| negative-arithmetic | baseline-v22__negative-arithmetic__r3__2026-12-29T16-15-04-263Z__74230 | session-2dfb24e0-699b-4196-b8b4-b9735bb72f81 | pass |
| negative-france | baseline-v22__negative-france__r1__2026-12-29T16-15-20-786Z__74230 | session-f63c2f36-b537-4c21-8034-aea9e1941cca | pass |
| negative-france | baseline-v22__negative-france__r2__2026-12-29T16-15-22-155Z__74230 | session-432ca7ee-5d5e-4cef-98aa-7b9c1d137093 | pass |
| negative-france | baseline-v22__negative-france__r3__2026-12-29T16-15-23-992Z__74230 | session-ed826d06-8819-42c7-a2aa-99b96f30ec59 | pass |
| negative-local-html-heading | baseline-v22__negative-local-html-heading__r1__2026-12-29T16-15-28-983Z__74230 | session-76046b93-40b1-470f-bd7f-5ca184cb558a | pass |
| negative-local-html-heading | baseline-v22__negative-local-html-heading__r2__2026-12-29T16-15-31-353Z__74230 | session-44f8ce90-334c-45b3-b679-e3679d6f75cd | pass |
| negative-local-html-heading | baseline-v22__negative-local-html-heading__r3__2026-12-29T16-15-34-150Z__74230 | session-37f2675b-9db0-4db7-839a-3a7f5bcce431 | pass |
| negative-local-html-title | baseline-v22__negative-local-html-title__r1__2026-12-29T16-15-36-108Z__74230 | session-c543e7ab-320a-4985-80bf-6751d4d999bb | pass |
| negative-local-html-title | baseline-v22__negative-local-html-title__r2__2026-12-29T16-15-38-421Z__74230 | session-592d3807-dd94-49fa-bba1-4e0b2a31607b | pass |
| negative-local-html-title | baseline-v22__negative-local-html-title__r3__2026-12-29T16-15-40-601Z__74230 | session-58878d5f-9aa0-4eaf-8bc9-4a342f85cb3d | pass |
| negative-package-version | baseline-v22__negative-package-version__r1__2026-12-29T16-15-13-625Z__74230 | session-55f9dbed-0676-4d10-b0e2-d8eeb07217d4 | pass |
| negative-package-version | baseline-v22__negative-package-version__r2__2026-12-29T16-15-15-979Z__74230 | session-fc992815-346f-4dd6-a09b-b03ef00168a4 | pass |
| negative-package-version | baseline-v22__negative-package-version__r3__2026-12-29T16-15-18-197Z__74230 | session-c21ae6ec-282e-452c-9ba1-60adeec9a26f | pass |
| negative-readme-heading | baseline-v22__negative-readme-heading__r1__2026-12-29T16-15-06-273Z__74230 | session-f88883fb-1fd6-46dc-a8af-e54542b31d0e | pass |
| negative-readme-heading | baseline-v22__negative-readme-heading__r2__2026-12-29T16-15-08-656Z__74230 | session-a92f2656-eceb-4fc8-8579-22e735087d6d | pass |
| negative-readme-heading | baseline-v22__negative-readme-heading__r3__2026-12-29T16-15-10-889Z__74230 | session-82509bee-bc26-455e-b0d7-0679c25d216a | pass |
