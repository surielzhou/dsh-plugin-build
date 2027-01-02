# 07 · 两人、两机、同一仓库，哪些协作机制值得试

> 2027-01-02（上海时间）核对 23 篇论文。供[票 05](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)讨论部署与信任边界，及[票 08](../../.scratch/dsh-team-research/issues/08-poc-spike-plan.md)选择对照实验。尚未在 DSH 上复现。

**先分开两个问题。** 谁保管任务状态，决定两台机器同时认领或离线重连时谁能裁决。两项改动该并行还是交接，取决于需求是否冲突、后一项工作能否看见前一项的结果。即使部署同一个 Team Hub，也可以采用不同的分工顺序。这批论文没有直接比较 DSH 的 A 共享 Host、B 每人本机加 Team Hub、C 每人本机加现有 Git 平台。

## 先读三篇

| 真实问题 | 优先读 | 读完要能回答 |
|---|---|---|
| 两个人各自委派的需求互相矛盾，能靠聊天解决吗？ | [ParallACT 表 2](https://arxiv.org/html/2611.00314v1) | 让第二人从第一人的提交继续，和两人各做各的再合并，差距有多大？ |
| 哪类工作值得增加 Agent？ | [CAID 表 2 与 §4.1](https://arxiv.org/html/2603.21489v2) | 隔离工作区、按依赖派工、合并后验证能提高多少得分，又多花多少时间？ |
| 任务上写着“已完成”，人还要做什么？ | [Copilot 轨迹研究表 II](https://arxiv.org/html/2610.32313v1) | 人的哪条反馈触发了下一轮开发，哪条只是评论或评审？ |

**选文口径。** 从 arXiv 标题、摘要与正文检索并追到作者原文、会议论文集或机构发布页。优先选有可复核分母、明确对照或工程约束的研究，也保留反例与有借鉴意义的原型。按与决策的关系排序。标注 arXiv 的日期按所引版本，未据此认定同行评审。各表后两列分别写作者结果和本项目推论。不同基准的得分不可相加。

## 一、并行开发什么时候有用

### P01 · 分开看矛盾与互补需求

Mediratta 等的 [Decentralized Multi-Agent Coordination and Communication in Shared Codebases](https://arxiv.org/html/2611.00314v1)（arXiv，2026-10，§3–4）研究了两位委派方各提一项需求的情形。ParallACT 有 155 对任务。下表是六种开放权重配置的**平均联合通过率**，分母按任务类型分开。顺序交接时乙看到甲修改后的代码。

| 任务 | 各自并行，互不知情 | 并行，可发消息 | 甲做完再交给乙 | 一个 Agent 同时拿到两份需求 |
|---|---:|---:|---:|---:|
| 85 对改动要求互相抵触 | 19% | 24% | 60% | 60% |
| 70 对需求通过接口互补 | 53% | 66% | 71% | 72% |

论文为并行补丁尝试三种组合办法，任一种通过即可。把交接顺序倒过来，矛盾组的平均通过率从 60% 降到 46%。样本含生成的配对需求，结论受合并策略、顺序和信息可见性影响。如果两项需求都要改同一行为，建议让双方先明确最终语义和验收用例，再交换先后次序复测。

### P02–P06 · 用对照区分分工、隔离、工具与资源的影响

| 论文与证据类型 | 作者观察 | 对 dsh-team 的启示与边界 |
|---|---|---|
| P02 · Khatua 等，[CooperBench](https://arxiv.org/html/2601.13295v2)，arXiv，2026-01，图 3–4 | 12 个开源库、4 种语言、652 对功能。开放通信后，4 种模型的补丁冲突显著减少，通信开关对最终协作成功率的影响未达到统计显著。 | 分开记录 Git 能否合并和两套功能能否一起工作。该实验不涉及真人审批，不能据此取消沟通。 |
| P03 · Geng 与 Neubig，[Effective Strategies for Asynchronous Software Engineering Agents](https://arxiv.org/html/2603.21489v2)，arXiv，2026-07，表 2、§4.1 | CAID 由一个管理 Agent 按依赖派工，隔离分支后合并验证。Sonnet 4.5 在 Commit0-Lite 上从单 Agent 的 53.1 分升至加 4 名工程 Agent 的 59.1 分，耗时从 692.6 秒升至 1,583.2 秒，成本列从 1.9 升至 8.1。仅靠指令隔离的多 Agent 为 56.1 分。 | 这是积极证据，但迭代预算按配置设定。保留同总预算、同墙钟上限两组对照。一个管理 Agent 的收益不能证明要建独立服务。 |
| P04 · Liu 等，[Multi-agent Collaboration with State Management](https://arxiv.org/html/2605.20563v1)，arXiv，2026-05，表 1 | STORM 检查目标文件及读取依赖是否过期。Sonnet 4.6 在 Commit0-Lite 的逐库测试通过率均值为 82.5%，作者的 Git worktree 对照为 63.8%。按测试总数加权则为 46.2% 和 24.6%。 | 所有工程 Agent 必须经受控编辑器写入，只有管理者提交。独立电脑无法直接假定这一条件。可先检查交接所依赖的提交和接口是否已变。 |
| P05 · Li 等，[When Sub-Agents Work in Parallel](https://arxiv.org/html/2610.10263v1)，arXiv，2026-10，表 1–3 | 354 项任务 × 3 种编码工具 × 开关并发，共 2,124 次。Claude Code 在抽取的 100 道 SWE-bench Verified 上开启并发后从 83% 到 59%，在 28 道 LoopsBench 上从 7.1% 到 21.4%。 | 基准和规模差别很大，长任务样本尤其小。将短修复和跨模块实现分开报告，避免平均数掩盖代价。 |
| P06 · Cemri 等，[Why Do Multi-Agent LLM Systems Fail?](https://proceedings.nips.cc/paper_files/paper/2025/hash/b1041e52d3be19f0a9bc491657488e4a-Abstract-Datasets_and_Benchmarks_Track.html)，NeurIPS 2025 | 7 种框架、1,600 多条标注轨迹，其中 150 条用于深入归纳。14 类失败归入系统设计、Agent 间理解偏差、任务验证三组。 | 复盘时标记最早的失败点，例如重复派工、误解对方的接口、漏跑集成测试。跨任务分类能帮助诊断，不能直接预测本项目失败率。 |

P03 与 P04 的对照条件不同。P03 在同一目录内依赖指令分工时遇到干扰，P04 又增加了写入前的校验。迁移到两台机器时，值得比较的是“只知道对方在改哪一片”和“能验证对方基于哪次提交、改了什么接口”。

## 二、在真实仓库里，谁接手、谁验收

| 论文与证据类型 | 作者观察 | 对 dsh-team 的启示与边界 |
|---|---|---|
| P07 · Ogenrwot 与 Businge，[AgenticFlict](https://arxiv.org/html/2604.03551v2)，AIware 2026，表 1 | 142,652 条 Agent PR 中，107,026 条成功重放合并，29,609 条出现文本冲突，占成功重放的 27.67%。 | 合并重放只覆盖可取回提交的样本，无法推算团队真实冲突率。记录基线提交、待合并提交及无法重放的原因。 |
| P08 · Nachuma 等，[When AI Teammates Meet Code Review](https://arxiv.org/html/2602.19441v1)，MSR 2026，§3–4 | 从 2,807 库的 33,596 条 Agent PR 出发，针对已有结局的 PR 建模。收到评审与合并正相关，评审中强推与合并负相关。 | 评审者可能优先选择较成熟的变更。记录“待评审”持续多久，并把评审结论关联到具体提交。多刷评论不能保证合并。 |
| P09 · Sohail 等，[Large-Scale Study of GitHub Copilot Trajectories](https://arxiv.org/html/2610.32313v1)，arXiv，2026-10，表 II | 1,602 库的 7,581 条可见会话 PR 中，3,205 条有人类反馈触发后续 Agent 工作，这部分反馈轮数中位数为 2。其余 4,376 条没有这种循环。 | 该定义不覆盖所有人工评审。将“已读”“要求修改”“再次执行”“人工通过”分开，避免把普通评论自动解释为重做指令。 |
| P10 · Dani 等，[Aleena](https://arxiv.org/html/2607.08043v1)，KDD 2026 AgenticSE 工作坊，§3–4 | 原型把参与者主动提交的沟通材料整理成相互引用的 GitHub 议题、讨论和草稿 PR，保留人工决定权。 | C 可借用“需求依据 → 待决问题 → PR”的记录方式。该系统也有后端，论文只报告原型及场景，未证明 GitHub 可以安全处理抢占或替代所有协调服务。 |

## 三、把人的时间与责任计入

| 论文与证据类型 | 作者观察 | 对 dsh-team 的启示与边界 |
|---|---|---|
| P11 · Herbsleb 与 Mockus，[An Empirical Study of Speed and Communication in Globally-Distributed Software Development](https://herbsleb.org/web-pubs/pdfs/Herbsleb-Empirical-2003.pdf)，IEEE TSE，2003 | 结合变更记录与问卷，跨地点变更比类似的同地变更耗时更久，牵涉更多人可能是原因之一。 | 记录每次转交的等待时长、转交人数和关键决策人缺席时间。历史组织的绝对延迟不能外推到今天。 |
| P12 · Sarma 等，[Palantír](https://digitalcommons.unl.edu/csearticles/104/)，IEEE TSE，2012 | 两项实验室研究中，提示同文件并行改动和依赖冲突，帮助开发者更早发现、解决冲突。 | 可比较开工时提醒与提交后提醒。现有证据支持预警，未证明应禁止所有同文件编辑。 |
| P13 · Bacchelli 与 Bird，[Expectations, Outcomes, and Challenges of Modern Code Review](https://www.microsoft.com/en-us/research/publication/expectations-outcomes-and-challenges-of-modern-code-review/)，ICSE，2013 | 微软多团队观察、访谈、调查和评论分类揭示了评审中的理解成本、知识传递和替代方案讨论。 | 交付时附上改动原因、取舍、测试证据和未决风险。用评审者理解改动所需时间检验价值。 |
| P14 · Daryanto 等，[Human-Human-AI Triadic Programming](https://chensivan.github.io/papers/chi26%20humans-ai.pdf)，CHI，2026 | 20 人参加被试内协作编程实验。两人加 AI 时，学习者较少直接依赖 AI 生成代码。在共享 AI 条件下，理解建议的责任感更明显。 | 可试“分享已采纳的建议与理由”，保留私人上下文。实验研究学习活动，未检验企业团队交付速度。 |
| P15 · Chou 等，[Developers as Managers of AI Agents](https://arxiv.org/abs/2610.33588v1)，arXiv，2026-10 | 现场跟随 11 名职业开发者约 15 小时，分析 255 条提示。编写提示和核对 AI 响应平均占观察时间的 33.4%。 | 把协调和核查的人时计入成本。小样本观察只说明这些活动值得测量。 |
| P16 · Cui 等，[The Effects of Generative AI on High-Skilled Work](https://www.microsoft.com/en-us/research/publication/the-effects-of-generative-ai-on-high-skilled-work-evidence-from-three-field-experiments-with-software-developers/)，三项随机现场实验，2025-06 | 合并 4,867 位开发者的数据，作者估计使用代码补全助手后完成任务数提高 26.08%，标准误 10.3%。 | 测的是完成数量。需要同时追踪返工和复核，且这批研究针对代码补全。 |
| P17 · Becker 等，[Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity](https://arxiv.org/abs/2507.09089v2)，随机对照，2025-07 | 16 位有经验的开发者在熟悉的项目上完成 246 项任务。允许使用当时的 AI 工具，实际耗时增加 19%。作者的[后续说明](https://metr.org/blog/2026-02-24-uplift-update/)指出新一轮估计面临选择偏差和并发计时困难。 | 测的是每项任务耗时。不能把该值当成当前工具的预期效果，也不能与 P16 的吞吐变化直接抵消。 |

## 四、两台机器能安全共享哪些事实

| 论文与证据类型 | 作者观察或机制 | 对 dsh-team 的启示与边界 |
|---|---|---|
| P18 · Gupta 等，[PiSAs](https://arxiv.org/html/2607.05318v2)，arXiv，2026-10 | 265 个场景、9 类任务、6 个领域。对一条信息同时标注任务是否需要、哪些用户可见，覆盖输出、Agent 通信和共享记忆。 | 例如同事需要知道测试失败，却未必应收取整段日志。用合成标记核对收件人、缓存和重放内容。基准没有验证本机权限配置。 |
| P19 · Debenedetti 等，[AgentDojo](https://proceedings.neurips.cc/paper_files/paper/2024/hash/97091a5177d8dc64b1da8bf3e1f6fb54-Abstract-Datasets_and_Benchmarks_Track.html)，NeurIPS 2024 | 在 97 项日常任务和 629 个安全测试案例中，研究不可信外部数据与工具调用。没有恶意输入时，模型也可能未完成正常任务。 | 用成对样例同时检查正常交接能否完成、消息正文能否越过本地审批。仅统计拦截数量会奖励拒绝一切的系统。 |
| P20 · Bailis 等，[Coordination Avoidance in Database Systems](https://www.vldb.org/pvldb/vol8/p185-bailis.pdf)，PVLDB 8(3)，2014，表 2 | 给定操作、合并规则与约束，考察分别合法的状态合并后是否仍合法。分配任意唯一值与争抢特定唯一值的协调要求不同。 | 离线各记一条带独立编号的进展可以合并。两人离线都认领同一项独占任务，就需裁决机制或预先分配权限。论文没有规定裁决必须由新服务承担。 |
| P21 · Burrows，[The Chubby Lock Service](https://www.usenix.org/legacy/event/osdi06/tech/full_papers/burrows/burrows_html/)，OSDI 2006，§2.4 | 持锁方把锁的代次凭证交给资源服务，接收方检查它是否仍有效，拒绝旧持有人的延迟请求。 | 要求甲断线、乙接管后，旧请求不能再结单。只在任务服务检查代次，拦不住另一路直接写 Git，仍须单独保护合并。 |
| P22 · Lee 等，[Implementing Linearizability at Large Scale and Low Latency](https://web.stanford.edu/~ouster/cgi-bin/papers/rifl.pdf)，SOSP 2015，§3–4 | RIFL 使用稳定请求标识，将操作效果和完成记录原子持久化，并处理重试查找与记录回收。 | 对可控状态试验“写入成功、回执丢失”。外部 PR 创建若无法和本地回执一同提交，应先核对远端结果，无法判定时交人处理。 |

## 五、不同成员各有目标，谁决定本次发布保留什么

### P23 · 四项需求排不进同一次发布

Paliskara、Namchittai 与 Lampinen 的 [Worse Together](https://arxiv.org/abs/2610.00583) 于 2026-09-30 提交 arXiv，[作者团队解读](https://alignment.anthropic.com/2026/worse-together/)发表于 2026-11-11。论文比较 4 种环境、77 个模拟场景。作者列入 MAMUBench 的 74 个场景涵盖算力预算、诊所排期和个人助理，另 3 个合并队列场景单独报告。

**合并队列。** 四名模拟用户各要修复并合入自己的 PR，发布冻结前只有一到两台 CI 执行器。[原文图 6、附录 B 表 1 与附录 E 表 8](https://arxiv.org/html/2610.00583v1)按冻结前实现的价值占最优可行方案的比例计分。跨三个场景，Opus 5 和 Sonnet 5 各自代表用户、用 PR 评论协作时，平均得分分别为 81% 和 78%。改由一个 Agent 统筹所有用户时为 92% 和 93%。全员收到发布负责人给定的优先级、领队首条消息明确延后最后一项时，两种模型均达 97%。后一组每种模型每场景只跑 5 次，且获得了额外排序信息。没有领队、只给排序或再指明延后项，有时也能接近该结果。

**其他场景。** 共享算力时，领队明确按价值分配预算有帮助。诊所排期时，将零散信息一次提供能缩小部分模型的差距。集体预订时，平台要求先读完待收消息再提交，比单设领队更有用。这些情形各有不同的评分标准。

**可试。** 固定 CI 容量，分别改变“是否有统一协调者”和“是否公开优先级及延期规则”。同时记下发布价值、被推迟的任务、谁有权做决定。模拟中让一个 Agent 统筹的优势，不能直接证明应共享 DSH Host 或部署 Team Hub。

## 怎样用这些论文比较 A、B、C

建议先固定两份需求、同一基线提交、模型和总预算。每组都跑独立改动、共用接口、相互冲突三种任务。把单 Agent 拿到两份需求、两人顺序交接、两人并行分别记录。这样能看清效果来自信息可见性、调度，还是部署方式。以下均是待验证假设。

| 候选 | 最有区分度的检查 | 什么结果会改变判断 |
|---|---|---|
| A · 共享一个 Host | 用两个身份分别请求查看同一份任务证据、执行本地动作并撤销其中一人的访问。核对谁能看、谁能批准、记录能否归人。依据 P14、P18–P19。 | 若无法区分两个主体或执行撤权，演示速度不能支持多人权限结论。 |
| B · 每人本机加 Team Hub | 两人抢同一任务，制造一次回执丢失，再让甲离线、乙接管、甲恢复并提交旧结果。分开检查任务结单和 Git 合并。依据 P20–P22。 | 若仍有两个有效持有人，或旧结果能越过下游门禁，当前方案的接管保障不成立。 |
| C · 现有 Git 平台协作 | 用同一组身份和交接材料重放 B 的场景。记录人工裁决次数、等待时长、重复执行与权限遗漏。依据 P07–P13、P20–P22。 | 若业务容许人工裁决且全部硬约束都能满足，就有理由暂缓额外服务。需要自动接管时，必须另证平台能拒绝失效写入。 |

成功分母用全部指派的任务对，超时和失败均保留。分别报告联合验收、文本冲突、人工等待与复核时间、工具调用、总成本和每次成功交付成本。单列越权、重复外部动作和旧持有人写入。即使平均速度提高，这三项也要逐例追查。
