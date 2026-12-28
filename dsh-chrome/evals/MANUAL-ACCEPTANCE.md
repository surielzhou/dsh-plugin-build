# Manual authorization acceptance

**Manual checks pending** (2026-12-29). [baseline-v20](reports/baseline-v20.md) measured `92f6697` with caseset v19. Use the same manual tasks on the follow-up commit (caseset v20, planned baseline-v21). The new automated matrix adds a two-page fixture and a shared tool-output check. Keep scores separate across casesets.

The automated 58-run matrix uses pre-seeded `siteGrants` and `--approval-policy never`. Its `humanInteractionCount = 0`, `siteAuthCount = 0`, `approvalAsked = 0` are **regression signals only** and must not be reported as evidence that real first-use authorization or high-risk approval friction improved.

Historical manual observations in `STATUS.md` (2026-12-25, v1 acceptance) and the seed E2E trace (`FRICTION.md`, session `session-1511997b-…`, turn 43) are older than the current baseline and candidate code. They cannot be used as baseline-v20 vs candidate evidence.

## Gate still required before an optimization can be accepted

Run the same controlled task once on the measured baseline-v20 and once on the candidate, from clean grant state, with a human at the UI. Record per task:

- first site-authorization prompt count, elapsed time, and which of the four options was chosen;
- subsequent same-origin reuse (no extra prompt);
- explicit Decline / timeout / invalid choice path — file and page must be unchanged;
- high-risk plugin approval (`allowed-once`, rejected, timeout) count and elapsed time;
- any DSH platform approval or UI sub-agent involvement (`ui_subagent_count`, `wait_agent` ms, child tokens);
- whether a sub-agent was asked to click the authorization UI (must be no);
- final outcome and e2e time separating human wait from tool latency.

Do not claim any candidate interaction improved until this table exists for both sides. Keep this file and link the evidence session ids (no page content or personal data).

## Current unresolved issue mapping

- GitHub #27 tracks this manual-acceptance gap; it cannot be satisfied by the automated matrix.
- The automated matrix cannot establish whether first-use approval friction improved.
