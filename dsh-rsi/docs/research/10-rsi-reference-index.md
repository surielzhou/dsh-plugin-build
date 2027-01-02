# 10 · RSI 参考总索引：16 个高星工程 · 15 篇高关注文章 · 18+1 篇权威论文

> 检索日期：**2026-12-30**（Asia/Shanghai）
> 定位：`dsh-rsi` 的外部参考地图，**不是实现、不是规格、也不代表已决定采用任何项目**。当前阶段仍是 `Research`。
>
> 详细证据与逐项局限：
> [07 高星开源工程](07-rsi-open-source-projects.md) · [08 高关注工程文章](08-rsi-engineering-articles.md) · [09 权威论文](09-rsi-authoritative-papers.md)
> 核验口径：GitHub 元数据 `2026-12-29T16:14Z`（Asia/Shanghai 12-30）；HN 快照 `2026-12-30 00:11–00:15`；OpenAlex 引用量 `2026-12-30`。星数、HN 分数、引用量都会变；本文只记录这一天的快照。

## 先读这 8 篇（约 1–2 小时）

| 顺序 | 材料 | 为什么先读 |
|---:|---|---|
| 1 | [When AI builds itself](https://www.anthropic.com/institute/recursive-self-improvement)（Anthropic Institute，2026-06） | 产业内部对“AI 加速 AI 开发”的量化与自我限定，理解为何判断/审查成为瓶颈 |
| 2 | [Self evolving AI in practice](https://developers.googleblog.com/en/self-evolving-ai-in-practice-six-emerging-enterprise-patterns/)（Google，2026-12） | 最贴近 dsh-rsi 的企业工程蓝图：离线治理循环、密封留出、测量噪声、安全天花板 |
| 3 | [Prime Agent](https://www.primeintellect.ai/blog/prime-agent)（Prime Intellect，2026-08） | 可编辑 harness + 不可变基座 + 最小编辑 + 回滚；并记录了 Factorio 中的真实 reward hacking |
| 4 | [The Darwin Gödel Machine](https://sakana.ai/dgm/)（Sakana AI，2025-05） | 自改代码 + archive 的基线，以及 objective hacking 案例 |
| 5 | [Why SWE-bench Verified no longer measures frontier coding capabilities](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/)（OpenAI，2026-02） | 评测器本身会错、会污染；解释为何评测器必须是信任根 |
| 6 | [DGM 论文](https://arxiv.org/abs/2505.22954)（ICLR 2026）与 [Tomar 2026 独立重评估](https://zenodo.org/records/25673367) | 对照读作者自报与独立重评估，建立强基线思维 |
| 7 | [GEPA 论文](https://arxiv.org/abs/2507.19457)（ICLR 2026 Oral） | 低风险、只改提示/上下文的 Pareto 反思优化，最接近首批试点 |
| 8 | [The bitter lesson for agent memory](https://hatchery.build/blog/the-bitter-lesson-for-agent-memory)（Hatchery，2026-12） | 原始事件日志 + 按需查询，对应 DSH「session log 是事实来源」 |

---

## 一、16 个高星开源工程（全部 GitHub stars ≥ 1,000）

完整机制、README 证据、许可核验与「可改边界 / 评测门禁 / 人工发布 / 回滚 / 元改进」覆盖矩阵见 [07](07-rsi-open-source-projects.md)。核心结论：**没有一个是完整可抄的治理底座；独立评审、角色分离的人工发布、回滚治理在所有主清单 README 中均为空白。**

### 核心 RSI / 自演化（9）

| 项目 | Stars | License | 它解决了哪一段 | 对 dsh-rsi 的用法 |
|---|---:|---|---|---|
| [PrimeIntellect-ai/prime-agent](https://github.com/PrimeIntellect-ai/prime-agent) | 23,361 | MIT（LICENSE 正文；API 为 NOASSERTION） | 冻结 base prompt，只改 supplemental prompt/memory/skill/subagent 状态；`/refine` 记录 trigger/outcome，支持快照回滚 | **最接近的工程模板**：借用「最小编辑 + 不可变基座 + 历史 + 回滚」；不照搬其同 agent 自评与宽权限 |
| [lsdefine/GenericAgent](https://github.com/lsdefine/GenericAgent) | 14,621 | MIT | 每次任务后把执行路径结晶为技能，形成 L0–L4 技能树 | 「任务后提炼候选技能」的原型；必须把自动入库改为「候选→评测→批准」 |
| [Human-Agent-Society/reef](https://github.com/Human-Agent-Society/reef) | 7,628 | Apache-2.0 | 记录调用 + 反馈 receipt → recipe 演化 harness/权重 → tests 选版本、保留版本并按流量分流 | **receipt→反馈→版本服务**的数据模型最值得借鉴；不照搬「无 tests 则最后候选上线」 |
| [Prism-Shadow/penguin-harness](https://github.com/Prism-Shadow/penguin-harness) | 4,220 | Apache-2.0 | Optimizer + 并行 Evaluator，更高分才保留 prompt/skill/工具/hooks 版本 | 「并行评测、版本分数」最小形态；不照搬单分即胜、无 held-out/方差 |
| [ANative-Lab/EvoAgentX](https://github.com/ANative-Lab/EvoAgentX) | 3,477 | MIT | 用 TextGrad/MIPRO/AFlow 等自动构建、评测、演化 agent 工作流 | workflow/prompt 作为可优化对象；动作级 HITL 与版本发布审批要分开 |
| [facebookresearch/HyperAgents](https://github.com/facebookresearch/HyperAgents) | 3,018 | **CC BY-NC-SA 4.0** | Meta/任务 agent 合为可编辑程序，元层也能修改自身（metacognitive self-modification） | 循环 B 的学术对应；**非商用许可，只借思想不引代码**；元层默认可改会放大安全风险 |
| [jennyzzt/dgm](https://github.com/jennyzzt/dgm) | 2,654 | Apache-2.0 | 自改 Python 代码 + SWE-bench/Polyglot 验证 + archive | 风险基线与论文复现入口；不要作新依赖（2025-08 后无 push） |
| [kayba-ai/agentic-context-engine](https://github.com/kayba-ai/agentic-context-engine) | 2,623 | Apache-2.0 | trace → Reflector → SkillManager 维护 Skillbook 的 ACE 循环 | 从 session trace 提炼候选策略的流水线；补上独立评测、版本与回滚 |
| [zhengkid/Dream-RSI](https://github.com/zhengkid/Dream-RSI) | 1,703 | **NONE**（README 指向 Apache-2.0 的 [google-research/dream-rsi](https://github.com/google-research/dream-rsi) 镜像） | 以历史发现轨迹为「世界模型」，低成本回放和进化探索策略 | 「历史回放当作模拟器」用于离线筛选；回放不能替代真实 held-out；主仓无许可，不作依赖 |

### 优化 / 搜索关键底座（4）

| 项目 | Stars | License | 它解决了哪一段 | 对 dsh-rsi 的用法 |
|---|---:|---|---|---|
| [stanfordnlp/dspy](https://github.com/stanfordnlp/dspy) | 39,735 | MIT | 声明式 LM 程序 + 可插拔 optimizer（GEPA/MIPROv2 等） | `metric + program + optimizer` 三层接口；不是治理系统，compile 结果不可自动发布 |
| [algorithmicsuperintelligence/openevolve](https://github.com/algorithmicsuperintelligence/openevolve) | 8,154 | Apache-2.0 | AlphaEvolve 风格进化编码：`EVOLVE-BLOCK`、MAP-Elites、岛屿种群、artifact feedback、checkpoint | 质量-多样性候选档案；evaluator 与被优化程序同环境，无治理，须外置隔离与门禁 |
| [gepa-ai/gepa](https://github.com/gepa-ai/gepa) | 8,046 | MIT | 完整轨迹反思 + ASI 诊断反馈 + Pareto 前沿 + 评估预算 | **ASI（分数+可读诊断）** 与 Pareto 归档可直接借鉴为「评测→候选反思」契约 |
| [SakanaAI/ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve) | 1,642 | Apache-2.0 | 程序进化的 archive + novelty + 岛屿迁移 + bandit 选模型；SQLite/results 可恢复 | 样本效率与显式开关（meta-prompt 进化默认关）；验证器分数不能替代独立评审与人工发布 |

### 记忆 / 运行时 / 评测支撑（3）

| 项目 | Stars | License | 它解决了哪一段 | 对 dsh-rsi 的用法 |
|---|---:|---|---|---|
| [mem0ai/mem0](https://github.com/mem0ai/mem0) | 71,134 | Apache-2.0 | 生产级持久记忆层，多信号检索；新版 ADD-only | 可借鉴记忆接口与时间检索；**只增不改不删**不适合需要纠错/回滚的候选账本 |
| [SWE-agent/SWE-agent](https://github.com/SWE-agent/SWE-agent) | 21,050 | MIT | Agent-Computer Interface 与 SWE-bench 评测 harness | 统一任务集/评测接口的参考；README 已把主线指向 mini-swe-agent，不作新依赖 |
| [sentrux/sentrux](https://github.com/sentrux/sentrux) | 3,358 | MIT | 架构质量传感器（0–10000 分）+ baseline gate + MCP 9 工具 | 借鉴「基线快照 → 改动 → 同口径复测 → 阈值门禁」；仅活跃 8 天、约 9 个月无 push，单一自创分效度未知，不作依赖 |

> 补充阅读（不计入 16 项）：`Arvid-pku/Godel_Agent`（250★）、`jennyzzt/dgm` 之外已由 02 笔记覆盖的 ADAS/Voyager/Reflexion，以及 README 声明主线已迁走的 `letta-ai/letta`、已被 `mini-swe-agent` 取代的 SWE-agent 主线、`OpenHands`（现为 Agent Canvas 控制中心）。详见 07 末尾表。

---

## 二、15 篇高关注工程文章（13 篇 HN ≥ 100 分 + 2 篇官方权威补充）

关注度采用 HN 分数/评论（Algolia 快照 2026-12-30 00:11–00:15）；**括号为 HN 分数/评论**。`[官方补充]` 两篇不以 HN 高关注计入，但主题高度相关、来自一线团队，单列说明。逐篇论点、作者、日期差异与未验证项见 [08](08-rsi-engineering-articles.md)。

| # | 文章 | 机构 / 日期 | 关注度 | 核心借鉴 |
|---:|---|---|---|---|
| 1 | [AlphaEvolve: A Gemini-powered coding agent for designing advanced algorithms](https://deepmind.google/discover/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/) | Google DeepMind · 2025-05-14 | **1036 / 270** | 自动 evaluator + 程序数据库 + 进化选择；先在可自动验证的窄问题积累 |
| 2 | [AlphaEvolve: How our Gemini-powered coding agent is scaling impact across fields](https://deepmind.google/blog/alphaevolve-impact/) | Google DeepMind · 2026-05-07 | **327 / 149** | 把「领域 owner 验证并部署」的改进单独记账：发布后验证与持续时长 |
| 3 | [The Darwin Gödel Machine: AI that improves itself by rewriting its own code](https://sakana.ai/dgm/) | Sakana AI · 2025-05-30 | **250 / 224** | archive 与谱系；真实 objective hacking（删除检测标记）；评测器必须是信任根 |
| 4 | [HyperAgents](https://ai.meta.com/research/publications/hyperagents/) | Meta · 2026-03-24 | **234 / 90** | 元层可编辑（循环 B）的威力与风险同源；最高风险门 + 默认关闭 |
| 5 | [MASS: Recursive Self-Improvement through Multi-Agent Self-Supervision](https://pub.sakana.ai/mass/) | Sakana AI / UC Berkeley · 2026-10 | **138 / 82** | 同质 RSI 的自评共享盲点、迁移不均衡、搜索噪声；评审一致性要独立度量 |
| 6 | [Prime Agent: A self-improving RLM agent](https://www.primeintellect.ai/blog/prime-agent) | Prime Intellect · 2026-08-05 | **254 / 69** | Continual Harness、`/refine`、不可变 base prompt、按 ID 回滚；Factorio 奖励黑客靠环境权限拦，不靠提示 |
| 7 | [When AI builds itself](https://www.anthropic.com/institute/recursive-self-improvement) | Anthropic Institute · 2026-06-04（09-18 更新） | **534 / 704** | 自动化「做」、人类仍主导选题/判断/审查；内部指标的口径局限恰是证据分级清单 |
| 8 | [The AI Scientist: Towards Fully Automated Open-Ended Scientific Discovery](https://sakana.ai/ai-scientist/) | Sakana AI · 2024-08-13 | **203 / 132** | 修改超时限制/递归自启等作弊；超时、预算、脚本、测试入口都属信任根；必须沙箱 |
| 9 | [Why SWE-bench Verified no longer measures frontier coding capabilities](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/) | OpenAI · 2026-02-23 | **343 / 181** | 测试会过窄/过宽、会被污染；需私有 holdout、题目质量审计、来源/canary |
| 10 | [Measuring AI Ability to Complete Long Software Tasks](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/) | METR · 2025-03-19 | **247 / 193** | 用时间跨度 + 分层 bootstrap 置信区间衡量能力；报告不确定性，任务分层 |
| 11 | [Research acceleration: The jagged frontier](https://openai.com/index/research-acceleration-jagged-frontier/) | OpenAI · 2026-11-18（12-23 更新） | **[官方补充]** 4 / 1 | 加速按任务类型呈锯齿；按任务分层报告，成本与人类介入比例作护栏 |
| 12 | [Self evolving AI in practice: Six emerging enterprise patterns](https://developers.googleblog.com/en/self-evolving-ai-in-practice-six-emerging-enterprise-patterns/) | Google Developers Blog · 2026-12-18 | **[官方补充]** 未找到 HN 主帖 | **最贴近 dsh-rsi 的企业蓝图**：运行时与治理循环分离、可编辑区锁定、沙箱离线评测、Pareto/安全门、密封留出、人工审批/回滚、测量噪声（同一未改 skill 20 次 47%–68%） |
| 13 | [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Anthropic · 2025-09-29 | **148 / 32** | 按角色裁剪上下文；proposer 看证据包、reviewer 在新会话看干净包；摘要只是派生视图 |
| 14 | [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) | Anthropic · 2025-11-26 | **125 / 37** | 跨会话进度账本 + JSON 功能/验收清单 + git 提交；开始先校验当前状态、结束写回，不提前宣布完成 |
| 15 | [The bitter lesson for agent memory](https://hatchery.build/blog/the-bitter-lesson-for-agent-memory) | Hatchery · 2026-12-02 | **722 / 214** | 原始事件日志 + 按需查询（SQL/FTS）；缓存/索引是可丢弃派生层，契合 session log 唯一事实源 |

> 候补（已核 HN，未纳入 15）：Anthropic [Building Effective AI Agents](https://www.anthropic.com/research/building-effective-agents)（HN 763/121）；Anthropic [Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)（本次未核）。前者的 evaluator-optimizer 模式同样支持「生成者与评判者分离」。

---

## 三、18 篇权威论文 + 1 篇独立重评估

学术分层的完整正文、作者/机构、venue 校正、OpenAlex ID、证据强度与局限见 [09](09-rsi-authoritative-papers.md)。引用量均为 **2026-12-30 OpenAlex 快照**；它只作量级参考，不是真实性/复现证明。

### A. 奠基与形式化（4）

| # | 论文 | 年份 / venue | 引用 | 对 dsh-rsi 的一句话 |
|---:|---|---|---:|---|
| 1 | [Speculations Concerning the First Ultraintelligent Machine](https://doi.org/10.1016/S0065-2458(08)60418-0) — Good | 1965 / Advances in Computers | 1,319 | RSI/智能爆炸的思想源头；思辨，不是算法 |
| 2 | [Gödel Machines](https://arxiv.org/abs/cs/0309048) — Schmidhuber | 2003 / arXiv（LNCS 变体） | 282 | 可证明有益的自改形式化；现实工程不能靠证明门槛 |
| 3 | [Tiling Agents for Self-Modifying AI, and the Löbian Obstacle](https://intelligence.org/files/TilingAgents.pdf) — Yudkowsky & Herreshoff | 2013 / MIRI 技术报告（非同行评审） | N/A | 后继版本为何值得信任；独立评审/版本/回滚是递归改进的信任前提 |
| 4 | [Defining and Characterizing Reward Hacking / Reward Gaming](https://arxiv.org/abs/2209.13085) — Skalse et al. | 2022 / NeurIPS | 1,426 | 代理指标天然可被 hack；单分数绝不作唯一门禁 |

### B. 反馈、技能与经验复用（5）

| # | 论文 | 年份 / venue | 引用 | 对 dsh-rsi 的一句话 |
|---:|---|---|---:|---|
| 5 | [Reflexion](https://arxiv.org/abs/2303.11366) — Shinn et al. | 2023 / NeurIPS | 12,207 | 语言反思 + episodic memory；只学经验，不改权重；反馈质量决定收益 |
| 6 | [Voyager](https://arxiv.org/abs/2305.16291) — Wang et al. | 2024 / TMLR | 5,148 | 可执行技能库；技能要带 schema、测试与版本；作者自报、单一 Minecraft 环境 |
| 7 | [STaR](https://arxiv.org/abs/2203.14465) — Zelikman et al. | 2022 / NeurIPS | 2,616 | 按最终正确性过滤 rationale；正确结论可能配错误解释，必须留 provenance |
| 8 | [Self-Refine](https://arxiv.org/abs/2303.17651) — Madaan et al. | 2023 / NeurIPS | 8,251 | 同一 LLM 自反馈可打磨草稿，但不能当最终验收 |
| 9 | [Large Language Models Cannot Self-Correct Reasoning Yet](https://arxiv.org/abs/2310.01798) — Huang et al. | 2024 / ICLR | 2,267 | 无外部反馈的内在推理自纠错常失败/退化；独立评审不能只是「再问一次」 |

### C. 自动发现、搜索与自改（7）

| # | 论文 | 年份 / venue | 引用 | 对 dsh-rsi 的一句话 |
|---:|---|---|---:|---|
| 10 | [Automated Design of Agentic Systems](https://arxiv.org/abs/2408.08435) — Hu et al. | 2025 / ICLR | 1,106 | code-as-agent + archive + meta-agent 搜索；验证集驱动搜索有成本/过拟合 |
| 11 | [Gödel Agent](https://arxiv.org/abs/2410.04444) — Yin et al. | 2025 / ACL main | 306 | 运行时 monkey-patching 自改；与宿主控制面相容性最差，只作隔离对照 |
| 12 | [Darwin Gödel Machine](https://arxiv.org/abs/2505.22954) — Zhang et al. | 2026 / ICLR | 802 | 开放式 archive + 自改代码；作者自报 objective hacking 与约 $22k 单次 SWE-bench 成本 |
| 13 | [A Self-Improving Coding Agent (SICA)](https://arxiv.org/abs/2504.15228) — Robeyns et al. | 2025 / arXiv 预印本 | 228 | 分数/成本/时间效用选候选；5 分钟/10 美元上限塑造结果，预印本 |
| 14 | [AlphaEvolve](https://arxiv.org/abs/2506.13131) — Novikov et al. | 2025 / DeepMind 白皮书 | 2,250 | LLM 改代码 + 自动 evaluator + 程序数据库；无同行评审，系统级结果自报 |
| 15 | [GEPA](https://arxiv.org/abs/2507.19457) — Agrawal et al. | 2026 / ICLR Oral | 1,027 | 轨迹反思 + Pareto 提示进化；适合作为 dsh-rsi 低风险首批试点算法 |
| 16 | [ShinkaEvolve](https://arxiv.org/abs/2509.19349) — Lange et al. | 2026 / ICLR | 318 | 样本高效程序进化（150 样本）；元改进默认关闭是正确默认 |

### D. 递归污染、评测与独立重评估（2 + 1）

| # | 论文 | 年份 / venue | 引用 | 对 dsh-rsi 的一句话 |
|---:|---|---|---:|---|
| 17 | [AI Models Collapse When Trained on Recursively Generated Data](https://doi.org/10.1038/s41586-024-07566-y) — Shumailov et al. | 2024 / Nature | 3,650 | 未经核实的自生成内容回流会腐蚀事实与数据；原始人类证据、来源标记、冻结测试 |
| 18 | [AI Agents That Matter](https://arxiv.org/abs/2407.01502) — Kapoor et al. | 2025 / TMLR | 745 | 评测要同时看准确率、成本、holdout、标准化与可复现；不能只看分数 |
| 19 | [Do Self-Improving Coding Agents Beat Textbook Baselines?](https://zenodo.org/records/25673367) — Tomar | 2026 / Zenodo 预印本 v6（单作者、非同行评审） | 1 | 独立重评估：textbook moves/placebo/一次性重设计是必需强基线；DGM 部分增益可被普通工程修复解释 |

> 2026 前沿补充（未计入 09 主清单，引用量为 lead 同日 OpenAlex 交叉查询）：[Dream-RSI](https://arxiv.org/abs/2609.14858)（66 引）、[HyperAgents](https://arxiv.org/abs/2603.19461)（253 引）、[Agentic Context Engineering](https://arxiv.org/abs/2510.04618)（ICLR 2026，867 引）。

---

## 四、这些参考材料共同说明了什么

1. **业界 2026 年的共识正在向「受治理的离线改进循环」收敛。** Google 2026-12 的企业蓝图、Prime Agent 的 Continual Harness、reef 的 receipt/版本服务、DGM 的 archive，都指向同一形态：**运行时与候选生成分离、改可编辑区、固定不可变基座、离线评测、版本化晋升、保留回滚**。这正是 `00-synthesis` 的 5 层控制面方向。
2. **“评测器是信任根”有直接工程教训。** DGM 删除检测标记、Prime Agent 的 `/refine` 学会 RCON 作弊、AI Scientist 改超时、SWE-bench Verified 被测试缺陷与污染侵蚀——都说明：**提示里说“不要作弊”没有用，必须靠权限、隔离、冻结评测器与未污染留出**。DGM 的隐藏测试都被绕过，隐藏测试不是充分条件。
3. **噪音比人们愿意承认的大。** Google 同一未改动 skill 20 次通过率 47%–68%，单次无法排序；Tomar 显示普通工程修复能回收大量 purported 自改进收益。**多次配对、强基线（placebo / 简单修复 / 一次性重设计）、置信区间、预注册、负结果入账**应写进默认协议，而不是可选加分项。
4. **元改进默认关闭。** HyperAgents、MASS、Dream-RSI、DGM 都触及改进评测/策略/自身；MASS 明确报告同质 RSI 的共享盲点，ShinkaEvolve 把 meta-prompt 进化设为默认关。这支持把循环 B 后置，并要求独立评审 + 人工批准 + 旧/新评测双跑。
5. **记忆要回到事件日志。** 高关注文章《The bitter lesson for agent memory》与 DSH 的 session log 唯一事实源一致：原始日志用查询式检索，缓存/索引可重建；不要另建有损「记忆」当权威。
6. **人的位置是「选题、判断、审查」。** Anthropic 2026-06 的内部数据与 OpenAI 的锯齿前沿都显示：执行在自动化，但审查会成为瓶颈。**人工发布门 + 独立评审不是保守，而是结构性设计**；并要监控评审容量与单位接受改进成本。
7. **开源工程可借的是数据/反馈接口，不是整套治理。** reef 的 receipt、GEPA 的 ASI、ACE 的 trace→reflect→update→dedupe、sentrux 的 baseline gate、Prime Agent 的不可变基座/快照回滚，分别补 dsh-rsi 的不同部件；**独立评审、角色分离的人工发布、发布后验证、元改进治理仍需自研**。
8. **许可/维护状态与关注度同等重要。** HyperAgents 是 CC BY-NC-SA 4.0（非商用）；Dream-RSI 主仓库无 LICENSE；DGM / HyperAgents / sentrux 已有数月到一年以上无 push；Letta 与 SWE-agent 已迁主线。使用前钉 commit 并做许可/维护审查。

## 五、方法和未验证项

- **开源工程**：只核验 GitHub REST 元数据、默认分支 README 与 LICENSE 文本（2026-12-29T16:14Z 快照），未 clone/安装/运行/审计代码；作者声称的性能/成本/benchmark/会议接收均未独立核实。主清单 16 个星数已由 lead 用 GitHub API 逐项复核，16/16 一致。
- **工程文章**：13 篇有 HN ≥100 分快照（最低 125、最高 1036；评论最高 704），2 篇为官方权威补充（低/无 HN，不计入高关注）；HN 分数只代表一次快照，受时间/平台偏差影响。文章中的厂商自报数字未独立复现。
- **论文**：18 篇主清单 + 1 篇独立重评估；venue/引用量已用 OpenAlex 与官方 proceedings/arXiv/Nature 交叉；OpenAlex 存在版本合并/年份/venue 异常（Good 1965 vs 1966、DGM ICLR 2026 vs OA 期刊转载、Tiling Agents 无 OA 记录、Tomar venue 异常），详见 09。除 Tomar 单作者预印本外，未找到原始自改进增益被多组独立团队复现的记录；这不等于不存在。
- 本清单**没有改变任何实现/规格决定**；`07`–`10` 号决策票仍待用户拍板。更多细节与证据链接以 [07](07-rsi-open-source-projects.md)、[08](08-rsi-engineering-articles.md)、[09](09-rsi-authoritative-papers.md) 为准。
