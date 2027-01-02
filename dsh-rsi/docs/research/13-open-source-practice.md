# 13 · 从技能修改到版本回退，14 个高星仓库里有哪些可核查的做法

> 2027-01-02 只读调研。补充[上一轮 16 个工程](07-rsi-open-source-projects.md)，两张主表按仓库去重。本轮 13 个项目或所读子目录有许可标识，另列 1 个未确认许可的公开实验。未安装、运行或复现。以下建议供 `dsh-rsi` 调研参考，尚未决定采用任何项目。

**如果只看三处，先看 [skill-creator 如何选出最佳描述](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L194-L222)、[Harbor 如何决定评分环境](https://github.com/harbor-framework/harbor/blob/47efc985451cfd9f2a8708ad6162c3f999cecc41/src/harbor/models/task/config.py#L587-L605)和[MLflow 如何加载线上版本](https://github.com/mlflow/mlflow/blob/f770fdd336a484f22db2bbbfbde56be0a557869d/mlflow/genai/prompts/__init__.py#L179-L211)。** 它们分别说明了三个容易误判的问题。参与选版的留出集无法独立验收，单独写一个测试脚本未必隔离了执行环境，改完版本指针也还需要核验实际加载的版本。

## 样本和读法

GitHub GraphQL 快照取于 2027-01-02 02:15:35 UTC。只收录当时未归档、至少 1,000 星，且能回答本轮问题的仓库。星数和分叉数按整个仓库统计，最近推送取 `pushedAt` 的 UTC 日期。提交列固定当时默认分支，正文的代码、说明及许可链接指向相同提交。官网文档为访问时版本，后续可能更新。

| 阅读问题 | 仓库 | Stars | Forks | 许可标识 | 最近推送 | 提交 |
|---|---|---:|---:|---|---|---|
| 技能何时触发 | [anthropics/skills](https://github.com/anthropics/skills) | 214,309 | 25,007 | [Apache-2.0（仅所读技能）](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/LICENSE.txt) | 2026-12-22 | [719bc4d7](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070) |
| 技能何时归档 | [tigerless-labs/autoharness](https://github.com/tigerless-labs/autoharness) | 8,088 | 588 | MIT | 2026-12-28 | [8165c7b0](https://github.com/tigerless-labs/autoharness/tree/8165c7b02d42073972e5ccb8c11a20ca69bcb802) |
| 后台修订与并发写入 | [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) | 278,819 | 64,152 | [MIT（源码，附凭据说明）](https://github.com/NousResearch/hermes-agent/blob/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592/LICENSE) | 2027-01-02 | [c50cac7b](https://github.com/NousResearch/hermes-agent/tree/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592) |
| 测量波动与回退 | [uditgoenka/autoresearch](https://github.com/uditgoenka/autoresearch) | 7,031 | 504 | MIT | 2026-12-30 | [a85e349d](https://github.com/uditgoenka/autoresearch/tree/a85e349d9dc7145fe52d05ea9a4b6cd9480d9fee) |
| 改进预算与运行成本 | [microsoft/agent-lightning](https://github.com/microsoft/agent-lightning) | 19,395 | 1,778 | MIT | 2026-12-18 | [3c7741de](https://github.com/microsoft/agent-lightning/tree/3c7741de4d2e5cc67878c28ac2b1f9729bd2b739) |
| 人工复核与分发版本 | [EvoMap/evolver](https://github.com/EvoMap/evolver) | 8,729 | 850 | GPL-3.0 | 2027-01-01 | [db8a4770](https://github.com/EvoMap/evolver/tree/db8a47701a831edc97b70e1541dd6d2b79609dae) |
| 选择待修订模块 | [langchain-ai/langmem](https://github.com/langchain-ai/langmem) | 1,839 | 226 | MIT | 2026-12-14 | [fe6d15e7](https://github.com/langchain-ai/langmem/tree/fe6d15e70d8bb0747683be4ac251f7841d8fafad) |
| 用诊断文本改写 | [zou-group/textgrad](https://github.com/zou-group/textgrad) | 3,824 | 301 | MIT | 2025-07-25 | [75e912e2](https://github.com/zou-group/textgrad/tree/75e912e210864b61999781778cdf756d4468120f) |
| 按批抽题与提前停止 | [microsoft/PromptWizard](https://github.com/microsoft/PromptWizard) | 4,041 | 361 | MIT | 2025-10-13 | [a1d43f87](https://github.com/microsoft/PromptWizard/tree/a1d43f876ef4468b0549a3ceff8bd691b80cd667) |
| 评分环境隔离 | [harbor-framework/harbor](https://github.com/harbor-framework/harbor) | 8,580 | 2,576 | Apache-2.0 | 2027-01-01 | [47efc985](https://github.com/harbor-framework/harbor/tree/47efc985451cfd9f2a8708ad6162c3f999cecc41) |
| 多次运行的可靠性 | [UKGovernmentBEIS/inspect_ai](https://github.com/UKGovernmentBEIS/inspect_ai) | 3,740 | 1,240 | MIT | 2027-01-01 | [4fa9c916](https://github.com/UKGovernmentBEIS/inspect_ai/tree/4fa9c916f1a9657aa6903559430e4c25cf8f6107) |
| 成本与延迟断言 | [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | 29,155 | 3,261 | MIT | 2027-01-02 | [0be38483](https://github.com/promptfoo/promptfoo/tree/0be38483fe8f4a112eb398fca35c0d09b2c0bb72) |
| 版本切换与缓存 | [mlflow/mlflow](https://github.com/mlflow/mlflow) | 30,935 | 6,882 | Apache-2.0 | 2027-01-02 | [f770fdd3](https://github.com/mlflow/mlflow/tree/f770fdd336a484f22db2bbbfbde56be0a557869d) |
| 补充对照，固定训练预算 | [karpathy/autoresearch](https://github.com/karpathy/autoresearch) | 103,817 | 14,112 | 未确认 | 2026-03-26 | [228791fb](https://github.com/karpathy/autoresearch/tree/228791fb499afffb54b46200aca536f79142f117) |

许可列以 GitHub `licenseInfo.spdxId` 为起点。Anthropic 仓库整体与 Karpathy 仓库的该字段均为空，前者仅核读 `skill-creator` 许可。Hermes 的字段为 `NOASSERTION`，其 LICENSE 将软件源代码与第三方凭据分开说明。未逐一审计依赖和分发条款。星数只反映关注度，文中的技能说明、README 和源码分别表明作者要求、作者描述和所读代码路径，均不能证明实际收益。

## 一、如何知道一次技能修订有用

**1. Anthropic skill-creator · 把选版和最终验收分开**

[分层切分代码](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L24-L44)分别抽取应该触发和不该触发的请求。[优化与选版逻辑](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L194-L222)对改写模型隐藏历史里的 `test_` 字段，只传训练反馈，但有留出集时用历轮 `test_passed` 的最大值选出描述。这样做可以选版，这组数据在统计上承担了验证集的作用。若要报告泛化效果，建议在选定描述后另用未参与选择的任务盲测，分别记录误触发、漏触发和最终任务成功。

**2. autoharness · 区分被看到、被调用和解决了问题**

[作者说明](https://github.com/tigerless-labs/autoharness/blob/8165c7b02d42073972e5ccb8c11a20ca69bcb802/README.md#L184-L190)把技能创建与变更证据另存。[归档代码](https://github.com/tigerless-labs/autoharness/blob/8165c7b02d42073972e5ccb8c11a20ca69bcb802/src/autoharness/lib/lifecycle.py#L23-L45)给新技能观察期，成熟后区分零调用但看过、从未看过和已经调用，在容量不足时按使用率淘汰。若已知技能展示异常，还能暂停零调用归档。可检验的做法是同时记录展示机会、调用与任务成败，避免把入口出错当成技能无用，或把高调用率当成质量提升。

**3. Hermes Agent · 审批前核对文件有没有变化**

后台修订会[核对读过的文件](https://github.com/NousResearch/hermes-agent/blob/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592/tools/skill_manager_guards.py#L232-L252)，并[记录待批准写入将替换的版本](https://github.com/NousResearch/hermes-agent/blob/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592/tools/skill_manager_guards.py#L291-L318)。目标后来发生变化时，仍能逐字匹配旧文本的局部替换有例外。[固定技能的检查](https://github.com/NousResearch/hermes-agent/blob/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592/tools/skill_manager_guards.py#L164-L181)只限制删除，仍允许编辑。可借鉴版本核对，另需明确哪些材料完全禁止编辑。对已评测的候选，即使局部补丁仍能应用，也要查清周边变化是否让旧评测失效。

## 二、如何约束一次改进实验

**4. uditgoenka/autoresearch · 分开衡量收益和回归**

[README 的指标循环](https://github.com/uditgoenka/autoresearch/blob/a85e349d9dc7145fe52d05ea9a4b6cd9480d9fee/README.md#L669-L683)把用来测量改进的 Verify 与检测回归的可选 Guard 分开，先跑三次基线，用最大差值估计波动。[技能说明](https://github.com/uditgoenka/autoresearch/blob/a85e349d9dc7145fe52d05ea9a4b6cd9480d9fee/.claude/skills/autoresearch/SKILL.md#L131-L135)还把待独立验证和无法计量的轮次单列。三次极差只能粗筛，遇到随机性高的任务仍需同题重复比较。权限或数据损失一类风险也不宜做成可选项。

**5. Microsoft Agent Lightning · 区分找出改法花的钱和每次使用花的钱**

当前仓库的 [agent-opt 技能](https://github.com/microsoft/agent-lightning/blob/3c7741de4d2e5cc67878c28ac2b1f9729bd2b739/skills/agent-opt/SKILL.md#L15-L27)区分搜索预算和部署后每次执行任务的成本，并[要求控制模型、并发、用例、评分器及执行路径](https://github.com/microsoft/agent-lightning/blob/3c7741de4d2e5cc67878c28ac2b1f9729bd2b739/skills/agent-opt/SKILL.md#L68-L90)。这些文字可作实验核对表，无法证明执行者受到强制约束。建议把失败候选的花费也计入开发成本。若一次搜索花 10 元、同等质量下每次省 0.01 元，忽略其他开销也要 1,000 次才回本。此处仅为算例，未实测开销。

**6. EvoMap Evolver · 核实评审对象与实际分发物**

[上游版本说明](https://github.com/EvoMap/evolver/blob/db8a47701a831edc97b70e1541dd6d2b79609dae/README.md#L23-L30)称主分支维护冻结，[清单](https://github.com/EvoMap/evolver/blob/db8a47701a831edc97b70e1541dd6d2b79609dae/package.json#L1-L5)为 1.94.0，作者称 npm 默认已是 2.x。本文只读主分支。作者描述了[人工检查模式](https://github.com/EvoMap/evolver/blob/db8a47701a831edc97b70e1541dd6d2b79609dae/README.md#L114-L119)和[验证命令检查](https://github.com/EvoMap/evolver/blob/db8a47701a831edc97b70e1541dd6d2b79609dae/README.md#L505-L516)。该提交的 [验证实现](https://github.com/EvoMap/evolver/blob/db8a47701a831edc97b70e1541dd6d2b79609dae/src/gep/solidify.js)为单行混淆代码，未核实其行为。这里最有价值的是反例，仓库、所审提交和实际安装包需要分别确认，不能仅凭包名沿用审查结论。

## 三、怎样从失败记录提出可比较的候选

**7. LangMem · 先定位可能出错的模块**

[多提示词优化器](https://github.com/langchain-ai/langmem/blob/fe6d15e70d8bb0747683be4ac251f7841d8fafad/src/langmem/prompts/optimization.py#L311-L369)让模型根据轨迹选择要改的提示词名称，再更新选中项。仅有一个提示词且未指定更新条件时，代码直接走更新路径。模型的选择只构成归因假设。可用一次仅替换一个模块的对照实验，判断收益来自路由、工具说明还是结果解释。

**8. TextGrad · 将诊断意见保留到具体改动**

[文本优化步骤](https://github.com/zou-group/textgrad/blob/75e912e210864b61999781778cdf756d4468120f/textgrad/optimizer/optimizer.py#L146-L188)将反馈与上下文组装成改写请求，解析模型输出后直接更新变量。这个步骤能产出文本，不能单独证明新文本更好。可保留原文、脱敏失败片段、诊断与差异，再由另一条路径对照评分。该实现记录模型回复，迁移思路时需避免把原始会话带入长期日志。

**9. PromptWizard · 分清搜索分数与同题对照结果**

[评分循环](https://github.com/microsoft/PromptWizard/blob/a1d43f876ef4468b0549a3ceff8bd691b80cd667/promptwizard/glue/promptopt/techniques/critique_n_refine/core_logic.py#L171-L215)对每条指令独立随机抽批，遇到错误、全对批次达到目标或批数达到上限就停，计算的是全对批次数与已评批次数之比。这种搜索能尽早暴露反例，不同候选碰到的题和批数却可能不同。最终验收宜单独固定样本编号、次数和分母，并列出旧版通过而新版失败的任务。

## 四、如何证实收益可重复、可以撤回

**10. Harbor · 查看真正执行测试的环境**

[官方验证器文档](https://docs.harborframework.com/tasks/verifier)说明新建任务的模板配置独立验证环境，可把事先声明的产物交给另一环境复核。[配置模型](https://github.com/harbor-framework/harbor/blob/47efc985451cfd9f2a8708ad6162c3f999cecc41/src/harbor/models/task/config.py#L573-L605)同时说明手写任务省略模式和验证环境时会共享环境。评估时应检查实际解析出的模式、交付的产物以及评分脚本由谁提供。只把测试延后运行，仍可能受到前一阶段环境变化的影响。

**11. Inspect AI · 分开报告至少成功一次和每次都成功**

[两种统计量的实现](https://github.com/UKGovernmentBEIS/inspect_ai/blob/4fa9c916f1a9657aa6903559430e4c25cf8f6107/src/inspect_ai/scorer/_reducer/reducer.py#L178-L246)和[指标文档](https://inspect.aisi.org.uk/metrics.html)区分 `pass_at` 与 `pass_k`。举例，同一题运行四次，成功三次，失败一次，任取两次共有六对，每对至少成功一次，两次全成功的仅三对。按前者估计是 100%，按后者是 50%。对会写入用户数据的操作，应同时查看单次成功率、重复可靠性和每次失败的副作用。这个算例不代表样本已足够。

**12. Promptfoo · 保留未知成本，核实测量条件**

[成本断言](https://github.com/promptfoo/promptfoo/blob/0be38483fe8f4a112eb398fca35c0d09b2c0bb72/src/assertions/cost.ts#L3-L20)拒绝缺失、非有限或负成本，[延迟断言](https://github.com/promptfoo/promptfoo/blob/0be38483fe8f4a112eb398fca35c0d09b2c0bb72/src/assertions/latency.ts#L3-L16)在没有耗时数据时提示关闭缓存。[编码代理评测说明](https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/)也明确区分每次调用的工作副本和进程沙箱。建议单列成本缺失及缓存命中，比较相同缓存条件下的任务总耗时。独立工作目录只解决文件相互干扰的一部分。

**13. MLflow · 回退后核实实际加载了哪一版**

[提示词注册表接口](https://github.com/mlflow/mlflow/blob/f770fdd336a484f22db2bbbfbde56be0a557869d/mlflow/genai/prompts/__init__.py#L165-L253)支持按确定版本读取，也允许把别名改为指向另一版本。[缓存文档](https://mlflow.org/docs/latest/genai/prompt-registry/)说明按别名读取默认缓存 60 秒，更新别名会触发缓存失效，也提供绕过缓存的读取方式。回退时可分别核对版本指针、运行实例实际读取的版本和一条固定任务的行为。这里讨论文本版本，已写出的外部数据仍需另行检查。

## 补充对照 · 公开可读但许可未确认

**14. Karpathy autoresearch · 只改一个文件也可能影响评分链**

[实验约定](https://github.com/karpathy/autoresearch/blob/228791fb499afffb54b46200aca536f79142f117/program.md#L23-L33)把训练时间限制在五分钟，只许编辑 `train.py`，要求固定 `prepare.py` 的评估函数。[实验记录](https://github.com/karpathy/autoresearch/blob/228791fb499afffb54b46200aca536f79142f117/program.md#L71-L78)区分保留、丢弃与崩溃，[结果处理](https://github.com/karpathy/autoresearch/blob/228791fb499afffb54b46200aca536f79142f117/program.md#L100-L104)据日志决定是否保留提交。可编辑的 [训练程序](https://github.com/karpathy/autoresearch/blob/228791fb499afffb54b46200aca536f79142f117/train.py#L603-L625)本身负责调用评估、打印分数。因此仅锁住函数文件不足以保证结果可信，值得比较由外部验证器读取产物、独立计算结果的方案。这里讨论设计边界，没有观察到实际作弊，也未确认本仓库的代码复用许可。

## 三个能区分解释的实验问题

| 观察 | 另一种可能 | 最小核查方式 |
|---|---|---|
| 技能被调用得更多 | 触发范围过宽 | 固定任务与误触发反例，分别比较触发率和最终成功率，再用未参与选版的任务复核 |
| 同一基准的最佳候选涨分 | 试得更多，或抽到了更容易的样本 | 同预算比较原版、一次简单修订和多轮搜索，在相同题目上重复，记录所有候选花费与退步题 |
| 版本指针已恢复 | 运行实例仍在使用旧缓存，或此前写入已生效 | 同时读回实例版本、检查持久状态并复跑固定任务，分开记录代码回退和数据恢复 |

以上是可以继续验证的问题。未做候选实验、复现第三方分数或验证与 DSH 的兼容性。
