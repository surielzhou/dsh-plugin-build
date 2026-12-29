# RSI 参考清单：高星开源工程 / 高关注工程文章 / 权威论文

Type: research
Status: resolved
Blocked by:

## Question

用户要求先不实现，先广泛找出业界可参考的 RSI 相关材料，至少：

- 10 个高星开源工程（GitHub stars ≥ 1,000，记录采集日期的 stars/forks/license/最近 push；区分核心 RSI 与关键支撑底座）；
- 10 篇高关注工程文章（优先官方工程博客/技术报告，记录可量化关注度证据，如 HN 分数/评论或明确的官方旗舰/关联项目热度）；
- 10 篇权威论文（记录 venue、引用量、作者/机构与证据强度，区分奠基/形式化、经验验证、预印本与独立复现）。

每项都要写清对 `dsh-rsi` 的具体借鉴与局限；不能只列名字。注意这只是阅读与参考清单，不进入实现、不代表用户已接受任何方案。

输出：

- `dsh-rsi/docs/research/07-rsi-open-source-projects.md`
- `dsh-rsi/docs/research/08-rsi-engineering-articles.md`
- `dsh-rsi/docs/research/09-rsi-authoritative-papers.md`
- lead 汇总的 `dsh-rsi/docs/research/10-rsi-reference-index.md`

## Answer

已完成（2026-12-30，只做调研，不写实现）：

- [07 高星开源工程](../../../docs/research/07-rsi-open-source-projects.md)：16 个主清单工程（核心 RSI/自演化 9、优化/搜索底座 4、记忆/运行时/评测支撑 3），全部 GitHub stars ≥ 1,000（快照 2026-12-29T16:14Z），已逐项核验 stars/forks/license/pushed_at 与 README 机制。核心结论：没有完整可抄的治理底座，独立评审、角色分离的人工发布与元改进治理在 README 中均为空白；HyperAgents 为非商用许可，Dream-RSI 主仓库无 LICENSE，复用前须锁定 commit 与做许可审查。
- [08 高关注工程文章](../../../docs/research/08-rsi-engineering-articles.md)：15 篇（13 篇 HN ≥100 分强证据，最低 125、最高 1036；2 篇为官方权威补充，不计入高关注），逐篇记录作者/日期、HN 快照与原文核心论点。关键教训：运行时与治理循环分离、评测器/测试不可被候选改、先测噪声再做比较、密封留出与安全天花板、Prime Agent Factorio 奖励黑客与 DGM objective hacking。
- [09 权威论文](../../../docs/research/09-rsi-authoritative-papers.md)：18 篇主清单（A 奠基 4 / B 反馈 5 / C 自动发现与自改 7 / D 污染与评测 2）+ 1 篇独立重评估 Tomar 2026；用 OpenAlex 记录引用量（Good 1,319、Schmidhuber 282、Skalse 1,426、Reflexion 12,207、Voyager 5,148、STaR 2,616、Self-Refine 8,251、Huang 2,267、ADAS 1,106、Gödel Agent 306、DGM 802、SICA 228、AlphaEvolve 2,250、GEPA 1,027、ShinkaEvolve 318、Nature 3,650、AI Agents That Matter 745、Tomar 1），并标注 venue 差异与作者自报边界。
- [10 参考总索引](../../../docs/research/10-rsi-reference-index.md)：快速入门 8 篇、16+15+18+1 速览、共同启示与核验口径。
- 未验证项：工程与论文未运行/复现，开源只读 README/LICENSE/API，文章数字来自厂商自报；详见三份笔记各自的「未验证与限制」。本清单不改变 `07`–`10` 的开放决策，也不进入实现。
