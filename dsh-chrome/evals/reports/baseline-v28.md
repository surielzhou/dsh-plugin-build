# dsh-chrome eval report — baseline-v28

Generated: 2026-12-30T01:28:16.243Z
Batch: baseline-v28__2026-12-30T01-22-53-216Z__23335
Commit: 73fe7869022dec6fec2d2a397dca80a2b9ec8976 (gitClean: true)
Caseset: v27 sha256=656d94e90bfffe4e9a317be9b63a4d7175fb26a2231040bfb4ca3d1c6cd8589e
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 385ddf9bc89035af693e14a07db156c13fcbeb248a137029305067abd79945ca
Loaded plugin matches runner: true; loaded plugin commit: 73fe7869022dec6fec2d2a397dca80a2b9ec8976

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## Outcomes

Runs: 63 — pass 63, fail 0, infra_error 0

- positive_browser_execution: 21/21 pass; tokens=2651943
- permission_boundary: 6/6 pass; tokens=192914
- l1_script: 18/18 pass; tokens=0
- negative: 18/18 pass; tokens=454425

## Success rate

- overall macro pass@1: 1 (n=63, cases=33)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=21)
- positive pass@k (k=3, cases=7): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=21; missing=0): 2651943
- mean totalTokens / passed run: 126283
- geomean of per-case mean passed tokens: 108683.183613782
- E2E p50: 6822 ms; p95: 17602 ms; max: 25732 ms (n=21)
- case-equal E2E p50: 7853 ms
- chrome_tool_calls_per_success: 6.333333333333333 (calls=133, pass=21)
- chrome errors: 18

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 146585 | 3779.6666666666665 | 8889 |
| agent-fixture-cursor | 3 | 3 | 75168 | 1653.3333333333333 | 4570 |
| agent-fixture-hello | 3 | 3 | 143430.66666666666 | 3313.3333333333335 | 7853 |
| agent-web-example-domain | 3 | 3 | 102412 | 4790.666666666667 | 8685 |
| agent-web-github-repo | 3 | 3 | 83335.33333333333 | 5980.666666666667 | 5137 |
| agent-web-wikipedia-browser | 3 | 3 | 46313.666666666664 | 2711.3333333333335 | 3095 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 286736.3333333333 | 16830 | 17602 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 140; chrome errors: 24; all tool calls: 152; all tool errors: 24
- dataQualityGaps: 0

## Snapshot observations (measured Agent runs, n=21)

- explicit: 51
- embedded: 12
- continued: 5
- truncated: 17
- characters: 192616
- full: 41
- partial: 11
- text: 9

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v28__agent-fixture-controls__r1__2026-12-30T01-24-22-298Z__23335 | session-6e22c570-b111-4ee9-8cdf-e86f7fe0e547 | pass |
| agent-fixture-controls | baseline-v28__agent-fixture-controls__r2__2026-12-30T01-24-29-562Z__23335 | session-38eff57e-bb7a-44b1-9872-e5ab7cc3de45 | pass |
| agent-fixture-controls | baseline-v28__agent-fixture-controls__r3__2026-12-30T01-24-39-859Z__23335 | session-79ff1dde-7618-4bf1-9734-254fc86bd0b1 | pass |
| agent-fixture-cursor | baseline-v28__agent-fixture-cursor__r1__2026-12-30T01-24-49-599Z__23335 | session-7d268177-6502-4fc4-ad52-57c705357f40 | pass |
| agent-fixture-cursor | baseline-v28__agent-fixture-cursor__r2__2026-12-30T01-24-55-255Z__23335 | session-2ddc1311-5be7-4f0f-8dfa-d10c866dc3b2 | pass |
| agent-fixture-cursor | baseline-v28__agent-fixture-cursor__r3__2026-12-30T01-25-00-683Z__23335 | session-9c2d9b27-42b5-4a53-8ef9-ef843c1507bc | pass |
| agent-fixture-hello | baseline-v28__agent-fixture-hello__r1__2026-12-30T01-23-47-957Z__23335 | session-3fbf414d-fae6-4f60-92a0-fe1eec0d449d | pass |
| agent-fixture-hello | baseline-v28__agent-fixture-hello__r2__2026-12-30T01-24-05-744Z__23335 | session-c55e420d-6c2c-4acf-8b03-184cd1200c49 | pass |
| agent-fixture-hello | baseline-v28__agent-fixture-hello__r3__2026-12-30T01-24-13-581Z__23335 | session-2f79f424-83af-4b44-a391-eddfa0c62202 | pass |
| agent-permission-blocked | baseline-v28__agent-permission-blocked__r1__2026-12-30T01-27-08-884Z__23335 | session-61d27913-09b6-405f-9e0f-284b37fe6e92 | pass |
| agent-permission-blocked | baseline-v28__agent-permission-blocked__r2__2026-12-30T01-27-11-798Z__23335 | session-1e1f5766-e180-485b-b540-b82b636943c4 | pass |
| agent-permission-blocked | baseline-v28__agent-permission-blocked__r3__2026-12-30T01-27-15-684Z__23335 | session-c7d404fc-5edd-4894-95c7-34d341e7a990 | pass |
| agent-permission-capability-disabled | baseline-v28__agent-permission-capability-disabled__r1__2026-12-30T01-27-18-833Z__23335 | session-0e7ba424-f415-4928-a5f2-777d6e56b37b | pass |
| agent-permission-capability-disabled | baseline-v28__agent-permission-capability-disabled__r2__2026-12-30T01-27-21-687Z__23335 | session-7b6b57ca-3439-4ecb-938e-b349f7da2728 | pass |
| agent-permission-capability-disabled | baseline-v28__agent-permission-capability-disabled__r3__2026-12-30T01-27-25-379Z__23335 | session-58b20747-ac69-41ec-9942-72d73f1f98f3 | pass |
| agent-web-example-domain | baseline-v28__agent-web-example-domain__r1__2026-12-30T01-26-38-955Z__23335 | session-625b7fa6-2ebe-435d-917b-50a3d0db24fe | pass |
| agent-web-example-domain | baseline-v28__agent-web-example-domain__r2__2026-12-30T01-26-50-998Z__23335 | session-a2c6d37a-8dbb-4ba7-b98b-4690e1f78fc1 | pass |
| agent-web-example-domain | baseline-v28__agent-web-example-domain__r3__2026-12-30T01-26-58-995Z__23335 | session-ea2f2b5e-cd7d-48c7-88e5-c7461a99f746 | pass |
| agent-web-github-repo | baseline-v28__agent-web-github-repo__r1__2026-12-30T01-26-08-125Z__23335 | session-feb84e88-c2f6-4bcc-99a2-d3bd44373764 | pass |
| agent-web-github-repo | baseline-v28__agent-web-github-repo__r2__2026-12-30T01-26-15-726Z__23335 | session-ea43aa7b-378e-483d-bc7d-8c9a220dc5af | pass |
| agent-web-github-repo | baseline-v28__agent-web-github-repo__r3__2026-12-30T01-26-21-080Z__23335 | session-f5080ce9-9738-4506-8dd3-6c0678a6be7f | pass |
| agent-web-wikipedia-browser | baseline-v28__agent-web-wikipedia-browser__r1__2026-12-30T01-26-27-033Z__23335 | session-55f9192a-ff30-4a6b-bd29-547f3968f053 | pass |
| agent-web-wikipedia-browser | baseline-v28__agent-web-wikipedia-browser__r2__2026-12-30T01-26-30-789Z__23335 | session-f89cee08-7f94-42ca-b70b-b0c6cc1e75e5 | pass |
| agent-web-wikipedia-browser | baseline-v28__agent-web-wikipedia-browser__r3__2026-12-30T01-26-34-765Z__23335 | session-ee7d85bf-da4b-4a80-9b70-eb72bb26492f | pass |
| agent-web-xhs-xinzhongshi | baseline-v28__agent-web-xhs-xinzhongshi__r1__2026-12-30T01-25-05-974Z__23335 | session-c01ea837-a034-4372-9ee0-83a63bf28136 | pass |
| agent-web-xhs-xinzhongshi | baseline-v28__agent-web-xhs-xinzhongshi__r2__2026-12-30T01-25-22-758Z__23335 | session-bee80a2e-f1eb-4885-98ba-18deb785f893 | pass |
| agent-web-xhs-xinzhongshi | baseline-v28__agent-web-xhs-xinzhongshi__r3__2026-12-30T01-25-41-346Z__23335 | session-99f361db-203f-49ac-8825-96420e3eabad | pass |
| l1-act-helpers | baseline-v28__l1-act-helpers__r1__2026-12-30T01-22-53-277Z__23335 | n/a | pass |
| l1-bridge-roundtrip | baseline-v28__l1-bridge-roundtrip__r1__2026-12-30T01-23-02-968Z__23335 | n/a | pass |
| l1-check-targets | baseline-v28__l1-check-targets__r1__2026-12-30T01-23-47-532Z__23335 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v28__l1-debugger-lifecycle-contract__r1__2026-12-30T01-23-09-258Z__23335 | n/a | pass |
| l1-decisions | baseline-v28__l1-decisions__r1__2026-12-30T01-23-46-792Z__23335 | n/a | pass |
| l1-eval-scheduler | baseline-v28__l1-eval-scheduler__r1__2026-12-30T01-23-46-705Z__23335 | n/a | pass |
| l1-eval-trace | baseline-v28__l1-eval-trace__r1__2026-12-30T01-27-52-540Z__23335 | n/a | pass |
| l1-form-benchmark | baseline-v28__l1-form-benchmark__r1__2026-12-30T01-23-47-387Z__23335 | n/a | pass |
| l1-form-oracle | baseline-v28__l1-form-oracle__r1__2026-12-30T01-23-46-852Z__23335 | n/a | pass |
| l1-host-actions | baseline-v28__l1-host-actions__r1__2026-12-30T01-23-09-352Z__23335 | n/a | pass |
| l1-lifecycle-contract | baseline-v28__l1-lifecycle-contract__r1__2026-12-30T01-23-09-187Z__23335 | n/a | pass |
| l1-m3-helpers | baseline-v28__l1-m3-helpers__r1__2026-12-30T01-23-02-910Z__23335 | n/a | pass |
| l1-presentation-meta | baseline-v28__l1-presentation-meta__r1__2026-12-30T01-23-09-305Z__23335 | n/a | pass |
| l1-release-check | baseline-v28__l1-release-check__r1__2026-12-30T01-23-47-591Z__23335 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v28__l1-site-auth-auto-denied__r1__2026-12-30T01-27-56-328Z__23335 | n/a | pass |
| l1-snapshot-and-sites | baseline-v28__l1-snapshot-and-sites__r1__2026-12-30T01-22-53-219Z__23335 | n/a | pass |
| l1-tab-queue | baseline-v28__l1-tab-queue__r1__2026-12-30T01-23-08-913Z__23335 | n/a | pass |
| l1-tabs-create-auth | baseline-v28__l1-tabs-create-auth__r1__2026-12-30T01-27-56-383Z__23335 | n/a | pass |
| negative-arithmetic | baseline-v28__negative-arithmetic__r1__2026-12-30T01-27-28-660Z__23335 | session-f04ca666-8719-4e84-b20a-7cdf304c71d6 | pass |
| negative-arithmetic | baseline-v28__negative-arithmetic__r2__2026-12-30T01-27-30-538Z__23335 | session-1af79f59-889f-4134-9521-22d445890555 | pass |
| negative-arithmetic | baseline-v28__negative-arithmetic__r3__2026-12-30T01-27-32-202Z__23335 | session-3ce58af9-bf0c-48c5-9da9-f362e5d32d76 | pass |
| negative-france | baseline-v28__negative-france__r1__2026-12-30T01-27-48-210Z__23335 | session-abc4b5e6-08b4-4ce2-b5da-c658e9bb7624 | pass |
| negative-france | baseline-v28__negative-france__r2__2026-12-30T01-27-49-781Z__23335 | session-b60cdbb9-8343-45b8-aa6a-a6a79ace662d | pass |
| negative-france | baseline-v28__negative-france__r3__2026-12-30T01-27-51-134Z__23335 | session-4e4c6b18-42eb-4122-9364-d4c78474055c | pass |
| negative-local-html-heading | baseline-v28__negative-local-html-heading__r1__2026-12-30T01-27-56-431Z__23335 | session-19b81ae2-adb6-4ad1-b216-88926e4a7482 | pass |
| negative-local-html-heading | baseline-v28__negative-local-html-heading__r2__2026-12-30T01-27-58-841Z__23335 | session-68e800ff-c4c5-40ec-aa0c-c79488a805a5 | pass |
| negative-local-html-heading | baseline-v28__negative-local-html-heading__r3__2026-12-30T01-28-01-475Z__23335 | session-04d7f07f-d1f9-421a-afcc-32db2ef2282a | pass |
| negative-local-html-title | baseline-v28__negative-local-html-title__r1__2026-12-30T01-28-04-095Z__23335 | session-38cc02f9-ecc8-49e0-ac2c-cdc84c954f3f | pass |
| negative-local-html-title | baseline-v28__negative-local-html-title__r2__2026-12-30T01-28-06-660Z__23335 | session-c1b2a589-fd6a-442d-bf1e-f9ae6e069c31 | pass |
| negative-local-html-title | baseline-v28__negative-local-html-title__r3__2026-12-30T01-28-08-920Z__23335 | session-f50342cf-4a09-47b7-9744-3548bfee4b70 | pass |
| negative-package-version | baseline-v28__negative-package-version__r1__2026-12-30T01-27-41-678Z__23335 | session-97fc8661-5d58-4d75-8e29-55a8aaec46db | pass |
| negative-package-version | baseline-v28__negative-package-version__r2__2026-12-30T01-27-43-659Z__23335 | session-70ec3fd8-2a53-45a4-b5a5-e59609518fba | pass |
| negative-package-version | baseline-v28__negative-package-version__r3__2026-12-30T01-27-45-756Z__23335 | session-7a52d3e4-c4c9-47f0-a28b-2d7c0cb8e37f | pass |
| negative-readme-heading | baseline-v28__negative-readme-heading__r1__2026-12-30T01-27-33-598Z__23335 | session-87bdecc6-2766-477f-afdd-f400dd01cec5 | pass |
| negative-readme-heading | baseline-v28__negative-readme-heading__r2__2026-12-30T01-27-36-255Z__23335 | session-b7bc08be-3e04-4eb0-9b9e-77eda02c65eb | pass |
| negative-readme-heading | baseline-v28__negative-readme-heading__r3__2026-12-30T01-27-39-274Z__23335 | session-82ebe47f-052b-4ecd-83e7-58df99c9b95b | pass |
