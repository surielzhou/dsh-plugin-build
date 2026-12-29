# 07 RSI 相关高星开源工程清单（≥1,000 stars）

> **数据采集日期：2026-12-30（Asia/Shanghai）**；GitHub API 实际抓取时间 **2026-12-29T16:14Z**（UTC）。下文 `created_at` / `pushed_at` 均记录为 UTC 日期。方法：用 `gh api repos/<owner>/<repo>` 取 stars、forks、license、archived、created_at、pushed_at；用 `gh api -H 'Accept: application/vnd.github.raw+json' repos/<owner>/<repo>/readme` 读默认分支 README；对 API 返回 `NOASSERTION` 或 `NONE` 的仓库，另读 `repos/<owner>/<repo>/license` 的 LICENSE 正文。**本次只读元数据、README 与 LICENSE 文本；没有 clone、安装、运行或审计任何项目的代码**。所有性能、成本、收益、基准分数、会议接收、自举等说法都是作者声明，未经独立核实。

## 筛选口径与证据分级

- **主清单**只收录抓取时 GitHub API 的 `stargazers_count ≥ 1,000` 且 `archived=false` 的工程，共 **16 个**，分三组：**核心 RSI/自演化 9 个**、**优化/搜索关键底座 4 个**、**Agent 记忆/运行时/评测支撑 3 个**。star 数仅用于过滤关注度，不代表质量、安全或对 dsh-rsi 的适用性。
- **补充阅读（不计入主清单）**：低星但相关的 `Arvid-pku/Godel_Agent`（250★），以及本轮没有列入主清单的 ADAS、Letta、OpenHands、Voyager、Reflexion 等候选，逐项说明原因；它们不计入上面的 16 个和分类计数。
- **补充候选处置**：`PrimeIntellect-ai/prime-agent` 已核读 README 与 LICENSE 并纳入核心组；`sentrux/sentrux` 在核读后因「结构质量反馈 + 基线门禁」与评测支撑直接相关而纳入支撑组（≥1,000★），但成熟度风险单独标注。其余相关性较弱、已迁移或停更的候选放补充阅读，未凑数。
- **证据类型**（全文按此区分）：

| 类型 | 含义 | 本文中出现处 |
|---|---|---|
| 实际可复核数据 | 本次 `gh api` 返回的元数据与读到的 LICENSE 文本 | 速览表、每个项目的元数据行、许可结论 |
| README 机制 | README 对机制的描述；本次未读源码，不能证明代码确实如此实现 | 每个项目的「RSI 机制」 |
| 作者声明 | README 中的性能/成本/基准分数/会议接收/自举/“SOTA”等 | 标注「作者声明」，均未独立核实 |
| 本次未验证 | 运行、复现、代码审计、漏洞验证 | 见文末「未验证与限制」 |

## 速览表

| # | 名称（GitHub 仓库） | 分类 | Stars | Forks | License（SPDX / 说明） | 最近 push（UTC） | 一句话定位 |
|---|---|---|---|---:|---:|---|---|---|
| C1 | [Human-Agent-Society/reef](https://github.com/Human-Agent-Society/reef) | 核心 | 7,628 | 773 | Apache-2.0 | 2026-12-29 | 持续自改进 agent 的基础设施：记录调用与反馈，训练权重或演化 harness，并服务选定版本 |
| C2 | [facebookresearch/HyperAgents](https://github.com/facebookresearch/HyperAgents) | 核心 | 3,018 | 383 | **CC BY-NC-SA 4.0**（API `NOASSERTION`，读 `LICENSE.md`） | 2026-07-31 | Meta 的自指自改进 agent 研究代码 |
| C3 | [PrimeIntellect-ai/prime-agent](https://github.com/PrimeIntellect-ai/prime-agent) | 核心 | 23,361 | 2,557 | **MIT**（API `NOASSERTION`，读 `LICENSE`：含 TypeScript port 的 MIT 归属说明） | 2026-12-29 | 自我改进的 RLM harness：Continual Harness + `/refine` |
| C4 | [Prism-Shadow/penguin-harness](https://github.com/Prism-Shadow/penguin-harness) | 核心 | 4,220 | 433 | Apache-2.0 | 2026-12-29 | 自演化 Harness OS：Optimizer + 并行 Evaluator 只保留更高分版本 |
| C5 | [lsdefine/GenericAgent](https://github.com/lsdefine/GenericAgent) | 核心 | 14,621 | 1,697 | MIT | 2026-12-29 | 从约 3K 行种子代码长出技能树的自演化 agent 框架 |
| C6 | [zhengkid/Dream-RSI](https://github.com/zhengkid/Dream-RSI) | 核心 | 1,703 | 146 | **NONE**（本仓库无 LICENSE 文件；README 指向 [google-research/dream-rsi](https://github.com/google-research/dream-rsi)，该镜像 API 为 Apache-2.0） | 2026-12-21 | 用「历史回放世界」改进探索策略的元层 RSI 研究 |
| C7 | [ANative-Lab/EvoAgentX](https://github.com/ANative-Lab/EvoAgentX) | 核心 | 3,477 | 341 | **MIT**（API `NOASSERTION`，读 `LICENSE`：MIT + AFlow/LiveCodeBench 第三方声明） | 2026-10-31 | 自动构建、评测、演化 agent 工作流的框架 |
| C8 | [kayba-ai/agentic-context-engine](https://github.com/kayba-ai/agentic-context-engine) | 核心 | 2,623 | 312 | Apache-2.0 | 2026-09-24 | 从执行 trace 提炼策略并维护 Skillbook 的上下文学习引擎（ACE） |
| C9 | [jennyzzt/dgm](https://github.com/jennyzzt/dgm) | 核心 | 2,654 | 482 | Apache-2.0 | 2025-08-13 | 迭代改写自身代码并用编码基准验证的 Darwin Gödel Machine |
| O1 | [gepa-ai/gepa](https://github.com/gepa-ai/gepa) | 优化底座 | 8,046 | 687 | MIT | 2026-12-28 | 读完整 trace 做反思式文本优化与 Pareto 选择 |
| O2 | [stanfordnlp/dspy](https://github.com/stanfordnlp/dspy) | 优化底座 | 39,735 | 3,676 | MIT | 2026-12-28 | 声明式 LM 程序框架与 prompts/weights 优化器 |
| O3 | [algorithmicsuperintelligence/openevolve](https://github.com/algorithmicsuperintelligence/openevolve) | 优化底座 | 8,154 | 1,292 | Apache-2.0 | 2026-12-29 | 社区版 AlphaEvolve 风格进化式编码：MAP-Elites + 岛屿 |
| O4 | [SakanaAI/ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve) | 优化底座 | 1,642 | 321 | Apache-2.0 | 2026-12-28 | 高样本效率的开源程序进化（archive / 岛屿 / novelty / bandit） |
| S1 | [mem0ai/mem0](https://github.com/mem0ai/mem0) | 支撑 | 71,134 | 8,533 | Apache-2.0 | 2026-12-16 | Agent 的持久记忆层 |
| S2 | [SWE-agent/SWE-agent](https://github.com/SWE-agent/SWE-agent) | 支撑 | 21,050 | 2,309 | MIT | 2026-12-21 | Agent-Computer Interface 与 SWE-bench 评测 harness（README 称已被 mini-swe-agent 接棒） |
| S3 | [sentrux/sentrux](https://github.com/sentrux/sentrux) | 支撑 | 3,358 | 301 | MIT | 2026-03-19 | 实时代码架构质量传感器与基线门禁 |

> 所有主清单项目的 `archived` 均为 `false`。创建时间见每个项目详述；全部日期为 UTC。

---

## 核心 RSI / 自演化（9 项）

### C1. reef（Human-Agent-Society/reef）— 持续自改进 agent 的基础设施

- **元数据**：Stars 7,628 · Forks 773 · License Apache-2.0 · created 2026-08-31 · pushed 2026-12-29 · archived=false。
- **定位**：给 agent 加一层「会学习的代理层」：模型调用经 Reef 时留下记录，用户/评测以 receipt 关联反馈（分数、grader、rating）；recipe 从这些记录训练新权重或新 harness（prompts/rules/skills 文本树），并由 `tests` 决定候选版本是否上线。
- **RSI 机制**（README）：**改进对象**是模型权重（Slime/SGLang 或 Tinker 后端）和 harness（文本树，另提到 `python` harness 适配器可演化 Python 程序）；**反馈/评测/选择**是 scenario 记录 → sample → recipe 轮次(train/propose) → `tests` 选择服务候选，「A tree that wins becomes a version」；**但 README 明说没有 tests 时该轮最后一个候选直接服务**。**归档/版本化/回滚**：artifact repository 保留每个版本（Git LFS 管理 checkpoint），部署选择要服务的版本，scenario 支持按流量在版本间分流；未直接使用「rollback」一词。**元改进**：内置 Meta-Harness recipe 让模型读整个搜索产物并写出新 harness tree（含代码），属于 harness 重设计而非改进评测/流程本身。
- **可借鉴**：receipt 把「一次调用」与「对该调用的反馈」关联起来，是 dsh-rsi 证据账本可直接借鉴的最小数据模型；recipe → 候选 → 评测 → 服务的分层，以及 harness-as-text-tree 与 artifact repository，对应「证据 → 候选 → 版本」；公开的 GEPA/ACE/ReasoningBank/Meta-Harness recipes 说明同一底座可以挂不同优化器。
- **不应照搬**：无 tests 时默认让最后候选上线，是 dsh-rsi 不能接受的宽松默认；README 自己提醒 harness tree 应写在 agent 项目之外（因为 session 能写项目文件，可能改变下一次运行的 harness），这正说明「可改对象目录隔离」必须是硬约束；部署 token「opens every route」；当前正处 control plane + workers 重构，README 承认部分 recipes 在 main 上可能失败。
- **成熟度/风险**：7.6k★、2026-08 创建、更新频繁，是本次最贴近「版本服务 + 证据反馈」的工程；但项目仍很新、重构中，权重训练链路重，性能与稳定性均为作者声明，未实测。

### C2. HyperAgents（facebookresearch/HyperAgents）— 自指自改进 agent 研究代码

- **元数据**：Stars 3,018 · Forks 383 · API `NOASSERTION`；LICENSE.md 正文为 **CC BY-NC-SA 4.0**（Attribution-NonCommercial-ShareAlike 4.0 International）· created 2026-03-19 · pushed 2026-07-31 · archived=false。
- **定位**：README 一句话描述为「能针对任意可计算任务优化的自指自改进 agent」；仓库是 facebookresearch 组织下的研究代码（README 链接 Meta 的研究页面与 arXiv 论文），入口 `generate_loop.py --domains <domain>`，含 `meta_agent.py`、`task_agent.py`、`run_meta_agent.py`（README 称用于帮助运行 meta agent 并获取 diffs）。
- **RSI 机制**（README）：可确认的只有**文件结构与元/任务 agent 的分层**，以及 `outputs/` 保存输出、实验日志另放 Google Drive。`run_meta_agent.py` 提到获取 diffs，暗示候选以 diff 呈现（推断，README 未展开）；**README 没有描述改进对象清单、评测/选择门槛、候选归档、版本化或回滚**，需读论文（README 链接 arXiv:2603.19461）与源码才能补齐，本次未做。
- **可借鉴**：把 meta agent 与 task agent 分文件、把 diff 作为候选单元的思路（若代码核实）与 dsh-rsi 的补丁式候选契合；研究日志公开可供复核。
- **不应照搬**：**许可含 NonCommercial 与 ShareAlike**，不能直接拷入商业/闭源 DSH 插件，需改写或另行取得授权；README 明确警告会执行不可信的模型生成代码；README 很简短，工程治理信息不足。
- **成熟度/风险**：3k★ 说明关注度高，但 2026-07-31 后已约 5 个月无 push；研究代码、无发布/兼容性/安全说明；许可为 CC BY-NC-SA 4.0，**不可直接用于商业/闭源集成，只用思想、不引代码**。

### C3. Prime Agent（PrimeIntellect-ai/prime-agent）— Continual Harness + `/refine`

- **元数据**：Stars 23,361 · Forks 2,557 · API `NOASSERTION`；LICENSE 正文为 **MIT**（Copyright 2025-2026 Prime Intellect Ltd.；末尾注明是 Prime Agent TypeScript 产品的 port，原作者 Mario Zechner，MIT）· created 2026-05-08 · pushed 2026-12-29 · archived=false。
- **定位**：README 称其为「self-improving RLM harness」：Recursive Language Model 把上下文当变量、把递归子 agent 当函数调用；Continual Harness 把补充 prompts、memories、skill descriptions、可复用 subagent specifications 作为持久状态，由 Prime Agent 做「小步、有证据」的精炼。
- **RSI 机制**（README）：**改进对象**是 supplemental harness state（prompts / memories / skill descriptions / subagent specs），**不改模型权重，也永不改写不可变的基础 system prompt**；`/refine` 审阅当前 trajectory 后应用更新，更新默认只作用于本地 session，并保留 recorded refinement history；README 明确说它不替代对新可执行 skill 的打包与评审。**反馈/评测/选择**：README 没有说 `/refine` 走 benchmark 对比或评分门禁，只说是 evidence-backed；`/autonomous` 另有用户自定义 quality gates，但 README 强调 gate 只验证其验证的内容、到预算上限不代表成功。**归档/版本化/回滚**：记录快照支持回滚（原句 “recorded snapshots support rollback”），粒度与存储格式未说明。
- **可借鉴**：**冻结 base prompt、只允许改补充状态**的分层，正是 dsh-rsi 可以引用的边界设计；默认 session 本地，降低跨会话经验污染；refinement history + snapshots 对应候选台账与回滚；「不替代打包和评审新可执行 skill」把代码级改动与文本级经验分开。
- **不应照搬**：`/refine` 是同一 agent 对自身轨迹的 review，不是独立评审；没有候选对比评测与人工发布审批的描述；README 的安全警告说明 worker/kernel「不是安全沙箱」，模型生成的 Python 与项目命令以用户权限执行，建议一次性 clone/worktree 或外部沙箱；snapshot 回滚能力本次未实测。
- **成熟度/风险**：23.4k★、更新极频繁，公司背书并有 arXiv 论文（README 声明）；但 2026-05 才创建、产品化早，权限面大；MIT 许可清晰。适合作为**机制与不变量**的一手参考，不是可直接嵌入 dsh-rsi 的控制面。

### C4. PenguinHarness（Prism-Shadow/penguin-harness）— Optimizer + 并行 Evaluator 的 Harness OS

- **元数据**：Stars 4,220 · Forks 433 · License Apache-2.0 · created 2026-07-19 · pushed 2026-12-29 · archived=false。
- **定位**：README 自称「Self-Evolving Harness OS for RSI」：多个 agent 应用共享同一底座、模型固定（while the model stays fixed），通过 20+ RSI 算法演化 agent 的 prompts、Skills、tools 和 hooks；提供桌面端、Web、CLI 与 SDK。
- **RSI 机制**（README）：**改进对象**是 prompts 与 Skills（RSI 算法段落还提到 tools 和 hooks），模型不变；**反馈/评测/选择**是 Self-Evolution Workbench 用 Optimizer 与并行 Evaluators 在 Benchmarks 上改进，「keep a version only when it scores higher」；**归档/版本化/回滚**：benchmark 页面有跨版本分数图，应用每次改动保留可恢复版本（对于自演化版本本身是否可回滚，README 未单独说明）；**未描述独立评审与人工发布审批**。
- **可借鉴**：`Optimizer + 并行 Evaluators + 仅在更高分时保留版本` 是 dsh-rsi 自动评测门禁的最小可运行形态；分数-版本可视化；Agent Sandbox 与 Vault（模型只见 key 名不见值）可作为候选隔离执行的参考；插件市场说明 Skills/hooks 可打包分发，涉及供应链治理。
- **不应照搬**：单一 benchmark 分数更高即保留，README 未提 held-out、重复试验、方差、成本约束，易过拟合与追噪声；README 的「20+ 算法」「1/70、1/58 成本」等属作者/营销声明，未核实；修改 tools/hooks + 一句话生成 app + 插件市场扩大攻击面，dsh-rsi 不应默认自动安装或自动启用。
- **成熟度/风险**：4.2k★、2026-07 创建且更新频繁；Apache-2.0；产品化程度高，但 README 明显营销化，模型名/成本/分数不能当独立证据；安全特性（Sandbox、Vault、approval modes）只是 README 声明，本次未验证。

### C5. GenericAgent（lsdefine/GenericAgent）— 从任务中结晶技能树

- **元数据**：Stars 14,621 · Forks 1,697 · License MIT · created 2026-01-16 · pushed 2026-12-29 · archived=false。
- **定位**：极简自演化自治 agent 框架：约 3K 行种子代码、9 个原子工具、约 100 行 Agent Loop；设计哲学是「不预加载技能，而是演化技能」。
- **RSI 机制**（README）：**改进对象**是记忆/技能——L0 元规则、L1 洞察索引、L2 全局事实、L3 Task Skills/SOPs、L4 Session Archive；模型不变，通过 `code_run` 可动态写脚本、装包、调 API 把能力固化为工具。**反馈/评测/选择**：每次解决新任务后「自动把执行路径结晶为可复用 Skill」，下次直接回忆调用；README **没有**技能入库前的自动验证、评分对比、隔离评测门禁。**归档/版本化/回滚**：无候选版本或回滚说明。
- **可借鉴**：L0–L4 的分层（规则/索引/事实/技能/会话归档）与「任务后提炼 SOP」流程，可作为 dsh-rsi 从 session 证据生成候选技能的原型；但应把「自动结晶直接写入」改成「生成候选 → 评测 → 批准 → 入库」。
- **不应照搬**：自动写长期记忆且无门禁；系统控制面极大（真实浏览器、终端、文件、键鼠、ADB，`code_run` 可装包写脚本）；无沙箱/审批/回滚的强制说明；README 的「整个仓库由 GenericAgent 自主完成」是作者声明（自举证明），未核实。
- **成熟度/风险**：14.6k★、更新频繁、MIT；但 README 含对比表与性能图，营销成分较重；技术报告与评测数据在另一仓库；适合作为「技能自增长」案例而非安全自改底座。

### C6. Dream-RSI（zhengkid/Dream-RSI）— 改进探索策略的元层 RSI

- **元数据**：Stars 1,703 · Forks 146 · API **NONE**（本仓库无 LICENSE 文件）· created 2026-09-13 · pushed 2026-12-21 · archived=false。README 指向 [google-research/dream-rsi](https://github.com/google-research/dream-rsi)（同日 API：139★、24 forks、Apache-2.0、pushed 2026-12-21）；README 称已获 ICLR 2027 接收（作者声明，本次未核实）。
- **定位**：把「如何探索」作为自改进对象：已完成的 discovery 历史记录了一棵含探索决策与代码执行结果的树；候选探索策略只读历史、在树上以不同方式回溯/分支/并行/停止，相当于在「world model」里 dream，不重跑 discovery agent 或 evaluator。
- **RSI 机制**（README）：**改进对象**是 exploration policy（分支、并行探索、停止决策），**底层 coding agent 不改**（原文 “leaving the underlying coding agent unchanged”）；**反馈/评测/选择**：在线 discovery 记录 trace → 转成 replay simulator pool → 候选策略在 pool 上低成本 off-policy 评估与精炼 → 改进后的策略重新部署并继续扩充 pool；**归档/版本化/回滚**：历史记录 / pool 持续累积，但**未描述**候选版本账本、批准门禁或回滚。README 图表声称 1.22×/1.74×/162× 等改进（作者声明，未核实）。
- **可借鉴**：「历史回放当作模拟器」对 dsh-rsi 的离线评测层很有启发：在已记录的 session/trace 上回放不同的检索、分支、停止或上下文策略，比反复昂贵 rollout 更省；元改进与任务工件改进分层。
- **不应照搬**：研究代码 + 特定领域（算法工程、数学优化、GPU kernel）；replay 只模拟已发生轨迹，**不能替代真实 held-out 评测**，也不能证明线上收益；主仓库无 LICENSE 文件，不能视为开源可复用；效果数字为作者声明。
- **成熟度/风险**：1.7k★，Google/UMD/UVA 学术工作，2026-09 创建、更新到 2026-12-21；许可与可维护性风险高；作为**方法论参考**，不建议作为依赖。

### C7. EvoAgentX（ANative-Lab/EvoAgentX）— 可演化 agent 工作流框架

- **元数据**：Stars 3,477 · Forks 341 · API `NOASSERTION`；LICENSE 正文为 **MIT**（另含 AFlow、LiveCodeBench 的 MIT 第三方声明）· created 2025-04-15 · pushed 2026-10-31 · archived=false。
- **定位**：开源框架，用自动、模块化、目标驱动的方式构建、评测与演化 LLM agent / 多 agent 工作流；支持自动生成 workflow、内置评估、记忆、工具与 Human-in-the-Loop。
- **RSI 机制**（README）：**改进对象**是 agent 工作流与 prompts，内置算法 TextGrad、MIPRO、AFlow（MCTS 演化 workflow）、EvoPrompt；**反馈/评测/选择**：内置 evaluators 按任务标准评分，算法以数据集驱动；作者报告在 HotPotQA/MBPP/MATH 上随机 50 验证 / 100 测试，例如 TextGrad 将 MATH 从 66 提到 76、AFlow 将 MBPP 从 69 提到 79（作者声明）。**归档/版本化/回滚**：README 未描述；HITL 是 workflow 运行期的 interceptor 批准/拒绝某个 action（示例为 EmailSend），**不是**版本评审或发布审批。
- **可借鉴**：把 workflow 结构（agent 角色与连接）也当作可优化对象；验证/测试划分、「候选工作流 → 评分 → 选择」的算法适配器；HITL interceptor 的「动作级审批」可作为 dsh-rsi 工具调用审批的语义参考，但需与版本发布审批分开设计。
- **不应照搬**：用单一验证分数挑候选，无可复现实验协议/方差/成本的说明；无独立评审、发布审批、回滚与版本账本；README 对比表是作者自己跑的，不能当独立证据；算法与评估接口可能随版本演进。
- **成熟度/风险**：3.5k★、2025-04 创建、最近 push 2026-10-31（约 2 个月无更新）；MIT（含第三方声明）；学术项目，适合作为**算法与工作流抽象**参考。

### C8. ACE / Agentic Context Engine（kayba-ai/agentic-context-engine）— trace → Skillbook 学习循环

- **元数据**：Stars 2,623 · Forks 312 · License Apache-2.0 · created 2025-10-15 · pushed 2026-09-24 · archived=false。
- **定位**：Kayba 开源的上下文学习引擎（同时是 Kayba 托管服务的引擎）：Agent 执行任务，Reflector 从执行 trace 提取成败经验，SkillManager 维护 Skillbook（持久策略集合）；不微调权重、无训练数据、无向量库（`ACELiteLLM` 路径）。
- **RSI 机制**（README）：**改进对象**是上下文/记忆（Skillbook 中的 strategies）；**反馈/评测/选择**：三角色 Agent → Reflector（分析 trace，可写/执行 Python 的 Recursive Reflector）→ SkillManager（增/改/删 strategies）；标准流水线 `AgentStep → EvaluateStep → ReflectStep → UpdateStep → DeduplicateStep`，支持 `.learn_from_feedback()`、`.learn_from_traces()`、`.save()`；作者报告 Tau2 上以 held-out test split 测得 pass^4 翻倍（作者声明）。**归档/版本化/回滚**：README 未描述 Skillbook 版本化、候选评测准入、回滚或人工批准。
- **可借鉴**：`trace → Reflect → Update → Deduplicate` 的流水线可映射为 dsh-rsi 从 session log 提取候选技能/提示的组件；显式 `EvaluateStep` 与去重步骤；支持从已有 trace 离线学习（Trace Analyser），与「证据入口是 session log」高度契合。
- **不应照搬**：自动更新 Skillbook 且没有候选级独立评测门禁；SkillManager 可删改策略但无审计/回滚说明；Recursive Reflector 会在沙箱中写/执行 Python（README 称 sandboxed，未核验）；Benchmark 结果来自离线评测，不能自动外推到生产。
- **成熟度/风险**：2.6k★，商业公司维护的开源引擎；push 2026-09-24（约 3 个月无更新）；Apache-2.0；适合作为**经验提炼流水线**的参考实现。

### C9. DGM / Darwin Gödel Machine（jennyzzt/dgm）— 改自身代码并用基准验证

- **元数据**：Stars 2,654 · Forks 482 · License Apache-2.0 · created 2025-05-23 · pushed 2025-08-13 · archived=false。
- **定位**：迭代修改自身代码（从而也改进自己修改代码库的能力），并用编码基准实证验证每次改动的自改进系统；仓库包含 `swe_bench/`、`polyglot/` 评估代码与 Docker 配置。
- **RSI 机制**（README）：**改进对象**是自身 Python 代码库；**反馈/评测/选择**是每次改动用编码基准（SWE-bench/Polyglot 目录）评估，入口 `DGM_outer.py`；**归档/版本化/回滚**：输出默认保存到 `output_dgm/`，README 未展开 archive、版本保留或回滚（本目录 02 笔记据论文记载其维护 agent archive；本次未读代码/论文）。**元改进**：README 明确「修改自身代码，也改进自己修改代码库的能力」，是典型的元层自改。
- **可借鉴**：把「代码级自改 + 自动基准验证」作为最高风险端的研究基线；其基准适配目录结构可用于理解 dsh-rsi 评测任务如何固定任务集与运行环境。
- **不应照搬**：允许模型改自身代码并执行不可信生成代码（README 专门警告）；把公开 benchmark 当作选择器会诱发 objective hacking（02 笔记记录了检测函数被绕过案例）；资源开销大；没有独立评审、人工发布环节；实验研究代码。
- **成熟度/风险**：2.7k★，Sakana AI 等学术项目；2025-08-13 后约 16 个月无 push；Apache-2.0；作为**历史基线与风险教材**，不是可维护依赖。

---

## 优化 / 搜索关键底座（4 项）

### O1. GEPA（gepa-ai/gepa）— 反思式文本参数优化与 Pareto 前沿

- **元数据**：Stars 8,046 · Forks 687 · License MIT · created 2025-08-05 · pushed 2026-12-28 · archived=false。
- **定位**：优化任何带文本参数的系统（prompts、code、agent architectures、configs、SVGs）；LLM 阅读完整执行 trace（错误、profiling、推理日志）诊断失败并定向改写，而非把 trace 压成单一标量。
- **RSI 机制**（README）：**改进对象**是文本工件；`optimize_anything` 超出 prompt，DSPy 适配器可进化完整 DSPy 程序；**反馈/评测/选择**：从 Pareto 前沿选候选 → 在小批次执行并捕获完整 trace → LLM 反思 → 变异（吸收所有祖先经验）→ 有改善则加入候选池并更新 Pareto 前沿；支持 system-aware merge；evaluator 通过 Actionable Side Information（ASI）返回诊断文本；用 `max_metric_calls` 限定评估预算。**归档/版本化/回滚**：维护候选池与 Pareto 前沿，但无持久化账本 / 人工发布 / 回滚说明。README 的 90× cheaper、35× faster 等为作者声明。
- **可借鉴**：**ASI 协议**（评测器返回分数 + 可读诊断，而非只返回分数）可直接用于 dsh-rsi「评测结果 → 候选反思」数据契约；Pareto 多目标避免单分绑架；显式评估预算；`GEPAAdapter`（evaluate + make_reflective_dataset）说明优化算法可与被测系统解耦。
- **不应照搬**：把 `best_candidate` 自动当发布版本；作为 Python 库，它通过回调调用 evaluator，README 未说明进程/权限隔离或安全边界；不自动获得审计与人工批准；其性能数字未独立核实。
- **成熟度/风险**：8k★、更新到 2026-12-28、MIT，集成进 DSPy/MLflow 等（README 声明），生态成熟；作为**文本级优化算法/接口**是 dsh-rsi 最贴近的候选底座之一。

### O2. DSPy（stanfordnlp/dspy）— 声明式 LM 程序与优化器

- **元数据**：Stars 39,735 · Forks 3,676 · License MIT · created 2023-01-09 · pushed 2026-12-28 · archived=false。
- **定位**：「programming—not prompting」框架：用可组合 Python 模块写 LM 系统，提供优化 prompts 与 weights 的算法（dspy.GEPA、MIPROv2 等）。
- **RSI 机制**（README）：**改进对象**是 LM pipeline 的 prompts、示例与 weights；**反馈/评测/选择**由各 optimizer 以 metric 驱动（README 引用 GEPA、MIPROv2 等论文，并给出 `dspy.GEPA(metric=..., trainset=..., valset=...)` 示例）；**归档/版本化/回滚**：`compile` 返回 optimized program，README 未提供版本账本/回滚/发布治理。
- **可借鉴**：声明式程序 + metric 契约，让「被优化对象」与「评估」有明确接口；optimizer 可插拔（GEPA/DSPy 分层）是 dsh-rsi 将「候选生成算法」做成可替换模块的参考。
- **不应照搬**：DSPy 是优化库，不是自改进治理系统；不要把 compile 结果自动发布；README 提到 LM API 迁移有 breaking changes，需锁定版本。
- **成熟度/风险**：39.7k★、长期活跃、MIT，斯坦福项目；生态成熟，但只覆盖「优化」底座这一层。

### O3. OpenEvolve（algorithmicsuperintelligence/openevolve）— 质量-多样性程序进化

- **元数据**：Stars 8,154 · Forks 1,292 · License Apache-2.0 · created 2025-05-15 · pushed 2026-12-29 · archived=false。
- **定位**：社区开源的 AlphaEvolve 风格进化式编码 agent：LLM 变异程序，MAP-Elites 与岛屿群体演化，面向任何可自动评分的问题（README 自述，非 DeepMind 官方项目）。
- **RSI 机制**（README）：**改进对象**是 `EVOLVE-BLOCK-START/END` 标记的代码（也支持 prompt optimization 示例）；**反馈/评测/选择**：`evaluator.py` 打分；MAP-Elites 按特征维度保留多样程序；island populations + 周期迁移防早熟；错误与 evaluator 输出回灌下一代 prompt；组件可设种子；有 run 级 token 预算与 checkpoint。**归档/版本化/回滚**：保留多样程序档案、checkpoint、`best_code`；README 未描述发布/回滚/独立评审。
- **可借鉴**：不只保留最高分的**质量-多样性档案**可用于 dsh-rsi 候选池；岛屿防坍缩；artifact feedback 回灌；evaluator 作为显式可替换入口；seed + checkpoint 的可复现思路。
- **不应照搬**：README 的用法把被优化程序与 evaluator 放在同一次运行中（评估进程池），未描述隔离沙箱，reward hacking 面大；README 自己说需要自动评分、人工逐候选判断会很慢；有 Docker 镜像不等于强沙箱；无人工发布/独立评审；SOTA 与加速数字为作者声明。
- **成熟度/风险**：8.2k★、2026-12-29 仍更新、Apache-2.0；社区项目，引用论文较多（README 声明）；作为**档案/选择算法**参考，不建议直接承担治理职责。

### O4. ShinkaEvolve（SakanaAI/ShinkaEvolve）— 样本高效程序进化与可恢复档案

- **元数据**：Stars 1,642 · Forks 321 · License Apache-2.0 · created 2025-09-17 · pushed 2026-12-28 · archived=false。
- **定位**：把 LLM 当智能变异算子的开放式程序进化框架：维护成功解档案、岛屿间迁移知识、并行本地或 Slurm 评估，适合有 verifier 的科学/性能优化任务。
- **RSI 机制**（README）：**改进对象**是程序（`initial.py` + `evaluate.py` verifier），也可通过 `evolve_prompts`（默认 `False`）开 meta-prompt 进化循环；**反馈/评测/选择**：`evaluate.py` 多指标验证并聚合；SQLite 数据库（默认 `programs.sqlite`）存档案与岛屿（默认 2 islands、archive cap 40）；父代选择 weighted/power_law/beam_search；novelty 检查（`novelty_llm_models` / `max_novelty_attempts`）；UCB bandit 动态选模型；**归档/版本化/回滚**：`results_dir` 持久化 population/island snapshots，支持 resume；README 未描述发布/回滚审批流程；`max_api_costs` 是预算而非硬上限（README 明说）。README 称 ICLR 2026 接收（作者声明）。
- **可借鉴**：archive + 岛屿 + novelty + bandit 的样本效率与多样性工程；`results_dir` + SQLite 的可审计/可恢复组织方式；`evolve_prompts` 默认关闭，是把**元改进做成显式开关**的好默认；本地评估进程默认不继承 `*_API_KEY`（README 说明可用 `eval_env_passthrough` 显式放行）。
- **不应照搬**：仅按 verifier 分数/档案准入，缺独立评审与人工发布；verifier 的可靠性决定一切；成本上限不是硬约束；同机评估未证明是安全沙箱。
- **成熟度/风险**：1.6k★、更新到 2026-12-28、Apache-2.0、SakanaAI 维护；学术框架，性能声明未独立核实。

---

## Agent 记忆 / 运行时 / 评测支撑（3 项）

### S1. mem0（mem0ai/mem0）— Agent 持久记忆层

- **元数据**：Stars 71,134 · Forks 8,533 · License Apache-2.0 · created 2023-06-20 · pushed 2026-12-16 · archived=false。
- **定位**：AI agent 的持久记忆层（多级 User/Session/Agent 记忆），提供 Python/JS SDK、可自托管 server 与托管 Cloud。
- **RSI 机制**（README）：**改进对象**是记忆，不是自身代码或流程；2026-04 的新算法改为**单次 ADD-only 抽取，无 UPDATE/DELETE，记忆只累积不覆盖**；增加实体链接、多信号检索（语义 + BM25 + 实体）与时间推理。**反馈/评测/选择**：无候选改进/评测选择循环；README 的 LoCoMo 92.5、LongMemEval 94.4 等为作者声明，并注明分数来自托管平台（含闭源优化），开源 SDK 只预期方向一致、数字不同。**归档/版本化/回滚**：只是记忆存储；ADD-only 设计意味着纠错/删除/回滚需另行评估。
- **可借鉴**：多信号检索与时间感知的记忆接口，可作为 dsh-rsi 存储/检索经验卡片的参考；README 主动区分托管与开源的数字差异，是披露上的好做法。
- **不应照搬**：记忆层不是自改进治理层；**只增不改不删**不适合需要撤回错误经验、或要求可回滚的候选台账；benchmark 数字不是独立证据。
- **成熟度/风险**：71k★、长期维护、Apache-2.0、商业化团队（YC S24），生产化程度高；与 RSI 核心机制相关性有限，定位为支撑。

### S2. SWE-agent（SWE-agent/SWE-agent）— Agent-Computer Interface 与评测 harness

- **元数据**：Stars 21,050 · Forks 2,309 · License MIT · created 2024-04-02 · pushed 2026-12-21 · archived=false。
- **定位**：让语言模型自主使用工具修复真实 GitHub 仓库 issue（或做安全攻防 EnIGMA / 自定义任务）的 Agent-Computer Interface；单一 YAML 配置、面向研究可改。
- **RSI 机制**（README）：**不改进自身**；提供 ACI 与 SWE-bench 评测运行方式（文档中的 benchmark batch mode），README 未展开指标与候选版本筛选 → 无候选晋升/版本化/回滚。README 明确表示主要开发已转向 **mini-swe-agent**，后者已 supersede SWE-agent，并推荐改用 mini。
- **可借鉴**：agent-computer interface 与单一 YAML 配置契约，可作为 dsh-rsi 隔离评测 runner 的接口抽象参考；batch 模式体现「固定任务集、统一口径」的评测编排；README 主动引导用户迁移，是依赖治理样本。
- **不应照搬**：本仓库已被作者自己标记为被取代，不应作为新依赖；SWE-bench 分数不能当插件改进的通用证据；README 的 SOTA 声明未独立核实。
- **成熟度/风险**：21k★、MIT、普林斯顿/斯坦福研究项目；仍推送但主线已转移；只作**评测接口/历史参考**。

### S3. sentrux（sentrux/sentrux）— 代码架构质量传感器与基线门禁

- **元数据**：Stars 3,358 · Forks 301 · License MIT · created 2026-03-11 · pushed 2026-03-19 · archived=false。
- **定位**：README 自称「帮助 AI agent 闭合反馈环路的传感器」：纯 Rust 单二进制，实时扫描代码库结构（52 种语言 via tree-sitter），输出 0–10000 的连续质量分（模块化、无环、深度、均衡、冗余 5 个指标）。
- **RSI 机制**（README）：**不自动改代码**，只提供传感器与规则：通过 MCP 暴露 9 个工具（`scan`、`health`、`session_start`、`session_end`、`rescan`、`check_rules`、`evolution`、`dsm`、`test_gaps`），agent 根据分数改代码再重扫；`sentrux gate --save .` 保存基线、`sentrux gate .` 对比发现退化，`sentrux check .` 在 CI 中做规则校验（exit 0/1）；**反馈/评测/门禁**是前后基线对比 + 阈值，不是候选版本比较；无独立评审/发布/回滚。
- **可借鉴**：`基线快照 → 改动 → 同口径复测 → 阈值门禁` 的轻量闭环与 MCP 暴露方式，可作为 dsh-rsi 评测/护栏类插件的参考；`.sentrux/rules.toml` 把约束显式化、可审查。
- **不应照搬**：单一自创质量分的效度未知，不能替代行为测试/功能评测；agent 知道分数规则后可能针对分数优化（Goodhart）；**创建 2026-03-11、最后 push 2026-03-19，活跃仅 8 天后已约 9 个月无更新**，维护与兼容风险高；README 叙事/营销较重，分数示例未独立验证。
- **成熟度/风险**：3.3k★ 但极新且停更、MIT；只建议借鉴「基线门禁 + MCP 传感器」思路，不建议作为依赖。

---

## 闭环段落覆盖：README 能证明什么、缺什么

图例：**●** = README 明确描述该能力或其实现；**◐** = 部分/间接提及，或只覆盖某个子场景；**—** = README 未描述（不代表代码一定没有，只是本次材料不足以认定）。

| 项目 | 台账（证据/版本记录） | 候选版本 | 评测门禁 | 独立评审 | 人工发布 | 回滚 | 元改进 |
|---|---|---|---|---|---|---|---|
| C1 reef | ● | ● | ◐ | — | ◐ | ◐ | — |
| C2 HyperAgents | ◐ | ◐ | — | — | — | — | ◐ |
| C3 Prime Agent | ● | ● | — | — | ◐ | ● | — |
| C4 PenguinHarness | ● | ● | ● | — | — | ◐ | — |
| C5 GenericAgent | ◐ | — | — | — | — | — | — |
| C6 Dream-RSI | ● | ● | ◐ | — | — | — | ● |
| C7 EvoAgentX | — | ◐ | ◐ | — | — | — | — |
| C8 ACE | ◐ | ◐ | ◐ | — | — | — | — |
| C9 DGM | ◐ | ● | ● | — | — | — | ● |
| O1 GEPA | ◐ | ● | ● | — | — | — | — |
| O2 DSPy | — | ◐ | ◐ | — | — | — | — |
| O3 OpenEvolve | ◐ | ● | ● | — | — | — | — |
| O4 ShinkaEvolve | ● | ● | ● | — | — | ◐ | ● |
| S1 mem0 | — | — | — | — | — | — | — |
| S2 SWE-agent | — | — | ◐ | — | — | — | — |
| S3 sentrux | ◐ | — | ● | — | — | — | — |

**八条判读要点（均以 README 为准）：**

1. **评测/选择是已解决最多的一段**：reef（tests 选候选）、PenguinHarness（更高分才保留）、DGM（每次改动过基准）、GEPA/OpenEvolve/ShinkaEvolve（evaluator 打分后入档/入前沿）、sentrux（基线门禁）都有成形的自动评测或选择。但普遍缺 **held-out 集、重复试验与方差、成本护栏、评测器/测试不可被候选修改**；reef 甚至在无 tests 时默认让最后候选服务。评测的「强度」远不如「存在性」成熟。
2. **台账是工具本地工件，不是治理账本**：reef（调用记录 + receipt 关联报告）、Prime Agent（refinement history）、ShinkaEvolve（SQLite + results_dir）、Dream-RSI（历史回放池）、ACE（Skillbook）、PenguinHarness（版本分数）各有记录，但没有一个提供「候选身份标识 = 基础版本 + 内容摘要 + 评测配置 + 预算 + 证据引用 + 角色审批」的可审计跨工具账本。
3. **独立评审在 16 个仓库的 README 中均为空白**：没有一个描述独立评审角色、评审意见结构、评审与候选生成者的隔离或必须通过评审才可晋升。EvoAgentX 的 HITL 是**运行期动作审批**（approve/reject 某 action），Prime Agent 的 `/refine` 是同一个 agent 对自身 trajectory 的 review，都不能算独立版本评审。
4. **人工发布没有被制度化为「默认拒绝自动发布」**：只有 reef 的「serves the version you choose」与 Prime Agent 用户主动 `/refine` 两类弱形式（EvoAgentX HITL 是动作审批，不是版本发布）；没有角色权限、审批记录、发布签名或「自动提案开、自动发布关」的明确约定。
5. **回滚落地最少**：Prime Agent 明确写 “recorded snapshots support rollback”；reef 保留全部版本并允许选择服务版本；PenguinHarness 应用版本可恢复；ShinkaEvolve 可 resume/snapshot。其余多是输出目录/checkpoint/Seed，**checkpoint ≠ 用户可用的回滚**；没有项目描述回滚触发条件、回滚后验证或演练。
6. **元改进仍处研究前沿且无治理**：DGM（自改代码及改自身代码的能力）、Dream-RSI（改探索策略）、ShinkaEvolve（meta-prompt 进化，默认关闭）、HyperAgents（自指，README 未展开）。除 ShinkaEvolve 把元改进做成默认关闭的显式开关外，没有一个描述对元改进的独立评测、审批或回退；而元改进改的恰是评测/策略本身，风险最高。
7. **「自动提案」容易，「可信晋升」难**：多数项目能生成候选并跑分，但把候选晋升为被用户信任的版本，需要的内容寻址、来源审计、可复现评测、人工签核、回滚预案，恰是 dsh-rsi 要自研的部分（见下节）。
8. **对 dsh-rsi 的直接结论**：可复用/适配的是**数据接口与优化算法**（receipt 关联、ASI、trace→候选流水线、archive/Pareto/MAP-Elites、基线 MCP 传感器）；必须**自研**的是**治理控制面**（权威账本、门禁强度、独立评审、人工发布、回滚与元改进治理）。

---

## 对 dsh-rsi 的选型建议

以下为基于上述 README 与元数据的**工程推论**（不是本次运行验证的结论）；Research 阶段不写实现、不引入依赖，先记录候选项与边界。

| 处置 | 对象 | 建议用法与理由 |
|---|---|---|
| **自研（核心必需）** | 权威账本与候选身份；状态机；评测门禁；独立评审；人工发布；发布后验证与回滚 runbook；元改进治理 | 16 个 README 都没有覆盖完整闭环，尤其独立评审/角色分离的人工发布/元改进治理为零。dsh-rsi 的差异化价值就在这一层：Git 权威账本 + session 证据引用；候选 ID 绑定基础版本、工件摘要、评测配置、预算、证据；门禁预注册、held-out、重复试验/方差、成本与安全护栏、评测器/测试为不可改信任根；默认拒绝自动发布；回滚需有预案和验证。 |
| **适配：数据接口 / 不变量（不引代码）** | reef 的 receipt→report→sample；Prime Agent 的「冻结 base prompt + 只改 supplemental state + refinement history + snapshot」；GEPA 的 ASI + adapter；ACE 的 trace→Reflect→Update→Deduplicate；ShinkaEvolve 的 archive/novelty/bandit 与默认关闭的元改进开关；sentrux 的 baseline→change→recheck 门禁与 MCP 传感器；Dream-RSI 的历史回放评估 | 这些是可落地到 dsh-rsi 数据结构与流程的「好部件」：证据关联、可改边界、评测反馈文本、候选提取、样本效率、轻量门禁、低成本离线回放。它们大多成熟于优化器内部或产品演示，需按 dsh-rsi 的账本/角色/权限重新建模，而不是直接照搬运行方式。 |
| **可适配为评测/优化算法后端（下一阶段 POC 候选，先审计再定）** | GEPA（MIT）、DSPy（MIT）；OpenEvolve / ShinkaEvolve（Apache-2.0）作为程序级进化参考 | 与 dsh-rsi 当前「仓库内 DSH 插件工件、prompt/技能/小补丁」范围最匹配的是文本级优化（GEPA 的 ASI + DSPy 的 metric/optimizer 抽象），可作为「候选生成/反思」的算法插件候选；程序级进化（OpenEvolve/ShinkaEvolve）超出初期范围，只作档案与选择算法参考。Research→Spec 先锁定上游 commit、审计评测器隔离与版本策略；未审计前不引入代码依赖。 |
| **不作为依赖（仅思想/风险参考）** | DGM、HyperAgents、GenericAgent、Dream-RSI 本仓库、sentrux、SWE-agent、Letta 旧仓库、reef/Prime Agent 的完整产品形态 | DGM 改自身代码、以公开基准做选择且约 16 个月未更新；HyperAgents 非商用许可且 README 信息不足；GenericAgent 自动结晶直接入长期记忆且系统控制面过大；Dream-RSI 主仓库无 LICENSE；sentrux 仅活跃 8 天且单分效度未知；SWE-agent 已被作者引导至 mini-swe-agent；Letta 活跃源码已迁移到 letta-code；reef 全量太重且重构中，Prime Agent 产品面远大于 dsh-rsi 且自评非沙箱。 |

**最重要的 8 条选型发现（与结论一致）：**

1. **没有「全套」可抄**：16 个项目中没有一个同时覆盖台账、候选版本、评测门禁、独立评审、人工发布、回滚、元改进；**独立评审与角色分离的人工发布在所有 README 中均为空白**，这是 dsh-rsi 最需要自研、也是最具差异化的部分。
2. **最接近控制面的是 reef 与 Prime Agent**：reef 提供「记录 → receipt 反馈 → recipe → tests 选版本 → 保留全部版本 → 按流量分流」；Prime Agent 提供「冻结 base prompt + 只改补充 harness 状态 + refinement history + snapshot rollback」。优先借鉴它们的数据模型与不变量。
3. **自动评测门禁常见但强度不足**：PenguinHarness「更高分才保留」、GEPA/OpenEvolve/ShinkaEvolve 的 evaluator 档案、DGM 的 benchmark 验证都是单点自动选择；没有 held-out、重复试验/方差、成本护栏、评测器防篡改的制度化设计，reef 甚至默认「无 tests 则最后候选上线」。
4. **候选多样性与档案管理有现成好设计**：GEPA 的 Pareto 前沿、OpenEvolve 的 MAP-Elites + 岛屿、ShinkaEvolve 的 archive + novelty + bandit 都值得适配；但它们是优化器内部状态，不是可审计账本，需升级为带内容寻址、评测配置与证据引用的候选记录。
5. **「回滚」最不成熟**：只有 Prime Agent 明确写 snapshot 回滚，reef 是保留全版本并可选择服务版本，PenguinHarness 是应用版本可恢复；其余只有输出目录/checkpoint/resume。dsh-rsi 必须把回滚列为发布门禁的一部分（预案、验证、演练），不能假定 checkpoint 等于回滚。
6. **许可与维护状态是硬约束**：HyperAgents 是 CC BY-NC-SA 4.0（非商用 + 相同方式共享）；Dream-RSI 主仓库无 LICENSE（README 指向 Apache-2.0 的 google-research 镜像）；sentrux 仅活跃 8 天后约 9 个月无 push；DGM 16 个月无 push；HyperAgents 约 5 个月无 push；Letta、SWE-agent 已把活跃源码/主线迁走。**只借思想、独立实现，锁定上游 commit 并做许可审查。**
7. **最值得直接借鉴的是四类数据/反馈接口**：reef 的 receipt 关联报告、GEPA 的 ASI 诊断反馈、ACE 的 trace→Reflect→Update→Deduplicate 流水线、sentrux 的基线门禁 + MCP 传感器；它们能分别补上 dsh-rsi 的证据关联、评测反馈、经验提炼、轻量护栏，但必须落在 Git 账本 + DSH session log 引用上，不能依赖外部服务。
8. **元改进应默认关闭且单独分级**：DGM 改自身代码、Dream-RSI 改探索策略、ShinkaEvolve 可进化 meta-prompt、HyperAgents 自指，均无元改进治理。dsh-rsi 应参考 ShinkaEvolve 的显式开关（默认关）与 Dream-RSI 的历史回放低成本评估，把评测器/策略/流程的改动设为最高审批门槛，先于任何自动元改进上线。

---

## 未验证与限制

- **未运行、未安装、未 clone 任何项目**；没有复现任何 benchmark、成本、延迟或收益数字；没有核实作者声称的性能/SOTA、ICLR/NeurIPS 接收、自举（如 GenericAgent 的「整仓库由自己提交」）等。文中所有此类数字均为**作者声明**。
- **没有做代码质量、安全或供应链审计**。以下均为基于 README 的**风险假设**，未经漏洞验证或红队测试：DGM/ADAS/HyperAgents/GenericAgent 等会执行不可信的模型生成代码；优化器与 evaluator 同环境运行可能被 reward hacking；单一分数或自创质量分会诱发 Goodhart；长期记忆/技能自动写入可能造成经验污染；插件市场与 hooks/tools 修改带来供应链风险；元改进缺少治理可能放大偏差；sentrux 的 `rules.toml` 约束可能被针对性优化。
- **只读了默认分支 README、LICENSE 与 GitHub API 元数据**；未读论文、`docs/` 子目录、源码、issues/PR/discussions、release notes。README 可能滞后、精简或与代码不一致（例如 HyperAgents 与 DGM 的 README 都很短，机制细节不足；Dream-RSI 的细节主要在论文/官网）。本文写的「README 未描述」不等于代码没有该能力。
- **star/fork 是 2026-12-29T16:14Z 的一次快照**，会随时间变化；`pushed_at` 只代表默认分支/仓库最近一次推送时间。star 数不表示质量、安全或适用性。
- **许可结论仅基于 API 元数据与 LICENSE 文本核对，不构成法律意见**：HyperAgents 的 `LICENSE.md` 为 CC BY-NC-SA 4.0；EvoAgentX 的 LICENSE 含 AFlow/LiveCodeBench 第三方 MIT 声明；Prime Agent 的 LICENSE 是 MIT 并含 TypeScript port 归属说明；Dream-RSI 仓库本身未检测到 LICENSE（README 指向的 google-research/dream-rsi 经 API 查询为 Apache-2.0，需以该仓库 LICENSE 为准）。实际使用前应由项目方做许可合规审查。
- **没有核实 `gh api` 之外的外部页面**（如官网、博客、论文）；文中「官方/作者称」仅转述 README 内的链接与文字。任何未标注「作者声明」的机制描述仍只是 README 描述，不是运行验证。
- 文中的选型建议与「应自研/不应照搬」均为**工程推论**，尚未与用户的产品/架构决定合并，也不代表 dsh-rsi 已决定采用任何上游项目。

---

## 补充阅读（不计入 ≥1,000 主清单）

下表均为本次用同一方法（`gh api` 元数据 + README）核到的候选；除 Godel_Agent（250★）与 google-research/dream-rsi（139★）外，其余候选本身满足 ≥1,000★，但未列入主清单（原因见列），因此**不计入主清单 16 项及分类数量**。

| 项目 | Stars | Forks | License | 最近 push（UTC） | 不列入主清单的原因 | 与 RSI 的关系（README/元数据） |
|---|---:|---:|---|---|---|---|
| [Arvid-pku/Godel_Agent](https://github.com/Arvid-pku/Godel_Agent) | 250 | 58 | MIT | 2025-09-17 | **Stars 仅 250，低于 1,000 门槛** | 通过 monkey patching 在运行时自修改；`results/` 保存各任务自优化代码与测试输出；评测任务脚本改编自 ADAS；README 要求配置 OpenAI key。低星但主题最相关，故补充。 |
| [ShengranHu/ADAS](https://github.com/ShengranHu/ADAS) | 1,677 | 243 | Apache-2.0 | 2025-01-28 | 2025-01 后无 push（约 23 个月）；README 机制描述有限，论文/机制已在本目录 02 笔记覆盖 | Meta Agent Search：meta agent 据已有发现迭代用代码写出新 agent；每个领域独立 `search.py`，通过 `evaluate_forward_fn()` 适配新域；README 明确警告会执行不可信模型生成代码。 |
| [letta-ai/letta](https://github.com/letta-ai/letta) | 25,863 | 2,705 | Apache-2.0 | 2026-10-18 | README 明确当前活跃源码在 [letta-ai/letta-code](https://github.com/letta-ai/letta-code)，本仓库 `archive` 分支是退役的 V1 API server；本仓库不是当前主开发线 | 原 MemGPT / stateful agents，以「可学习、可自我改进的记忆」为卖点；提醒我们「高星仓库 ≠ 活跃源码」，依赖前须确认代码迁移。 |
| [OpenHands/OpenHands](https://github.com/OpenHands/OpenHands) | 96,659 | 13,036 | MIT | 2026-12-29 | README 当前主题是 Agent Canvas（多后端 coding agent 控制中心与自动化），不是候选改进/版本生命周期；未见 RSI 账本或门禁描述 | 运行 Claude Code/Codex/OpenHands 等多后端的通用自托管底座；README 警告无沙箱运行会让 agent 拥有完整文件系统访问；可作为运行时隔离的对照。 |
| [MineDojo/Voyager](https://github.com/MineDojo/Voyager) | 7,401 | 712 | MIT | 2024-04-03 | 2024-04 后无 push；机制已由本目录 02 笔记按论文覆盖 | 自动课程 + 可执行代码技能库 + 利用环境反馈、执行错误与自验证的迭代提示；Minecraft 研究环境；是「技能库」思路的源头之一。 |
| [noahshinn/reflexion](https://github.com/noahshinn/reflexion) | 3,475 | 344 | MIT | 2025-01-14 | 2025-01 后无 push，主要是论文实验代码；机制已由 02 笔记覆盖 | 语言化反馈/反思与 episodic memory 的研究代码；提供 `NONE` / `LAST_ATTEMPT` / `REFLEXION` / `LAST_ATTEMPT_AND_REFLEXION` 策略对比；属于「经验复用」而非治理系统。 |
| [google-research/dream-rsi](https://github.com/google-research/dream-rsi) | 139 | 24 | Apache-2.0 | 2026-12-21 | Stars <1,000；是 Dream-RSI 的官方代码镜像与许可参照，不单独计入 | Dream-RSI README 指向的官方代码/复现脚本仓库；与主清单 C6 同一工作。 |

---

## 来源

> 以下 URL 的 README/LICENSE 均为默认分支（全部为 `main`）且访问日期 **2026-12-30（Asia/Shanghai）**；仓库元数据来自 2026-12-29T16:14Z 的 GitHub REST API。

| 项目 | 仓库 | README | LICENSE |
|---|---|---|---|
| reef | https://github.com/Human-Agent-Society/reef | https://github.com/Human-Agent-Society/reef/blob/main/README.md | https://github.com/Human-Agent-Society/reef/blob/main/LICENSE |
| HyperAgents | https://github.com/facebookresearch/HyperAgents | https://github.com/facebookresearch/HyperAgents/blob/main/README.md | https://github.com/facebookresearch/HyperAgents/blob/main/LICENSE.md |
| Prime Agent | https://github.com/PrimeIntellect-ai/prime-agent | https://github.com/PrimeIntellect-ai/prime-agent/blob/main/README.md | https://github.com/PrimeIntellect-ai/prime-agent/blob/main/LICENSE |
| PenguinHarness | https://github.com/Prism-Shadow/penguin-harness | https://github.com/Prism-Shadow/penguin-harness/blob/main/README.md | https://github.com/Prism-Shadow/penguin-harness/blob/main/LICENSE |
| GenericAgent | https://github.com/lsdefine/GenericAgent | https://github.com/lsdefine/GenericAgent/blob/main/README.md | https://github.com/lsdefine/GenericAgent/blob/main/LICENSE |
| Dream-RSI | https://github.com/zhengkid/Dream-RSI | https://github.com/zhengkid/Dream-RSI/blob/main/README.md | 无（API 返回 NONE） |
| EvoAgentX | https://github.com/ANative-Lab/EvoAgentX | https://github.com/ANative-Lab/EvoAgentX/blob/main/README.md | https://github.com/ANative-Lab/EvoAgentX/blob/main/LICENSE |
| ACE | https://github.com/kayba-ai/agentic-context-engine | https://github.com/kayba-ai/agentic-context-engine/blob/main/README.md | https://github.com/kayba-ai/agentic-context-engine/blob/main/LICENSE |
| DGM | https://github.com/jennyzzt/dgm | https://github.com/jennyzzt/dgm/blob/main/README.md | https://github.com/jennyzzt/dgm/blob/main/LICENSE |
| GEPA | https://github.com/gepa-ai/gepa | https://github.com/gepa-ai/gepa/blob/main/README.md | https://github.com/gepa-ai/gepa/blob/main/LICENSE |
| DSPy | https://github.com/stanfordnlp/dspy | https://github.com/stanfordnlp/dspy/blob/main/README.md | https://github.com/stanfordnlp/dspy/blob/main/LICENSE |
| OpenEvolve | https://github.com/algorithmicsuperintelligence/openevolve | https://github.com/algorithmicsuperintelligence/openevolve/blob/main/README.md | https://github.com/algorithmicsuperintelligence/openevolve/blob/main/LICENSE |
| ShinkaEvolve | https://github.com/SakanaAI/ShinkaEvolve | https://github.com/SakanaAI/ShinkaEvolve/blob/main/README.md | https://github.com/SakanaAI/ShinkaEvolve/blob/main/LICENSE |
| mem0 | https://github.com/mem0ai/mem0 | https://github.com/mem0ai/mem0/blob/main/README.md | https://github.com/mem0ai/mem0/blob/main/LICENSE |
| SWE-agent | https://github.com/SWE-agent/SWE-agent | https://github.com/SWE-agent/SWE-agent/blob/main/README.md | https://github.com/SWE-agent/SWE-agent/blob/main/LICENSE |
| sentrux | https://github.com/sentrux/sentrux | https://github.com/sentrux/sentrux/blob/main/README.md | https://github.com/sentrux/sentrux/blob/main/LICENSE |
| Gödel Agent（补充） | https://github.com/Arvid-pku/Godel_Agent | https://github.com/Arvid-pku/Godel_Agent/blob/main/README.md | https://github.com/Arvid-pku/Godel_Agent/blob/main/LICENSE |
| ADAS（补充） | https://github.com/ShengranHu/ADAS | https://github.com/ShengranHu/ADAS/blob/main/README.md | https://github.com/ShengranHu/ADAS/blob/main/LICENSE |
| Letta（补充） | https://github.com/letta-ai/letta | https://github.com/letta-ai/letta/blob/main/README.md | https://github.com/letta-ai/letta/blob/main/LICENSE |
| OpenHands（补充） | https://github.com/OpenHands/OpenHands | https://github.com/OpenHands/OpenHands/blob/main/README.md | https://github.com/OpenHands/OpenHands/blob/main/LICENSE |
| Voyager（补充） | https://github.com/MineDojo/Voyager | https://github.com/MineDojo/Voyager/blob/main/README.md | https://github.com/MineDojo/Voyager/blob/main/LICENSE |
| Reflexion（补充） | https://github.com/noahshinn/reflexion | https://github.com/noahshinn/reflexion/blob/main/README.md | https://github.com/noahshinn/reflexion/blob/main/LICENSE |
| google-research/dream-rsi（补充） | https://github.com/google-research/dream-rsi | https://github.com/google-research/dream-rsi/blob/main/README.md | https://github.com/google-research/dream-rsi/blob/main/LICENSE |
