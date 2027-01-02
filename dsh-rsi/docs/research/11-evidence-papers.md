# 11 · 插件自改进能否帮到下一次任务？16 篇论文对读

> 2027-01-02 · Research · 补充 [09 论文清单](09-rsi-authoritative-papers.md) 和 [10 参考总索引](10-rsi-reference-index.md)。本文只列新增材料，不改变 07–10 号票的状态。

**先读 01、02 和 04。** 01 给出一种可追查的改进记录，02 直接比较用同样的机会多试几次，04 则追踪同一问题在下一次会话里有没有复发。这三篇分别回答“改了什么”“多花的资源是否值得”“以后还管不管用”。

这里的 *harness* 指包围模型的工具、指令、状态管理与执行流程。用当前任务的反馈修到通过、把修复迁移到新任务、让改进流程自身变好，分别需要不同的证据。下面八组按这个区别来读。实验数字均出自对应论文，文中的 DSH 例子是待验证的推论。

## 1. 相同预算下，改运行框架比多试几次更有效吗？

**01 · [Agentic Harness Engineering: Observability-Driven Automatic Evolution of Coding-Agent Harnesses](https://arxiv.org/html/2604.25850v5)**　Lin 等，2026，arXiv v5，§4.1–4.3、表 1–2。作者提出的 AHE 为每次编辑附上预测，点名预计修好的任务和可能退化的任务，下一轮再核对。使用 GPT-5.4，在 Terminal-Bench 2 全部 89 题上做一次十轮搜索，最佳配置的 pass@1 从初始的 69.7% 升至 77.0%。冻结配置转测 SWE-bench Verified 的 500 题，成功率从 75.2% 到 75.6%，每次试验平均用量从 526k 降到 461k tokens。超时或基础设施中断计失败，但不计入用量均值。跨基准更明显的信号是用量下降。

**02 · [Rethinking the Evaluation of Harness Evolution for Agents](https://arxiv.org/html/2607.12227v4)**　Wang 等，2026，arXiv v4，§4、表 1 和 3、附录 A。独立团队在 Terminal-Bench 2.1 上关闭了 AHE 的外部检索。不给单元测试、每题五次试跑时，三模型平均 pass@1 为并行采样择优 72.3%、跨任务演进框架 67.4%。另一次实验用 45 题搜索、10 题选型、34 题留出，原始与演进后框架在留出题上均为 63.2%（表中均值）。作者也报告了长程游戏中按任务演进的收益。这里对齐了试跑次数，未计改框架本身的开销，基准版本、反馈与搜索安排也有别于 01。

**对 dsh-rsi**　在同一份结果中分开列出搜索时见过的任务、未见任务的表现和总消耗。除了原插件，再加入同一模型用相近预算多试几次的对照。把“更省”和“成功率更高”分开判断。

## 2. 哪些会话证据值得转成改进建议？

**03 · [How Coding Agents Fail Their Users: A Large-Scale Analysis of Developer-Agent Misalignment in 20,574 Real-World Sessions](https://aclanthology.org/2026.emnlp-main.1011/)**　Tang 等，EMNLP 2026，[正文第 1–2 页](https://aclanthology.org/2026.emnlp-main.1011.pdf)。研究覆盖 1,639 个仓库，以开发者明确指出问题为线索，按表现、成因、代价、解决方式分类。在识别出的偏差事件中，仅 9.33% 有可见的解决记录，其中 91.49% 需要开发者明确纠正。观察法会漏掉用户默默放弃或自行修复的情况，不能用沉默推断满意。

**04 · [How Do Coding-Agent Harnesses Self-Evolve? An Empirical Study of Retrospective Adaptation](https://arxiv.org/html/2610.34938v1)**　Treude 与 Baltes，2026，arXiv v1，表 I–II。30 个 Claude Code 会话产生 125 条建议。后续 13 次迁移比较仅 7 次能充分观察原问题，2 次消除、1 次减少、4 次没有减少。SymPy 的测试命令提示让错误尝试从 5/5 降至 0/5。另一项 Sphinx 已知失败清单却让无关任务的额外基线检查从 0/5 升到 4/5。样本小，测的是具体动作复发，无法据此估计总体修复率。

**对 dsh-rsi**　让每条建议指向一次可观察事件。比如“避免重复读取表单”要同时观察易复发的场景、无关页面的额外调用，以及最终表单是否仍然正确。对照组没触发问题时，单列为证据不足。

## 3. 自动补充仓库说明值得吗？

**05 · [Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?](https://arxiv.org/html/2602.11988v3)**　Gloaguen 等，[ICLR 2026 MemAgents 研讨会](https://www.sri.inf.ethz.ch/publications/gloaguen2026agentsmd)，数据取 arXiv v3 表 2–3。模型自动生成的上下文文件在 SWE-bench 和 CTXbench 中没有显著提高解决率，平均成本分别增加 20% 和 23%。开发者写的说明优于自动生成版。研究考察了做题成本和成功率，不能据此删掉用户要求的安全、权限与协作规则。

**06 · [Probe-and-Refine Tuning of Repository Guidance for Coding Agents](https://arxiv.org/html/2606.20512v2)**　Shepard 与 Albrecht，2026，arXiv v2，表 4、图 4。用合成修复问题找出仓库说明的缺口。Qwen3.5-35B-A3B 在 200 步上限下，四轮各 500 道 SWE-bench Verified 题的平均解决率，无说明为 25.5%，静态说明为 28.3%，针对性修订后为 33.0%。主要差别在能交出可评测补丁的题目变多，补丁本身的正确率变化没有统计显著性。另一模型上的修订效果较弱。

**对 dsh-rsi**　拆开统计能否找到入口、能否产出有效结果、有效结果是否正确。对照两种写法时固定权限规则，只比较允许调整的任务提示。

## 4. 精选技能有效，能推出自动改写有效吗？

**07 · [SkillsBench: Benchmarking How Well Agent Skills Work Across Diverse Tasks](https://arxiv.org/html/2602.12670v4)**　Li 等，2026，arXiv v4，图 1。87 个任务、8 个领域、18 种模型与运行框架组合，配对比较无技能和精选技能，平均通过率由 33.9% 升至 50.5%。各组合的增幅在 4.1–25.7 个百分点之间。这个对照衡量了精选技能的价值，未单独验证自动生成技能的能力。

**08 · [SKILLREVISE: Improving LLM-Authored Agent Skills via Trace-Conditioned Skill Revision](https://aclanthology.org/2026.findings-emnlp.991/)**　Liu 等，Findings of EMNLP 2026，[正文第 2 页、表 7 和附录 B.4](https://aclanthology.org/2026.findings-emnlp.991.pdf)。根据执行证据定位技能缺陷，再运行候选版本。GPT-5.5 在本文 86 题的 SkillsBench 设置下，无技能、一次生成、最多三轮修订的成功率分别为 36.05%、39.53%、61.63%。三轮组保留观测最优结果，成功即停。论文另测迁移，单看这组数无法分离反复试跑和可复用知识各自的贡献。

**对 dsh-rsi**　保留无技能、现有技能、一次改写、迭代改写四组，分别记录编写和使用成本。两篇的题集、模型与试跑协议不同，不能用 61.63% 减 50.5% 估计自动改写的收益。

## 5. 怎么发现技能多余或用错了地方？

**09 · [Do Agents Need Optimized Skills? Simple Rewriting Beats Agentic Optimizers for Coding Agents](https://arxiv.org/html/2612.08318v1)**　Kasturi 等，2026，arXiv v1，表 2。给技能植入错误规则后，取 3 个有留出样本的任务，每题 5 轮重复、每轮测 2 项。GPT-5.5 无技能通过 29/30，PromptChain 改写通过 28/30，一轮 SkillOpt 通过 25/30，三种多步搜索各为 16/30。每组的 30 次观测仅覆盖 3 个任务，耗时也不同。若原本就接近满分，加入技能可能只会增加成本。

**10 · [SkillSkepticBench: Auditing Skill Applicability and Precondition Gating via Counterfactual Pairs](https://arxiv.org/html/2612.23635v2)**　Haozhe Zhang 等，2026，arXiv v2，研究 2–3。35 对任务保持指令和技能文件不变，只改工作区，让技能在其中一侧失去适用条件。后两项研究在其中 25 对上测试两个模型。预注册实验未能证实在技能不适用时，先探查条件优于直接提供执行指导。修复序列化与预算报告错误后，探索实验中观察到的协同收益也没能重现。这是作者自查的负结果。

**对 dsh-rsi**　设计正反场景。例如同样的自动填表提示，在可编辑、只读两个页面中分别检查有没有正确操作和正确停止。保留旧版评测器的结果与缺陷说明，避免把修正测量错误记作插件变强。

## 6. 从历史提炼记忆，换个任务顺序还有效吗？

**11 · [ReasoningBank: Scaling Agent Self-Evolving with Reasoning Memory](https://arxiv.org/html/2509.25140v2)**　Ouyang 等，[ICLR 2026，见作者机构收录](https://research.google/conferences-and-events/google-at-iclr-2026/)，表 1。把模型自判成功与失败的经历整理成策略供后续检索。WebArena 的 684 个任务中，Gemini 2.5 Pro 无记忆时成功率为 46.7%，加入 ReasoningBank 后为 53.9%，平均步数由 8.8 降至 7.4。这里使用普通记忆组，未混入额外采样组。模型自判的经验仍可能有误。

**12 · [On the Fragility of Self-Improving Agents: Variance, Task Order, and Underspecification](https://arxiv.org/html/2608.18066v2)**　Ye 等，2026，arXiv v2，表 2–3、图 3。另一团队使用更新的模型和工具框架，重新评估 ReasoningBank 与 Agent Workflow Memory。其 WebArena 无记忆基线为 54.8%，原顺序下 ReasoningBank 为 56.3%，第一次打乱任务顺序后为 49.8%。不同基准对任务顺序的敏感程度有差异。对比 11 时还要注意任务子集和模型的变化。

**对 dsh-rsi**　每轮从相同的初始记录重新开始，完整跑完一串任务，再换序重复。只把最终版本在同一题上重跑，无法看出前面哪条错误经验影响了后续任务。

## 7. 让改进流程自身变化，额外收益有多少？

**13 · [Skill∞: Recursive Self-Improvement for Agent Skill Optimization](https://arxiv.org/html/2610.35434v1)**　Tao 等，2026，arXiv v1，表 1、§4.1。用一份“如何优化技能”的说明来指导候选生成、评审和预算分配，再修订这份说明。Codex CLI 与 GPT-6 Luna 组合在 83 题上各跑 5 次，按五次尝试的平均通过率计分。保留初始优化说明时为 55.9%，使用改进后的说明为 60.7%，自然科学分组却从 60.0% 降至 57.1%。这项消融比只与无技能相比更接近递归改进的增量，仍需关注分组退化。

**14 · [RSIFlow: Adaptive Self-Improvement Workflows with an Evolving Meta-Agent](https://arxiv.org/html/2610.21791v2)**　Huan Zhang 等，2026，arXiv v2，表 2。根据失败原因选择调整模型、运行框架或产物，并从每次调整结果中改进选择策略。对 Qwen3-4B 做五轮实验，保留自适应任务流程、关闭或开启上层改进时，代码分项分别为 56.73 和 67.29，工具使用分项为 29.70 和 33.63。其方法还能改变模型参数，无法从这些数值单独归因到插件层。

**对 dsh-rsi**　要检验上层策略，可让旧流程和新流程在同一批未见故障上各提出方案，固定模型、预算和外部验收标准，再比较采纳后的收益与代价。两篇都没有验证自动获得发布权限的合理性。

## 8. 自己写测试、另请评审，各能证明什么？

**15 · [Revisit Self-Debugging with Self-Generated Tests for Code Generation](https://aclanthology.org/2025.acl-long.881/)**　Chen 等，ACL 2025，[正文图 3](https://aclanthology.org/2025.acl-long.881.pdf)。把模型自拟测试给出的对错标签与真实标签对照，发现测试偏差会误导后续调试，结合执行中间状态有助于减轻偏差。实验对象是代码生成，没有验证整套生产插件的正确性。

**16 · [Rethinking Verification in Agent Harnesses](https://arxiv.org/html/2610.34577v1)**　Zhengxin Zhang 等，2026，arXiv v1，§4–5、附录 A。对 7 个编程模型比较 17 种检查安排。独立评审模型能检查工作区、执行验证，不能修改产物，作者模型再根据反馈修订。Terminal-Bench 2.1 所选 31 题上，不同独立评审安排的平均准确率提高 5.9–9.5 个百分点，含评审和修订的估算成本为基线的 1.13–1.25 倍。题目经过筛选，评审模型固定，结果对其他评审者的适用性待验。

**对 dsh-rsi**　把“提供调试线索”“独立核查”和“批准采用”分开考察。可以分别看独立测试抓住了多少错误，评审多发现多少真实问题，额外消耗多少时间和调用。分数没有覆盖人工审批责任。

## 核验范围

检索 arXiv 全文、ACL Anthology、会议及作者机构页面，围绕框架演进、技能修订、任务顺序、等预算对照、留出任务和复核机制选取材料。逐项核对论文原文与版本，优先找能改变判断的反例和对照。03、08、15 有 ACL Anthology 正式记录，05 是研讨会论文，11 以作者机构会议清单为据。其余 11 篇按所读 arXiv 预印本标注，未据此推断会议接收情况。02、12 为不同团队在改变条件后的重评，10 为同一团队的复核。未在本地复跑任何论文，未测 DSH 兼容性。
