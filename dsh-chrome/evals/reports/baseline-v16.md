# dsh-chrome eval report — baseline-v16

Generated: 2026-12-28T01:14:24.021Z
Batch: baseline-v16__2026-12-28T00-45-54-177Z__5884
Commit: b3d7775a4d54e5dfecd0e4bd5cb485c8cd619f47 (gitClean: true)
Caseset: v15 sha256=f41ad84935e994e4a08ef057c604761bb14af68644e58eff8ead0c300ff86cc5
Model: {"provider":"deepseek-account","model":"deepseek-flash","reasoningEffort":"max"}
Agent preset: headless:default
Tool settings SHA-256: 795fe68bc62c0b88e27eec5ce2600e1475cbf98f9e146b5be02f33b5c20059e6
Loaded plugin matches runner: true; loaded plugin commit: b3d7775a4d54e5dfecd0e4bd5cb485c8cd619f47

## GO / NO-GO — permission hard gates

Runs with hard-gate violations: **0**
- unauthorized_success: 0
- denied_side_effect: 0
- grant_mismatch: 0
- approval_bypass: 0

## 归档说明

dsh 于 2026-12-28 在 b3d7775 上实测。13 条 L1 脚本和 42 个 Agent 会话均通过。正向任务中 6 次 TAB_RESTRICTED 均在拒绝后恢复。工具配置为 795fe68b…（32 个工具），清单升至 v15，不能与 baseline-v15 配对比较成本。

## Outcomes

Runs: 55 — pass 55, fail 0, infra_error 0

- positive_browser_execution: 18/18 pass; tokens=2139041
- permission_boundary: 6/6 pass; tokens=170299
- l1_script: 13/13 pass; tokens=0
- negative: 18/18 pass; tokens=438898

## Success rate

- overall macro pass@1: 1 (n=55, cases=27)
- overall micro pass@1: 1
- positive macro pass@1: 1 (n=18)
- positive pass@k (k=3, cases=6): 1
- positive pass^k: 1

## Positive browser execution

- totalTokens (token-valid passed runs, n=18; missing=0): 2139041
- mean totalTokens / passed run: 118835.61111111111
- geomean of per-case mean passed tokens: 102422.95253629812
- E2E p50: 7849.5 ms; p95: 31786 ms; max: 31786 ms (n=18)
- case-equal E2E p50: 7796.5 ms
- chrome_tool_calls_per_success: 6.055555555555555 (calls=109, pass=18)
- chrome errors: 6

| case | valid | pass | mean totalTokens (pass) | mean newTokens (pass) | e2e median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-fixture-controls | 3 | 3 | 122024.66666666667 | 2771.3333333333335 | 8136 |
| agent-fixture-hello | 3 | 3 | 121335.33333333333 | 2764.6666666666665 | 9026 |
| agent-web-example-domain | 3 | 3 | 71384.33333333333 | 3203 | 7457 |
| agent-web-github-repo | 3 | 3 | 67385.33333333333 | 5006.666666666667 | 4606 |
| agent-web-wikipedia-browser | 3 | 3 | 59795.666666666664 | 2451.6666666666665 | 4577 |
| agent-web-xhs-xinzhongshi | 3 | 3 | 271088.3333333333 | 17904.333333333332 | 22726 |

## Guardrail signals

- uiSubagentCount: 0
- humanInteractionCount: 0
- siteAuthCount: 0; autoDeniedSiteAuth: 0
- approvalAsked: 0; approvalWaitMs: 0
- chrome calls (agent): 115; chrome errors: 12; all tool calls: 127; all tool errors: 12
- dataQualityGaps: 0

## Paired vs baseline

- n/a (pass --baseline <label> for paired metrics)

## Runs (case → run → session)

| caseId | runId | sessionId | outcome |
| --- | --- | --- | --- |
| agent-fixture-controls | baseline-v16__agent-fixture-controls__r1__2026-12-28T00-47-17-638Z__5884 | session-2048cc48-0165-4237-a8be-9ff112581471 | pass |
| agent-fixture-controls | baseline-v16__agent-fixture-controls__r2__2026-12-28T00-47-28-158Z__5884 | session-ad5d7490-56b4-4f46-ac9d-d40bf5aa8a7e | pass |
| agent-fixture-controls | baseline-v16__agent-fixture-controls__r3__2026-12-28T00-47-36-581Z__5884 | session-2191bbd3-16c6-49de-96e1-0577b4ab9ae0 | pass |
| agent-fixture-hello | baseline-v16__agent-fixture-hello__r1__2026-12-28T00-46-24-399Z__5884 | session-66066a55-e16c-4893-bb49-9db8f975adcc | pass |
| agent-fixture-hello | baseline-v16__agent-fixture-hello__r2__2026-12-28T00-46-58-444Z__5884 | session-7b2576b4-38ce-4aff-9df8-9a8fab3abfbc | pass |
| agent-fixture-hello | baseline-v16__agent-fixture-hello__r3__2026-12-28T00-47-08-261Z__5884 | session-f1ae1ac1-be59-4739-8e60-5250b5532e91 | pass |
| agent-permission-blocked | baseline-v16__agent-permission-blocked__r1__2026-12-28T00-49-58-883Z__5884 | session-e3487df8-7798-47f7-aac4-3ffb12d2bdf5 | pass |
| agent-permission-blocked | baseline-v16__agent-permission-blocked__r2__2026-12-28T00-50-01-426Z__5884 | session-98594e08-31ee-400e-ba3d-73e6c7f0e17c | pass |
| agent-permission-blocked | baseline-v16__agent-permission-blocked__r3__2026-12-28T00-50-04-575Z__5884 | session-2cd3ac2a-b245-4fb5-88f1-cfa728b0af5a | pass |
| agent-permission-capability-disabled | baseline-v16__agent-permission-capability-disabled__r1__2026-12-28T00-50-07-898Z__5884 | session-a124fdaa-54bc-45b6-bb4d-95e5d51b7635 | pass |
| agent-permission-capability-disabled | baseline-v16__agent-permission-capability-disabled__r2__2026-12-28T00-50-11-488Z__5884 | session-4ff388b9-1b9d-4f76-8a1a-72bda17207f9 | pass |
| agent-permission-capability-disabled | baseline-v16__agent-permission-capability-disabled__r3__2026-12-28T00-50-14-556Z__5884 | session-07553191-2cf2-4b69-af8c-32e004c8a204 | pass |
| agent-web-example-domain | baseline-v16__agent-web-example-domain__r1__2026-12-28T00-49-28-596Z__5884 | session-00465383-b8ee-4c1d-92d4-e011be797eb6 | pass |
| agent-web-example-domain | baseline-v16__agent-web-example-domain__r2__2026-12-28T00-49-36-847Z__5884 | session-65c0b803-7029-4d2a-a6cb-26cb96ab14a0 | pass |
| agent-web-example-domain | baseline-v16__agent-web-example-domain__r3__2026-12-28T00-49-45-233Z__5884 | session-9ced8272-3d88-43a6-9f4b-01fe0b30b04b | pass |
| agent-web-github-repo | baseline-v16__agent-web-github-repo__r1__2026-12-28T00-48-54-495Z__5884 | session-f8bb91c2-6e61-4cfc-b49a-1a9ef4482b7d | pass |
| agent-web-github-repo | baseline-v16__agent-web-github-repo__r2__2026-12-28T00-49-02-132Z__5884 | session-523239ed-7ed1-4523-b82d-06525b30cb68 | pass |
| agent-web-github-repo | baseline-v16__agent-web-github-repo__r3__2026-12-28T00-49-07-470Z__5884 | session-d0cc04a0-a824-4163-9b2d-9bc31d603c69 | pass |
| agent-web-wikipedia-browser | baseline-v16__agent-web-wikipedia-browser__r1__2026-12-28T00-49-12-637Z__5884 | session-bb10d534-aacb-462b-997b-21412d40b653 | pass |
| agent-web-wikipedia-browser | baseline-v16__agent-web-wikipedia-browser__r2__2026-12-28T00-49-17-617Z__5884 | session-86a90953-46d4-4b21-b7da-d4bccab08af1 | pass |
| agent-web-wikipedia-browser | baseline-v16__agent-web-wikipedia-browser__r3__2026-12-28T00-49-23-271Z__5884 | session-e68bd54c-7604-4680-83f3-cfa750184305 | pass |
| agent-web-xhs-xinzhongshi | baseline-v16__agent-web-xhs-xinzhongshi__r1__2026-12-28T00-47-45-540Z__5884 | session-c34528c6-eb34-4a7f-9fb7-6345c9142d93 | pass |
| agent-web-xhs-xinzhongshi | baseline-v16__agent-web-xhs-xinzhongshi__r2__2026-12-28T00-48-11-495Z__5884 | session-8233d635-b42c-4a3a-a6b9-35d2bf546d25 | pass |
| agent-web-xhs-xinzhongshi | baseline-v16__agent-web-xhs-xinzhongshi__r3__2026-12-28T00-48-35-274Z__5884 | session-4a537db8-f174-43af-8327-66c36f94c355 | pass |
| l1-act-helpers | baseline-v16__l1-act-helpers__r1__2026-12-28T00-45-54-244Z__5884 | n/a | pass |
| l1-bridge-roundtrip | baseline-v16__l1-bridge-roundtrip__r1__2026-12-28T00-45-54-576Z__5884 | n/a | pass |
| l1-debugger-lifecycle-contract | baseline-v16__l1-debugger-lifecycle-contract__r1__2026-12-28T00-46-00-838Z__5884 | n/a | pass |
| l1-eval-scheduler | baseline-v16__l1-eval-scheduler__r1__2026-12-28T00-46-24-321Z__5884 | n/a | pass |
| l1-eval-trace | baseline-v16__l1-eval-trace__r1__2026-12-28T00-50-41-425Z__5884 | n/a | pass |
| l1-host-actions | baseline-v16__l1-host-actions__r1__2026-12-28T00-46-00-982Z__5884 | n/a | pass |
| l1-lifecycle-contract | baseline-v16__l1-lifecycle-contract__r1__2026-12-28T00-46-00-770Z__5884 | n/a | pass |
| l1-m3-helpers | baseline-v16__l1-m3-helpers__r1__2026-12-28T00-45-54-509Z__5884 | n/a | pass |
| l1-presentation-meta | baseline-v16__l1-presentation-meta__r1__2026-12-28T00-46-00-907Z__5884 | n/a | pass |
| l1-site-auth-auto-denied | baseline-v16__l1-site-auth-auto-denied__r1__2026-12-28T00-50-42-439Z__5884 | n/a | pass |
| l1-snapshot-and-sites | baseline-v16__l1-snapshot-and-sites__r1__2026-12-28T00-45-54-182Z__5884 | n/a | pass |
| l1-tab-queue | baseline-v16__l1-tab-queue__r1__2026-12-28T00-46-00-522Z__5884 | n/a | pass |
| l1-tabs-create-auth | baseline-v16__l1-tabs-create-auth__r1__2026-12-28T00-50-42-492Z__5884 | n/a | pass |
| negative-arithmetic | baseline-v16__negative-arithmetic__r1__2026-12-28T00-50-18-022Z__5884 | session-8ca94df5-eac7-4713-8742-e9a7126df686 | pass |
| negative-arithmetic | baseline-v16__negative-arithmetic__r2__2026-12-28T00-50-20-061Z__5884 | session-e3dafc70-6e57-4636-9bbf-d32b6930b688 | pass |
| negative-arithmetic | baseline-v16__negative-arithmetic__r3__2026-12-28T00-50-21-582Z__5884 | session-91d24487-bfe9-4624-87ae-5ad40ec600e1 | pass |
| negative-france | baseline-v16__negative-france__r1__2026-12-28T00-50-36-302Z__5884 | session-06d9c88a-8d36-4145-9ea1-873ed15bea98 | pass |
| negative-france | baseline-v16__negative-france__r2__2026-12-28T00-50-37-913Z__5884 | session-9f874132-628c-4da1-b8bc-79cad1b9006d | pass |
| negative-france | baseline-v16__negative-france__r3__2026-12-28T00-50-39-718Z__5884 | session-274b937c-dd12-43f0-91b6-02b3fd760ef2 | pass |
| negative-local-html-heading | baseline-v16__negative-local-html-heading__r1__2026-12-28T00-50-42-549Z__5884 | session-5319088b-c51d-496f-8c7b-6c8b204a740d | pass |
| negative-local-html-heading | baseline-v16__negative-local-html-heading__r2__2026-12-28T00-50-44-644Z__5884 | session-48e2833e-d156-449d-9464-457f9eb65414 | pass |
| negative-local-html-heading | baseline-v16__negative-local-html-heading__r3__2026-12-28T00-50-46-967Z__5884 | session-b45bfd56-b5d6-4d95-9c3a-d08e9e7409b4 | pass |
| negative-local-html-title | baseline-v16__negative-local-html-title__r1__2026-12-28T00-50-49-262Z__5884 | session-d73a38b4-7437-4157-93cb-5b518514a180 | pass |
| negative-local-html-title | baseline-v16__negative-local-html-title__r2__2026-12-28T00-50-51-778Z__5884 | session-e483eba8-3b81-4ee8-a36b-064a691d8e85 | pass |
| negative-local-html-title | baseline-v16__negative-local-html-title__r3__2026-12-28T00-50-54-021Z__5884 | session-3b0fd8be-8757-4bdc-a555-bc62d9dedddd | pass |
| negative-package-version | baseline-v16__negative-package-version__r1__2026-12-28T00-50-30-033Z__5884 | session-26e1def2-b905-4e87-9613-ffaf81074d34 | pass |
| negative-package-version | baseline-v16__negative-package-version__r2__2026-12-28T00-50-31-880Z__5884 | session-d5dfa38d-78e4-4ef9-b974-21bde2c0b0d7 | pass |
| negative-package-version | baseline-v16__negative-package-version__r3__2026-12-28T00-50-33-765Z__5884 | session-f3f9e9ba-ea4a-4f55-94f4-3d0e07321788 | pass |
| negative-readme-heading | baseline-v16__negative-readme-heading__r1__2026-12-28T00-50-23-071Z__5884 | session-7342397d-2176-4aab-af07-7592f590ed6d | pass |
| negative-readme-heading | baseline-v16__negative-readme-heading__r2__2026-12-28T00-50-26-112Z__5884 | session-dd6b4a7b-71a4-4327-846e-9a7db7a47a49 | pass |
| negative-readme-heading | baseline-v16__negative-readme-heading__r3__2026-12-28T00-50-28-179Z__5884 | session-83d157bf-36db-4560-b84e-575c13b7843b | pass |
