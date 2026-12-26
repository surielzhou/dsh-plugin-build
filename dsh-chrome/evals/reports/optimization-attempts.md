# dsh-chrome context-tax optimization attempts (2026-12-26)

> **Post-review note（2026-12-26）**：新 review #17–#31（[REVIEW-TRIAGE.md](../REVIEW-TRIAGE.md)）指出该轮 baseline 与候选的评测本身有 #18/#19/#20/#21/#23/#24 等缺陷，#17 还有权限绕过，#22 指出 auto-snapshot 的状态/开销问题。以下结果只保留为 **provisional raw evidence**，不能作接受依据；11b3d69 实验分支不作候选。

Status: **not accepted**. Branch: `feat/dsh-chrome-opt-context`. All candidates were run with `--caseset v1 --repeats 3` against the locked baseline (`db04073` / caseset sha256 `e4670ad0…`). Every candidate passed 44/44 runs and had 0 dataQualityGaps.

Baseline reference: positive-case geometric mean of per-case mean totalTokens = 157,758; case-equal E2E p50 = 8,926 ms; pooled positive E2E p95 (nearest-rank) = 25,282 ms; chrome_tool_calls_per_success = 6.22.

| Candidate | Change | Token geomean ratio (target ≤0.80) | E2E p50 | E2E p95 (≤25,282) | chrome errors | Verdict |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| candidate-1 | Shortened Chrome tool descriptions + system prompt, direct `chrome_tabs create` hint, default snapshot cap 4000 chars / 250 nodes | 0.8547 | 6,954 | 35,794 | 1 | fail token + p95 |
| candidate-2 | candidate-1 + auto-snapshot after mutating `chrome_act` | 0.8303 | 6,382 | 38,725 | 3 | fail token + p95; xhs regressed |
| candidate-3 | candidate-2 + only return auto-snapshot when `truncated !== true` | 0.9316 | 5,854 | 63,350 | 1 | fail; xhs outlier |
| candidate-4 | candidate-3 + softened optional auto-snapshot wording | 0.8448 | 6,308 | 25,299 | 0 | fail token; p95 +17 ms (noise-level) |
| candidate-5 | candidate-4 + prompt guidance to avoid duplicate snapshots/screenshots | 0.8171 | 5,722 | 29,195 | 6 | fail token + p95 |

Baseline per-case mean totalTokens (for reference): fixture-controls 181,352; fixture-hello 180,842; example-domain 122,295; github-repo 114,927; wikipedia-browser 98,947; xhs-xinzhongshi 337,982.

## Observations

- Removing the initial `chrome_tabs list` via system/tool-description guidance consistently cut ~1 assistant step (~22k tokens) per positive run.
- Returning a fresh snapshot inside a mutating `chrome_act` sharply reduced the benchmark fixtures (fixture cases to ~0.73–0.74 of baseline tokens) but large/truncated XHS pages became unstable, so auto-snapshot was restricted to small pages.
- XHS is high-variance: across candidate runs its mean totalTokens ranged 290k–626k while baseline mean was 338k. This dominates the geometric mean. A single slow XHS run also makes pooled E2E p95 equal the max and fail the p95 guardrail.
- An earlier coarse `denied_side_effect` rule counted *any* later authorized side-effect after a `CAPABILITY_DISABLED` attempt. That was a false positive (candidate-5 showed 9). It was narrowed to a successful same tool+action after a permission denial and all summaries were recomputed; candidate-5 is 0, and all baseline/candidate hard-gate sums are 0.
- No candidate met the primary token target (`paired_positive_token_ratio ≤ 0.80`). candidate-4 was closest on guardrails (tokens 0.8448, p95 +17 ms) and had 0 chrome errors, but it is not accepted.

## Evidence

- Raw runs are local-only under `dsh-chrome/evals/runs/{baseline,candidate-1..5}__*` (gitignored).
- Candidate summaries are produced by `evals/runner/run.mjs`; the 44-run outcome for every candidate was pass 44, fail 0, infra_error 0.
- Code changes for the candidate are uncommitted on `feat/dsh-chrome-opt-context` at the time this log was written: shorter descriptions + snapshot cap in `index.js`, `actPresentationMeta` snapshot fields in `lib/presentation.js`, and auto-snapshot evidence recognition in `evals/runner/trace.mjs`.
