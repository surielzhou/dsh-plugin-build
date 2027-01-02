# 11 · 插件自改进，怎样看出下一次真的变好了？

2027-01-02 · `dsh-rsi` 调研导读 · [上轮资料](10-rsi-reference-index.md) · [30 个高星仓库的固定版本](12-github-snapshot.md) · [研究票 12](../../.scratch/dsh-rsi-research/issues/12-evidence-review.md)

**最值得先看的证据，是一次改动能否让同类问题在新任务中少发生。** 能在本轮选出更好的版本、能把经验带到下一次任务、能让今后的改进过程更有效，分别需要三种对照。只看一条最高分曲线，分不清是哪一种。

本轮选了 **20 篇论文、20 个讨论串**，按五个问题交叉阅读。另查 **14 个新增仓库**的实现或说明，并复核上轮 16 个仓库的元数据。以下结论用于评估方案，产品范围和自治程度仍待决定。

按材料类型查阅　[论文对照与实验条件](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/11-evidence-papers.md) · [社区原帖与具体回复](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/12-community-debates.md) · [源码路径与适用边界](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/13-open-source-practice.md)

| 想先弄清什么 | 先看这两份材料 | 读时留意 |
|---|---|---|
| 自改有没有胜过多试几次 | [AHE 表 1–2](https://arxiv.org/html/2604.25850v5) 和 [独立重评表 1、3](https://arxiv.org/html/2607.12227v4) | 见过的题、选版用的题、最后报告成绩的题是否重叠 |
| 有没有学到能复用的经验 | [同仓库后续任务](https://arxiv.org/html/2610.34938v1) 和 [技能迁移](https://arxiv.org/html/2609.39148v2) | 对照组是否真的遇到了原问题，其他任务是否多做了无用功 |
| 怎样判定改进方法本身变强 | [Skill∞ 表 1](https://arxiv.org/html/2610.35434v1) 和 [AIDE²](https://arxiv.org/html/2609.26457v1) | 固定旧方法的对照组、外部验收和重复试验 |
| 代码里最容易忽视什么 | [skill-creator 选版代码](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L194-L222) 和 [Harbor 验证配置](https://docs.harborframework.com/tasks/verifier) | 哪些数据实际影响选版，谁能改动判分环境 |

## 一、先分清多试几次和改进了工具

[Lin 等的 AHE](https://arxiv.org/html/2604.25850v5)让代理每次改写工具、提示或状态管理逻辑前，先写下预计修好和可能退步的任务。在 Terminal-Bench 2 的 89 题上搜索十轮，最佳配置的单次通过率从 69.7% 升至 77.0%。冻结配置，换到 SWE-bench Verified 的 500 题，通过率从 75.2% 到 75.6%。平均 token 用量从 526k 到 461k，超时及基础设施中断未计入用量均值。这个例子里，跨题库的用量变化比成功率变化更明显。

[Wang 等的独立重评](https://arxiv.org/html/2607.12227v4)换用 Terminal-Bench 2.1，调整了检索和反馈安排。两个实验回答不同问题。

- **当场解决任务时**，不给单元测试，每题给五次试跑。三模型平均分在并行采样后择优时为 72.3%，在跨任务改写运行框架时为 67.4%。对齐的是试跑次数，还要另算改写成本。
- **评估能否迁移时**，研究者用 45 题搜索、10 题选版、34 题留到最后。表 3 中，原版和改进版的三模型平均通过率均为 **63.2%**。分模型看，变化为 +1.2、0、−1.4 个百分点。作者另在长程游戏中观察到按任务调整框架的收益。这项重评改变了实验条件，结论限于各自的任务与协议。

**社区提供的反例。** [autoresearch 第 43 串](https://github.com/karpathy/autoresearch/discussions/43)同时记录了改进、倒退和崩溃，[第 285 串](https://github.com/karpathy/autoresearch/discussions/285)追问只换随机种子能否算优化。[FrontierHarness 的质疑和回复](https://news.ycombinator.com/item?id=49538490)讨论只用一个模型比较多个框架会偏向哪些工具设计。[DGM 讨论](https://news.ycombinator.com/item?id=44135369)则厘清了跨模型迁移的软件改动与权重训练的区别。

**可借的做法。** 微软 [Agent Lightning 的实验说明](https://github.com/microsoft/agent-lightning/blob/3c7741de4d2e5cc67878c28ac2b1f9729bd2b739/skills/agent-opt/SKILL.md#L15-L27)把找到改法的开销与每次使用的开销分开。比较时可以让原版也花同等预算重试，并把没入选的候选费用算进去。重试有外部副作用的操作时，宜用模拟环境。

## 二、一次失败能教会下一次什么？

[Tang 等对 20,574 次开发会话的分析](https://aclanthology.org/2026.emnlp-main.1011/)从用户明确纠正入手。只看日志，用户不再追问可能意味着已解决，也可能意味着放弃。[Treude 与 Baltes](https://arxiv.org/html/2610.34938v1)进一步在同仓库的新任务上比较有无改动。30 个原始会话产生 125 条建议，最终测试 12 项改动，共 13 次迁移比较。只有 7 次能在对照组充分观察目标问题，其中 2 次消除、1 次减少、4 次没有减少。其余比较缺少判断依据，不能记作修复成功。

[Hermes #72269](https://github.com/NousResearch/hermes-agent/issues/72269)描述了一个具体误判。天气查询没完成，后台却把过程存成了教程，验证脚本只确认网站首页能访问。[已合入的修订](https://github.com/NousResearch/hermes-agent/pull/75865/files)补充了提示和对应测试，尚不能由此推断实际拦截率。[#72082](https://github.com/NousResearch/hermes-agent/issues/72082)又提出了另一项风险，前台按只读要求回答时，后台仍可能写入技能库。这是用户报告，未在本机复现。

中文讨论把问题分得更细。[LINUX DO 的触发讨论](https://linux.do/t/topic/1943319)区分没有记录和记录了却未调用。[另一组 Hermes 用户](https://linux.do/t/topic/1966828)认为过程可见和响应速度也会影响对“学会了”的感受。[V2EX 的浏览器场景](https://www.v2ex.com/t/1207706)提出按步骤复用和回退，但没有展示拼接最佳步骤后能否恢复正确的页面状态。

**可借的做法。** [autoharness 的归档逻辑](https://github.com/tigerless-labs/autoharness/blob/8165c7b02d42073972e5ccb8c11a20ca69bcb802/src/autoharness/lib/lifecycle.py#L23-L45)区分从未展示、展示后没调用和已调用。对插件还要再问一层，调用后是否实现了用户目标。被保存、被检索、被采用和最终成功值得分别计数。

## 三、越写越多的技能，能不能少走弯路？

| 论文对读 | 证据和适用范围 |
|---|---|
| [Evaluating AGENTS.md](https://arxiv.org/html/2602.11988v3) 与 [Probe-and-Refine](https://arxiv.org/html/2606.20512v2) | 通用自动说明在前一研究的两组任务上增加成本。后一研究从具体失败修订说明，收益部分来自能交出可评测补丁的任务增多。交出补丁和补丁正确应分开量。 |
| [SkillsBench v4](https://arxiv.org/html/2602.12670v4) 与 [SKILLREVISE](https://aclanthology.org/2026.findings-emnlp.991/) | 前者在 87 题、18 组模型与框架组合上测得，精选技能把平均通过率从 33.9% 提至 50.5%。后者根据轨迹修订自动生成的技能，涉及重复尝试和选优。题集、模型和轮次不同，两个最终分数不能直接相减。 |
| [Do Agents Need Optimized Skills?](https://arxiv.org/html/2612.08318v1) 与 [SkillSkepticBench](https://arxiv.org/html/2612.23635v2) | 前者仅有 3 个带留出样本的任务，强模型不用技能已经接近满分。后者保留请求文字，改变工作区使技能不适用，复查时没有重现部分探索性收益。可用这种正反配对测误用。 |
| [ReasoningBank](https://arxiv.org/html/2509.25140v2) 与 [独立重评](https://arxiv.org/html/2608.18066v2) | 重评中 WebArena 的无记忆基线为 54.8%，启用记忆、按默认顺序为 56.3%，第一次乱序变为 49.8%。这三项来自同一重评。两团队的模型与工具有差异。 |
| [Guan 等，ContinualSkillBench](https://arxiv.org/html/2608.03874v3) 与 [Xue 等，PAST-Bench](https://arxiv.org/html/2608.04003v1) | 前者在两个模型、三个领域的对照中发现，只保留上下文与反馈的均值接近显式技能库。后者在 26 类场景、204 个任务片段中追查经验保存、检索和更新。其 Hermes+ 总体增益差异小于运行间波动。 |
| [Piao 等，Do Self-Evolving Skills Generalize to Held-Out Tasks?](https://arxiv.org/html/2609.39148v2) | 六个基准中，在训练题上涨分的 21 个最终技能，有 5 个在测试题上保留全部增益，13 个保留部分，3 个没有保留。只看文字，评审模型很难预测某一次改写的效果。 |

[Hermes #88429](https://github.com/NousResearch/hermes-agent/issues/88429)提出，一次局部纠正可能固化成全局禁令。[HN 的记忆讨论](https://news.ycombinator.com/item?id=50779419)则追问规则适用于哪个仓库、例外何时撤销。可以专门用同名工具、规则相反的两个项目，检查经验能否在适用时被采用、在过期后被忽略。换序时从相同的初始状态重新积累经验。

## 四、怎么确认评测读到的是目标版本？

1. **选版会用掉一层数据。** [Anthropic skill-creator](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L194-L222)对改写模型隐藏测试字段，但在有留出样本时，最终按各轮 `test_passed` 选描述。这个集合实际参与选版。报告泛化效果还需要一组从未影响选版的题。
2. **可能测到了别的技能。** [skills #1352](https://github.com/anthropics/skills/issues/1352)报告并发运行时，多个候选的临时描述出现在同一目录，导致触发识别错位。[#2353](https://github.com/anthropics/skills/issues/2353)报告已安装的相似技能或本机钩子也会干扰。[源码](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_eval.py)能核对目录与名称检查，不能据此推算问题发生率。
3. **留痕和独立验证各有用处。** [autoresearch #599 的回复](https://github.com/karpathy/autoresearch/issues/599#issuecomment-4776410924)指出，分数与证明均由候选进程输出时，两者可能一起出错。[Harbor 官方文档](https://docs.harborframework.com/tasks/verifier)说明初始化模板配置独立验证环境，而手写任务同时省略模式和验证环境时默认共享。要查实际生效的配置。
4. **分母和预算也会错。** [SWE-bench #666](https://github.com/SWE-bench/SWE-bench/issues/666)用 6 条输入、2 条选中、1 条模拟解决说明报告可能出现两种分母。[DSPy #10245](https://github.com/stanfordnlp/dspy/issues/10245)讨论改变反思批量后，指标调用额度与可试的候选数不再同步。[HN 关于 SWE-bench Verified 的争论](https://news.ycombinator.com/item?id=47910388)还区分了模型接近满分和题目判错。核对时要同时保留任务编号、失败原因和实际用量。

[Chen 等的自拟测试研究](https://aclanthology.org/2025.acl-long.881/)解释了错误反馈如何带偏调试。[Rethinking Verification in Agent Harnesses](https://arxiv.org/html/2610.34577v1)在筛选出的 31 道终端任务上观察到独立评审的收益，同时报告额外成本。独立复核者可观察最终结果、指出问题。评审带来的增量和代价仍需一起测量。

## 五、改进流程本身有没有变强？

- **看得到增量的例子。** [Tao 等的 Skill∞](https://arxiv.org/html/2610.35434v1)固定任务技能的优化流程作对照。83 个任务、每题五次取均值，使用初始优化说明为 55.9%，使用修订后的优化说明为 60.7%。自然科学分组从 60.0% 降至 57.1%。[RSIFlow](https://arxiv.org/html/2610.21791v2)也比较了是否更新上层策略，但系统还可调整模型参数，不能单独归因给插件。
- **证据还不够的例子。** [Srikanth 等的 AIDE²](https://arxiv.org/html/2609.26457v1)报告八天内接受七次改动，改出的代理在四个外部基准上达到或超过人工基线。换它去主持下一轮改进时，作者明确说明，噪声和重复成本使他们无法可靠区分它与强基线。这直接划出了“做事更好”和“更会改进”的证据边界。
- **社区的三种质疑。** [MASS 评论](https://news.ycombinator.com/item?id=50048522)追问计算变便宜和方法变好的差别。[HyperAgents 支持者](https://news.ycombinator.com/item?id=47533773)看重工具与验证的组合，[回应者](https://news.ycombinator.com/item?id=47534032)追问谁来判断用户偏好。[LessWrong 的实践讨论](https://www.lesswrong.com/posts/myAhB5qyAHyXRv6KJ/automated-alignment-runs-are-hard-to-study)提醒多次独立运行仍可能重复同一错误策略。

### 放回本仓库看

[长表单脚本对照](../../../dsh-chrome/evals/FORM-E2E.md)已经把原版、候选沿用原调用方式、候选采用新方式分开测量。原报告也说明没有测真实模型是否采用新方式。借这个例子可以把三类问题问得更具体。

| 想证明的事 | 可以怎么比较 | 还不能推出什么 |
|---|---|---|
| 新调用方式有用 | 同一表单核对字段结果、只保存一次、未提交和调用量 | 下次模型会自主选对工具 |
| 学到的经验能复用 | 用未见页面、不同字段顺序和只读反例，比较原版、等预算重试和候选，按页面配对 | 提出改法的流程已经进步 |
| 改进流程持续有效 | 冻结验收标准，让旧流程与新流程在多个未见问题上各提方案，比较独立复测接受数、回归、总消耗和人工时间 | 自动合并、安装或放宽权限已获授权 |

这是阅读材料引出的待验证问题。未选定试点，未在 DSH 上运行实验。

## 来源与计数

- [16 篇论文的逐篇笔记](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/11-evidence-papers.md)按 8 组对照整理。另补 Piao、Guan、Xue 与 Srikanth 等 4 篇 2026 年 arXiv 预印本，共 20 篇。论文原文报告的数字沿用各自样本和版本。两项独立重评修改了实验条件。
- [14 个讨论串的原帖、回复与跟进](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/12-community-debates.md)另加本页的 autoresearch #285、FrontierHarness、LINUX DO 的 Hermes 实践帖、Hermes #88429、skills #1352 和 #2353，共 20 个主帖。GitHub 10、HN 6、LINUX DO 2、V2EX 1、LessWrong 1。评论、修复 PR 不另计。上轮已有 5 个 HN 主帖，本轮重点看回复与分歧。
- [新增 14 个工程的源码笔记](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/13-open-source-practice.md)和[本轮 GitHub 快照](12-github-snapshot.md)记录版本、许可和局限。只读查证，未安装或运行第三方代码。星数用于筛选关注度，社区案例用于发现假设，论文对照用于判断特定实验条件下的效果。
- 这是按问题筛选的资料集，未做系统综述或统计合并。详细底稿保存在独立研究分支的固定提交。未核验各方案与本机 DSH 的运行兼容性。
