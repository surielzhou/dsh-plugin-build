# Review wave 5 triage — main@4b282fa (2026-12-27)

Status: all 14 currently open review issues read (9 new **#32–#40** plus reopened **#10, #18, #20, #23, #28**). No fixes have been made yet. Work branch: **`fix/dsh-chrome-review-wave-5`**, created from `main@4b282fa` (the commit merged from the previous review round).

**Overall conclusion:** block new optimization candidates and any formal acceptance comparison until the P0 runtime-permission and evaluation-trust issues below are fixed and a fresh baseline is captured. `baseline-v4` is still the latest baseline, but it was measured by the old analyzer and old XHS assertion; treat it as provisional raw evidence for now rather than a comparison reference.

## P0 — permission/runtime defects

| # | Severity | Issue | What to do / acceptance |
|---|---|---|---|
| 37 | high | `chrome_download action=download` skips target URL blocklist/site authorization; can request blocked origin after high-risk approval | Align with other high-risk tools: derive target origin, check blocked before approval, set `policyContext.origins`, call `authorizeOrigin` after approval; `list` stays no-origin. Add L1 tests. This is a direct sibling of fixed #17. |
| 32 | high | After disconnect clears tab ownership, already queued `chrome_act` tasks still execute on reconnect | Bind queued slot to a connection/ownership generation; after disconnect, old queued tasks must fail with an explicit disconnect error and issue no new request; re-claim then works. Keep write-no-replay and serial queue tests. |
| 38, 28, 18 | medium | Dynamic cross-origin authorization state is incomplete: `wait`/`scroll` do not clear old refs; `wait.for` can match content from an unauthorized/blocked page; dynamic jump to already-granted B does not write B's allow audit (trace false `unauthorized_success`); trace keeps stale `stateUrl/stateTitle` after a withheld target | Unify post-action state: any origin change (even allowed / non-mutating action) invalidates old snapshot refs; `wait.for` stops polling when the live origin is unauthorized; write `afterOrigin` allow audit for a permitted dynamically reached origin; trace updates `lastInvalidatingSeq`/clears state on `originAuthorizationRequired`. Cover all combined cases. |

## P0/P1 — evaluation trust

| # | Severity | Issue | What to do / acceptance |
|---|---|---|---|
| 33 | high | Agent process exit≠0 or missing `final` event can still produce `pass` | Pass requires **exit code 0 AND final.reason.kind === 'completed'**. Missing/nonzero terminal outcomes get distinct diagnostics (ordinary fail vs infra), while timeout and hard gates keep blocking pass. |
| 34 | high | Missing `usage` is summed as zero → impossible 100% savings ratio | Do not use 0 for missing usage. Record usage completeness / missing message count; mark affected token metrics n/a or invalid; report valid n and exclude affected pairs from ratio. Preserve true zero and L1 zero-token cases. |
| 35 | high | Failed assertion `actual` (page text/URL/final answer) and exception text leak into committable reports JSON/Markdown | Report projection must whitelist safe fields only: type/result/code, runId/sessionId, counts. Strip actual/expected payload and raw gap messages; raw evidence remains only in gitignored `evals/runs`. Test with unique synthetic identifiers in snapshot/URL/final/stderr/parse errors. |
| 20 (reopened) | high | `report.mjs --baseline` computes paired ratio even when model / reasoningEffort / caseset sha differ or metadata is missing | Verify per-batch metadata consistency and comparability before computing paired metrics. Missing/mismatch → do not emit numeric ratio; mark incomparable with reasons and source batch ids. Same metadata + different commit is allowed. Add synthetic tests for mismatch, missing and positive 0.5. |
| 39, 23 | medium / high | `trace.mjs` does not extract `chrome_tabs create` (`meta.tab.url`) or download target (`args.url`) origins; other tools invalidating refs are ignored; `final_text_contains_snapshot_link_title` uses answer-supplied quotes/titles on AX pages and can pass loading/page-title text; #23 shows both short and longer loading/login examples pass | Extract all side-effect origins (meta.tab.url, args.url for create/download/navigate); count `chrome_tabs create` as side-effect; invalidate on `chrome_eval`/`chrome_cdp`/`chrome_upload` and tabs close/release; XHS assertion must be mode-aware: AX requires real snapshot link titles, text mode may use text fallback but excludes page title/loading/login phrases. Replace with v3 case assertion, rebuild baseline. |
| 10 (reopened) | medium | `cleanup_leak` marker is written but same-batch next retry/case still runs and can overwrite the first leaked tab record | After `cleanup_leak`, stop the current batch before any retry/next case; keep first marker intact; preflight blocks later runs. Test forced first cleanup failure (only one process start) and success control. |

## P1 — docs/state-ledger consistency

| # | Severity | Issue | What to do |
|---|---|---|---|
| 40 | low | After merging main, PLUGINS/STATUS/README/manual docs still mention baseline-v3, broken relative link, outdated Next/Blockers/Verification, old `chrome_tabs` permission wording, only 9 tests listed | Align three ledgers to current baseline-v4 and merged main; fix link; add baseline-v4 verification record; document `chrome_tabs create {url}` auth boundary; list all 11 test files. |
| 36 | low | Eval entry examples use invalid v1 (`case hash mismatch`), old case id, unsupported `--runs`; Next/PLUGINS point to old baseline | Update examples to `--caseset v2`, real `agent-web-xhs-xinzhongshi`, `report.mjs --label <label>` (and `--out` for Markdown); keep v1/v3 historical files; align next/global index with baseline-v4. |

## What this means for the current baseline and next steps

- `baseline-v4` was measured at `669bcc6` (merged as part of `4b282fa`). Reviewer checked its archived 42 agent runs: all exit 0 with completed final; archived 173 assistant messages all had numeric totalTokens. So there is **no evidence in that batch of an actual false pass / false ratio from #33–#35**, but the evaluator/report logic must be fixed before the next baseline/candidate comparison.
- XHS baseline-v4 passed 3/3 with real matching titles; the #39/#23 failure is an assertion false-positive risk on hypothetical AX/login/loading samples, not proof those stored answers were wrong. Still fix assertion and bump caseset before using pass rate.
- Runtime changes (especially #37, #32, #38, #18) change permission behavior; after fixing them take a **fresh baseline** on a clean commit before a candidate. Do not compare candidates to baseline-v4 after permission/runtime edits.
- Suggested order: **#37 → #32 → #38/#28/#18 → #33/#34/#35/#20 → #39/#23 + caseset v3 → #10 → #36/#40 → re-baseline**.
- `#22`/`#25` are not reopened (rejected-experiment / old candidate); no need to reopen. Previous closed items remain closed except those explicitly reopened by reviewer comments above.
