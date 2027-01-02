# 12 · 从哪里读自改进系统的代码

[回到本轮导读](11-rsi-evidence-guide.md) · 2027-01-02 · GitHub 公开仓库快照

**看实现可以先挑四处。** 观察技能写入看 Hermes，研究候选搜索看 GEPA，对照触发评测看 skill-creator，检查独立验证看 Harbor。每个仓库链接都指向采集时默认分支的具体提交。表格按要解决的问题编排，星数只用于筛选关注度。

本轮新增 14 个仓库，另复核[上轮 16 个](07-rsi-open-source-projects.md)。30 个仓库在采集时均未归档且达到 1,000 星。其中 27 个仓库或所列子目录有 MIT、Apache-2.0 或 GPL-3.0 标识。另有 1 个带非商用限制、2 个根目录未见许可文件，单列供阅读。项目是否好用、具体文件是否可复用，仍要结合版本、依赖和使用场景核查。

## 新增 · 生成改进候选与优化方法

| 仓库及固定版本 | Stars | Forks | 最近推送 UTC | 许可线索 | 值得查什么 |
|---|---:|---:|---|---|---|
| [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent/tree/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592) | 278,819 | 64,152 | 2027-01-02 | [MIT，另附服务凭据说明](https://github.com/NousResearch/hermes-agent/blob/c50cac7b30b1ebfe0d4daa2f9081140c0cf82592/LICENSE) | 检查后台如何从已完成的会话提炼技能 |
| [tigerless-labs/autoharness](https://github.com/tigerless-labs/autoharness/tree/8165c7b02d42073972e5ccb8c11a20ca69bcb802) | 8,088 | 588 | 2026-12-28 | MIT | 考察日常工作中的哪些做法会被保留为技能 |
| [anthropics/skills](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070) | 214,309 | 25,007 | 2026-12-22 | [仅 skill-creator 目录按 Apache-2.0](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/LICENSE.txt) | 单独评估技能描述能否正确触发 |
| [uditgoenka/autoresearch](https://github.com/uditgoenka/autoresearch/tree/a85e349d9dc7145fe52d05ea9a4b6cd9480d9fee) | 7,031 | 504 | 2026-12-30 | MIT | 把实验目标、验证命令和保留条件写在一起 |
| [EvoMap/evolver](https://github.com/EvoMap/evolver/tree/db8a47701a831edc97b70e1541dd6d2b79609dae) | 8,729 | 850 | 2027-01-01 | GPL-3.0 | 考察如何记录演化事件和可复用方案，注意可审查性 |
| [microsoft/agent-lightning](https://github.com/microsoft/agent-lightning/tree/3c7741de4d2e5cc67878c28ac2b1f9729bd2b739) | 19,395 | 1,778 | 2026-12-18 | MIT | 把优化开销和每次使用开销分开 |
| [zou-group/textgrad](https://github.com/zou-group/textgrad/tree/75e912e210864b61999781778cdf756d4468120f) | 3,824 | 301 | 2025-07-25 | MIT | 让文字反馈指出具体修改位置与方向 |
| [microsoft/PromptWizard](https://github.com/microsoft/PromptWizard/tree/a1d43f876ef4468b0549a3ceff8bd691b80cd667) | 4,041 | 361 | 2025-10-13 | MIT | 用错误案例改写任务说明和示例 |
| [langchain-ai/langmem](https://github.com/langchain-ai/langmem/tree/fe6d15e70d8bb0747683be4ac251f7841d8fafad) | 1,839 | 226 | 2026-12-14 | MIT | 把记忆管理和提示更新分开看 |

## 新增 · 隔离验证与实验记录

| 仓库及固定版本 | Stars | Forks | 最近推送 UTC | 许可线索 | 值得查什么 |
|---|---:|---:|---|---|---|
| [harbor-framework/harbor](https://github.com/harbor-framework/harbor/tree/47efc985451cfd9f2a8708ad6162c3f999cecc41) | 8,580 | 2,576 | 2027-01-01 | Apache-2.0 | 核对验证器和执行者是否共用环境 |
| [UKGovernmentBEIS/inspect_ai](https://github.com/UKGovernmentBEIS/inspect_ai/tree/4fa9c916f1a9657aa6903559430e4c25cf8f6107) | 3,740 | 1,240 | 2027-01-01 | MIT | 复用任务、求解器、评分器和评测日志的分工 |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo/tree/0be38483fe8f4a112eb398fca35c0d09b2c0bb72) | 29,155 | 3,261 | 2027-01-02 | MIT | 以用例和断言对照多种提示、模型或配置 |
| [mlflow/mlflow](https://github.com/mlflow/mlflow/tree/f770fdd336a484f22db2bbbfbde56be0a557869d) | 30,935 | 6,882 | 2027-01-02 | Apache-2.0 | 按版本回查实验参数、产物和模型别名 |

## 复查 · 上轮已有的项目

[旧笔记](07-rsi-open-source-projects.md)记录了当时的 README 和机制。本轮对这批仓库更新元数据和版本链接，未逐一审核新旧代码差异。

| 仓库及固定版本 | Stars | Forks | 最近推送 UTC | 许可线索 | 值得查什么 |
|---|---:|---:|---|---|---|
| [PrimeIntellect-ai/prime-agent](https://github.com/PrimeIntellect-ai/prime-agent/tree/2a0963719335e563f268e64f5cc366ef7c29d9af) | 23,388 | 2,560 | 2027-01-01 | [MIT](https://github.com/PrimeIntellect-ai/prime-agent/blob/2a0963719335e563f268e64f5cc366ef7c29d9af/LICENSE) | 区分固定提示与可更新的补充内容，保留快照 |
| [Human-Agent-Society/reef](https://github.com/Human-Agent-Society/reef/tree/de94649ecc558a098dd74d42e4fa9b3b02011596) | 7,628 | 775 | 2027-01-01 | Apache-2.0 | 记录调用和反馈，关联配方、版本与流量 |
| [Prism-Shadow/penguin-harness](https://github.com/Prism-Shadow/penguin-harness/tree/0a630bf21628622aa658d9cf41bc32baccb1fef8) | 4,243 | 438 | 2027-01-02 | Apache-2.0 | 对照并行评测和按分数保留版本的条件 |
| [lsdefine/GenericAgent](https://github.com/lsdefine/GenericAgent/tree/a4c63305afe825d5645e6116bb4420870e6b04d3) | 14,635 | 1,698 | 2027-01-01 | MIT | 把任务中的操作路径整理成可复用的技能 |
| [ANative-Lab/EvoAgentX](https://github.com/ANative-Lab/EvoAgentX/tree/e3df900662443e94dd92141be5633b040a69a70a) | 3,483 | 341 | 2026-10-31 | [MIT，另附第三方声明](https://github.com/ANative-Lab/EvoAgentX/blob/e3df900662443e94dd92141be5633b040a69a70a/LICENSE) | 把工作流本身当作可优化对象 |
| [kayba-ai/agentic-context-engine](https://github.com/kayba-ai/agentic-context-engine/tree/3a319831785ede6ba4a3a4002756233095c59e17) | 2,627 | 312 | 2026-09-24 | Apache-2.0 | 把执行记录转成技能摘要，再合并和去重 |
| [jennyzzt/dgm](https://github.com/jennyzzt/dgm/tree/a565fd2d1dca504ef5104a7cc0f3bdc4ab9b4fd2) | 2,661 | 482 | 2025-08-13 | Apache-2.0 | 保留修改代码的候选谱系和失败分支 |
| [gepa-ai/gepa](https://github.com/gepa-ai/gepa/tree/787d151907eaed16c68385b7e00fefbb2b8cf937) | 8,080 | 696 | 2027-01-01 | MIT | 从调用轨迹和文字诊断提候选，保留不同优势的版本 |
| [stanfordnlp/dspy](https://github.com/stanfordnlp/dspy/tree/5ba8e0d0872d00ed72242fee035034392b69fbeb) | 40,127 | 3,718 | 2026-12-31 | MIT | 把程序、度量函数和提示优化器分开 |
| [algorithmicsuperintelligence/openevolve](https://github.com/algorithmicsuperintelligence/openevolve/tree/f7a7e5b94fa24c5b3404ccccf5fe83303a569e08) | 8,180 | 1,302 | 2027-01-01 | Apache-2.0 | 标明允许改写的代码块，保存多样化候选 |
| [SakanaAI/ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve/tree/c0eeef7d873c42d8bbbe558b01b0aa52fadeefa7) | 1,655 | 324 | 2026-12-28 | Apache-2.0 | 保存搜索历史，比较候选的新颖性与得分 |
| [mem0ai/mem0](https://github.com/mem0ai/mem0/tree/2b62faba6575f8a100f380e42c2011c6121cbdef) | 71,281 | 8,556 | 2027-01-01 | Apache-2.0 | 检查长期记忆接口和时间检索 |
| [SWE-agent/SWE-agent](https://github.com/SWE-agent/SWE-agent/tree/440b817f9a694305a0420b90f3171438ccea6a04) | 21,065 | 2,306 | 2027-01-02 | MIT | 对照工具设计和软件工程评测流程 |
| [sentrux/sentrux](https://github.com/sentrux/sentrux/tree/6f8ff3c14b0423e4b58f42d1813d4d5f7fdc1d11) | 3,363 | 301 | 2026-03-19 | MIT | 在改动前后测量结构质量 |

## 有许可限制或需要补查的公开源码

| 仓库及固定版本 | Stars | Forks | 最近推送 UTC | 许可线索 | 值得查什么 |
|---|---:|---:|---|---|---|
| [karpathy/autoresearch](https://github.com/karpathy/autoresearch/tree/228791fb499afffb54b46200aca536f79142f117) | 103,817 | 14,112 | 2026-03-26 | 根目录未见许可文件 | 对照固定时限、单文件改动和按验证结果取舍的最小循环 |
| [facebookresearch/HyperAgents](https://github.com/facebookresearch/HyperAgents/tree/59a68f672dfb92c74aeb7e61535d776fb36e172d) | 3,029 | 383 | 2026-07-31 | [CC BY-NC-SA 4.0](https://github.com/facebookresearch/HyperAgents/blob/59a68f672dfb92c74aeb7e61535d776fb36e172d/LICENSE.md) | 研究任务代理与改进流程一起被修改时的行为 |
| [zhengkid/Dream-RSI](https://github.com/zhengkid/Dream-RSI/tree/e396ba3017f90431ca0303981e8b7fc098fcff7e) | 1,712 | 146 | 2026-12-21 | 根目录未见许可文件 | 用历史轨迹模拟策略选择，检查与真实执行的差距 |

其中 karpathy/autoresearch 为本轮新增，另外两个来自上轮。两个 autoresearch 仓库各有独立的提交历史和许可线索。不能将一个仓库的许可套用到另一个仓库。

## 如何核对

- 通过 [GitHub GraphQL Repository](https://docs.github.com/en/graphql/reference/objects#repository) 只读查询 `nameWithOwner`、`stargazerCount`、`forkCount`、`pushedAt`、`isArchived`、`licenseInfo.spdxId` 和 `defaultBranchRef.target.oid`。新增批次采于 2027-01-02 02:15:35 UTC，复核批次采于 02:18:09 UTC。推送时间可来自其他分支，和默认分支提交时间可能不同。
- 对 7 个返回空许可或 `NOASSERTION` 的仓库，查固定提交的根目录，并查看其中 5 份可定位的许可文本，链接列在表内。其余标识来自 API。Anthropic 只核对 skill-creator 子目录，Hermes 的服务凭据另有说明。没有逐文件做许可审计。
- GitHub 不会把星数和派生数保存在提交中，固定链接只能还原代码。未下载运行第三方工程，未复现其性能数字。
