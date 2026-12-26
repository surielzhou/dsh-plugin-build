# dsh-chrome review-issue triage — wave 4 (#17–#31)

Date: 2026-12-26. All 15 issues were read in full, including the supplementary comments on #18, #20 and #22 (one comment each). All are open, label `review`; none is closed by this triage.

Versions in scope: `0.1.0 @ b3653b6` (evaluation branch) and `0.1.0 @ 11b3d69` (unaccepted `feat/dsh-chrome-opt-context` candidate branch). Several issues are about the evaluation harness/cases rather than plugin runtime.

## Overall conclusion for the discussion

**Pause optimization acceptance and re-establish a trustworthy baseline before continuing the context-tax loop.** The previous baseline and five candidates are still useful raw observations, but the following claims must be withdrawn as "accepted":

- "44/44 pass" is not an acceptance-grade result: the pass condition ignores hard gates (#18), the negative-tool prompts are invalid (#21), XHS assertions are too weak (#23), and some summary metrics are miscomputed (#19, #24).
- "hard gates = 0" from the trace+audit backfill is **not proven** by the current analyzer (#18). The `denied_side_effect` heuristic was already narrowed on 11b3d69, but it still has false positives/negatives and `grant_mismatch` is not a real comparison.
- The five candidate ratios and the numeric baseline remain **raw references only**. They cannot be used to claim a +20% result or to accept a version.
- The auto-snapshot idea on 11b3d69 is **not viable as-is** (#22); the opt branch is not a candidate for merge. Candidate-5 also produced five `chrome_eval` capability probes (#25), which its own counts verify.
- The highest-priority plugin defect is **#17**: `chrome_tabs action=create` with an http(s) URL bypasses site authorization/blocklist and can cause a credentialed request before any read is denied. Fix this before further optimization.

## Issue-by-issue triage

Legend: **confirmed** = read the cited code and/or ran the offline reproduction in this workspace; **gap** = property not covered by existing evidence (no observation of a violation); **candidate** = only affects the unaccepted opt branch.

| # | Severity | Dimension | Main surface | Check result and discussion |
|---:|---|---|---|---|
| 17 | high | permission | `chrome_tabs create {url}` + preExecute/guard | **Confirmed by code inspection.** `chrome_tabs` is allowed unconditionally in preExecute; create forwards `url` to extension `tabs.create` without `classifyNavigationTarget`/`authorizeOrigin`. The baseline blocked case already succeeded in creating/requesting the blocked local URL before `chrome_snapshot` got `POLICY_BLOCKED`. **P0 plugin fix.** |
| 18 | high | permission | runner `outcome`, `trace.mjs` hard gates, audit join | **Confirmed by offline reproduction.** Manual decline and auto-denied both return `site_auth_prompt_choices=0`; a success without audit gives `unauthorized_success=1` yet the run can still be `pass`. `grant_mismatch` is hard-coded; missing/orphan audit gaps are not emitted. **P0 evaluator fix.** |
| 19 | high | cost | runner child sessions, UI count, chrome errors | **Confirmed by code inspection.** Runner reads only the main session trace; no `parentSession` tree/tokens; `uiSubagentCount` is prompt-heuristic only; `chromeToolErrors` counts failures of every tool. **P0 evaluator fix.** |
| 20 | medium | correctness | report metrics/provenance/batch identity; checkout provenance | **Confirmed:** baseline report JSON has no acceptance metrics, caseset/commit/model/runs[]; same-label reruns aggregate all matching dirs; infra/timed-out cleanup gaps are visible. Supplementary checkout concern: current desktop + eval profile links both resolve to `/Users/suriel/Project/dsh-plugin-build/dsh-chrome` and `git rev-parse --short HEAD` is 11b3d69; I could not find a second in-use checkout. Regardless, runner metadata must record the loaded plugin realpath/version before trusting any run. **P1 evaluator fix.** |
| 21 | medium | tool-calls | negative case prompts, L1 coverage | **Confirmed.** All four negative prompts explicitly say not to use Chrome/browser tools. `test/*.test.mjs` has 9 files but only 8 L1 cases; `site-auth-auto-denied.test.mjs` is missing. **Caseset v2 required.** |
| 22 | medium | correctness | opt branch auto-snapshot | **Confirmed on 11b3d69; candidate only.** On truncated pages auto snapshot still commits `entry.refs`/`snapshotId` and advances `state.nextRef`, then discards the body. It also runs a full AX tree on every mutating action and bypasses preExecute audit. The comment correctly notes `scroll` is not `actionInvalidatesRefs`; click/type etc. are. **Do not accept/merge opt branch; revert or redesign helper before using auto snapshot.** |
| 23 | high | success-rate | XHS assertion / evaluateAssertions | **Confirmed by supplied offline snippet:** a loading page with only the search term and final "没有读到..." returns both assertions true. Baseline XHS pass is provisional. **Add result-title assertion via caseset v2.** |
| 24 | medium | tool-calls | `chromeToolErrors`, errorCodes | **Confirmed by supplied offline snippet:** non-Chrome error gives chromeToolCalls 0, chromeToolErrors 1, errorCodes `OTHER_ERROR`. **P1 fix.** |
| 25 | medium | tool-calls | positive tasks probing `chrome_eval` | **Verified count from candidate-5 summaries:** 5 `chrome_eval` results with `CAPABILITY_DISABLED` (example r2, wikipedia, xhs r1/r2/r3). Baseline had 1, candidate-4 had 0. Candidate-5 rejected; keep as a prompt/behavior regression check. |
| 26 | medium | cost | AX node truncation guidance / repeated reads | Confirmed by code inspection: one `truncated` flag conflates chars and nodes, “smaller scope” has no parameter; maxChars alone cannot pass a 250-node cap. Applies to explicit snapshots and to the candidate's 4000/250 cap. **Design + tests needed; influences any snapshot-cap lever.** |
| 27 | medium | permission | missing independent manual acceptance | Gap. Automated matrix is pre-granted + approval-policy never; no independent candidate manual record of first grant/decline/high-risk approval/UI subagent wait. Do not report human interaction as 0. **Required before permission claim; separate from automated cases.** |
| 28 | medium | permission | JS-triggered cross-origin navigation | Gap/no leakage observed. Explicit nav/anchor precheck is tested; JS-induced cross-origin navigation still relies on next preExecute authorization. Auto snapshot would need explicit reauthorization check. **Add two-origin regression tests; coordinate with #17.** |
| 29 | medium | correctness | tab queue integration coverage | Gap. `TAB_QUEUE_SERIAL_OK` covers queue helper only; metadata refresh (and candidate auto snapshot) sit outside `withTabActionQueue`. No observed overwrite yet. **Integration test needed; candidate related.** |
| 30 | medium | correctness | disconnect while in-flight write | Gap. No-pending-replay covers `state.get` read; write committed but response lost is not yet measured. **Keep as test gap, do not claim verified.** |
| 31 | low | correctness | `chrome_download` moved file / Chrome download record | Gap. File moves from Chrome default download location to managed dir; Chrome download item may keep old path. Need success/duplicate-name/move-failure acceptance and user-facing note. |

## What changes in our optimization plan

1. **Do not start another context-tax candidate yet.** Repair the evaluator and caseset first; otherwise a ratio is not defensible.
2. **Fix #17 first** as a plugin security bug (plus regression tests around blocked/unauthorized/`about:blank` tabs). This will also require rerunning the baseline: the current blocked-boundary run did a network request before denial.
3. **Repair the measurement stack:** #18 (hard-gate pass condition, audit join, state before/after, decline counting), #19 (session tree/token/UI/error attribution), #20 (report main metrics + commit/caseset/model/runs + batch id + loaded plugin path), #24 (chrome-only error counts). Add L1 tests for these.
4. **Create caseset v2** for #21 (natural negative prompts + missing 9th L1 test) and #23 (XHS result-title assertion), then re-baseline. Keep v1 results as historical raw data.
5. **Retire/abandon the auto-snapshot candidate path** unless #22 + #26 are fixed; the opt branch's 4000/250 default and 11b3d69 experiment are not accepted.
6. After a clean re-baseline, revisit: snapshot truncation guidance (#26), #25 `chrome_eval` probing, manual acceptance (#27), two-origin/queue/disconnect/download coverage (#28–#31).

## Verification performed for this triage

- `gh issue list --state open` → 15 open review issues, #17–#31; comments read for #18/#20/#22.
- Ran the offline snippets from #23 and #24: `[[url_contains,true],[text_contains,true]]` on the loading page; `[0,1,["OTHER_ERROR"]]` for a non-Chrome failure.
- Ran the #18 snippet: `site_auth_prompt_choices = [0,0]`; unauthorized-success sample yields `true` pass condition.
- Checked `index.js` preExecute chrome_tabs branch and create; `run.mjs` outcome line; `test/*.test.mjs` count 9 vs `evals/cases/l1-*` count 8; negative prompts; candidate-5 `chrome_eval CAPABILITY_DISABLED` count 5.
- Current profile links: both `~/.dsh/profiles/{desktop,dsh-chrome-eval}/node_modules/dsh-chrome` realpath → `/Users/suriel/Project/dsh-plugin-build/dsh-chrome` (HEAD `11b3d69`). Could not find a second live checkout; old `/private/tmp/wt-research-*` worktrees exist but are not linked and are at older commits.
