# 10 · 两人各带一个 DSH 开发同一仓库，何时值得加 Team Hub？

> 2027-01-02 · [调研票 10](../../.scratch/dsh-team-research/issues/10-evidence-review.md) · [23 篇论文](07-team-papers.md) · [18 条社区讨论](08-team-community.md) · [24 个高星开源项目与 7 个专项对照](09-team-projects.md)

**建议先用已有 Git 平台作为对照，把独立 Team Hub 的价值放在断线接管上验证。** 如果团队愿意由人指派任务、确认交接、审批 PR，现有平台已经提供了一条值得实测的路径。若要求两台机器能自动争抢一项工作，掉线后换人且旧机器再也不能结单，就需要有一个权威写入点。它能否由已有平台承担，决定了自建服务的必要性。

[首轮研究](05-feasibility-and-architecture.md)主推 B。新材料让 C 的可行范围更清楚，也让 B 需要证明的收益更具体。以下是研究建议，A、B、C 都没有定案。没有在两台 DSH 上复现文中的成绩或故障。

后续[三款 DSH 竞品源码对照](14-architecture-comparison.md)沿同一场景追踪了接手、复测与迟到结果，也区分了 Relay 的普通任务和另行部署的 Runner。

## 最值得先看的九份材料

| 优先阅读 | 为什么看 | 需要带回来的问题 |
|---|---|---|
| 论文 [ParallACT，表 2](https://arxiv.org/html/2611.00314v1) | 区分矛盾与互补需求，比较并行、发消息和顺序交接 | 同一接口的改动，谁先交付，谁基于新版本继续？ |
| 论文 [CAID，表 2](https://arxiv.org/html/2603.21489v2) | 有明确的多 Agent 正收益，也报告时间和成本 | 合格交付多了多少，额外费用和等待是否值得？ |
| 论文 [Worse Together，图 6](https://arxiv.org/html/2610.00583v1) | 模拟多名委托人争用有限 CI 资源，拆开比较协调者和优先级信息 | 发布来不及，谁可以决定延后哪一项？ |
| 讨论 [Symphony #52](https://github.com/openai/symphony/discussions/52) | 两个 GitHub 适配分支分别用 Projects 字段和 Issue 标签 | 团队愿意维护哪一个任务状态源？ |
| 讨论 [Gas City #1052](https://github.com/gastownhall/gascity/issues/1052#issuecomment-4555029532) | 重复实现浪费了一个分支，重复评审却发现了新问题 | 哪些任务只应有一名写入者，哪些需要两份独立意见？ |
| 讨论 [V2EX，群聊、按 PR 分工和接手前查状态](https://v2ex.com/t/1259752) | 中文 DSH 插件实践者讨论不同的交接习惯 | 一条迟到的聊天消息能不能重新触发已经撤销的工作？ |
| 开源 [Symphony](https://github.com/openai/symphony/blob/be10a1b79df723d6d7612b5651c8522704dafb2e/SPEC.md?plain=1#L48-L67) | 已有跟踪器、工作区和单个调度器能完成大部分派工 | 两个调度器并存时，谁裁决抢单？ |
| 开源 [Paperclip](https://github.com/paperclipai/paperclip/blob/cfaee9d67641f0e3f8362a5ef836d0dd642f8165/server/src/services/issues.ts#L7451-L7545) | 用工作项和运行编号检查旧执行是否仍然有效 | 旧执行恢复后，哪一层能够拒绝其提交？ |
| 开源 [Clara](https://github.com/sherwinvishesh/clara/blob/06f8293bada8c3a19249d870629a4e8b6d444e5e/library/ops/workflow.ts#L348-L396) | 配有检查的任务送审时要核对代码提交和最新验证记录 | 代码又改了，先前的绿色检查还能算数吗？ |

## 三条证据会改变设计

### 先判断需求能否同时成立，再决定是否并行

[ParallACT](https://arxiv.org/html/2611.00314v1) 的六种开放权重配置有以下平均联合通过率。两项需求的检查必须同时通过。

| 两份需求 | 并行，互不知情 | 并行，可以发消息 | 甲先做，乙接着改 |
|---|---:|---:|---:|
| 有矛盾，85 对 | 19% | 24% | 60% |
| 互补，70 对 | 53% | 66% | 71% |

矛盾组把先后次序倒过来，平均值又变成 46%。[CooperBench 图 4](https://arxiv.org/html/2601.13295v2) 中，开通通信减少了文本冲突，但联合成功率的差异未达到统计显著。[Foremerge 讨论](https://news.ycombinator.com/item?id=49789356)给出一个直观例子，甲替换一个类，乙却准备扩展它，改动分散在不同文件。

**值得试的做法**是开工时写清双方要改变的行为、共同接口和验收样例。独立改动并行，互相依赖时交付一个可检出的提交，目标相斥时让需求负责人裁决。统计 Git 是否能合并，也统计合并后两套检查是否都通过。

### 把交接证据和审批放到具体的提交上

[CAID](https://arxiv.org/html/2603.21489v2) 在 Commit0-Lite 上报告，同一 Sonnet 4.5 从单 Agent 换成管理者加四个工程 Agent，得分从 53.1 到 59.1，平均耗时从约 693 秒增至 1,583 秒。资源预算也有差异。真人参与的另一面见 [Copilot PR 研究](https://arxiv.org/html/2610.32313v1)，7,581 条公开轨迹中有 3,205 条出现开发者反馈后再次执行。其余记录也可能有人评审。

**建议的最小交接内容**包括任务与验收条件、当前负责人、基线和交付提交、PR 链接、检查对应版本与结果、未决问题。收件、要求修改、允许本机执行、人工验收、Git 合并应当各有记录。[Clara](https://github.com/sherwinvishesh/clara) 展示了如何核对交付版本，[GitHub 合并队列](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)则会连同最新目标分支和前序变更做组合检查。

### 认领、断线接管和外部写入要分别核对

[GitHub 指派接口](https://docs.github.com/en/rest/issues/assignees#add-assignees-to-an-issue)允许添加多位负责人，并保留已有指派。单靠这个动作不能证明只有一个执行者。[Relay 的认领流程](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L338-L357)展示了读取、检查、写负责人与更新元数据的顺序，仍需验证并发情形。

C 还有一种可研究的做法。[GitHub 的提交接口](https://docs.github.com/en/graphql/reference/commits#createcommitonbranchinput)要求调用方给出预期的分支头提交。若团队接受在专用分支记录认领，可以验证两台机器读到同一个旧版本时是否只允许一次更新。它会引入新的分支权限、提交噪声和冲突处理成本，也无法直接提供跨系统租约。**本轮没有创建分支做这个实验。**

B 同样有边界。[Chubby §2.4](https://www.usenix.org/legacy/event/osdi06/tech/full_papers/burrows/burrows_html/) 和[接收端检查示例](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html)说明，实际接收写入的一方需要检查持有人的代次。Hub 可以拒绝旧机结单，无法单凭这一动作撤回已有 Git 权限。另需处理 [Webhook 投递失败后不会自动重发](https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries)和[创建成功却丢了回执](https://community.temporal.io/t/execution-guarantees-of-activities/3405/11)这两种不同故障。

## 放回 DSH 的三个选择

本机 Desktop 安装包 `@deepseek-ai/dsh/package.json` 为 `0.4.0-rc.2`。同一安装包的 `dsh-agent-team/README.zh.md` 第 38、195 行仍明确单进程范围，`src/task-board.ts` 第 42–80 行显示以根 Agent 访问和写入任务板。此次仅核安装资料和源码，未通过 `cordis_inspect` 复核挂载状态。[第一轮运行记录](01-dsh-native-collaboration-baseline.md)属于 `0.3.0-rc.5`。

| 方案 | 最贴近的 DSH 参照 | 适合的需求 | 会改变判断的证据 |
|---|---|---|---|
| A · 共用一个 Host | [dsh-team-hub](https://github.com/zhoujianbin/dsh-team-hub) 在前面加了账号和工作区网关，底层仍是同一宿主账户 | 同机演示或明确允许共享执行环境的团队 | 必须独立保管密钥、撤权或按人审计时，需证明这些要求在实际执行处也成立。 |
| B · 每人本机，独立 Hub | [GatherThread](https://github.com/TH060419/gatherthread) 演示了本机连接和成员授权，所查插件版本范围不覆盖本机版本 | 自动接管、跨设备收件箱、集中成员治理 | 若它能在故障下减少重复执行和人工恢复，且服务维护成本可接受，优先级上升。 |
| C · 每人本机，复用 Git 平台 | [Relay](https://github.com/dsh-relay/relay) 以 Issue 和 PR 交接，保留本机记忆与人工承诺 | 两人一库、异步协作、允许人裁决 | 若旧写入、重复认领或人工跟进成为持续问题，再比较专用服务。 |

这三个项目按相关性入选，均不计入高星清单。版本、许可和源码见[项目表 X1–X4](09-team-projects.md#五直接对应-dsh-部署选择的项目)。[PiSAs](https://arxiv.org/html/2607.05318v2) 提醒同时看任务需要和收件人权限。建议三组都只共享必要证据，模型密钥、原始会话和未经授权的文件留在执行端。

## 怎样避免比较失真

1. **先固定部署方式，比较分工。** 相同基线、模型和总预算，分别试独立改动、共用接口和矛盾需求。对照一人掌握全部需求、顺序交接、两人并行。互换先后顺序，超时保留在分母中。
2. **再固定分工，比较部署。** B 和 C 都给相同的需求说明、交接字段、角色与预算。依次观察同时认领、发布优先级变更、离线改派、旧机恢复、PR 创建成功但响应丢失。A 作为共用环境对照，另查是否真的能区分两个人的权限。
3. **把收益和代价放在一起看。** 比较联合验收通过数 / 全部任务对、每次成功交付的总花费和工具调用数、等待与复核分钟、故障恢复耗时、额外运维时间。越权、重复外部写入、过期结单和数据外发逐例列出。人工明确要求的第二次独立评审单列。

以上是给[票 05](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)和[票 08](../../.scratch/dsh-team-research/issues/08-poc-spike-plan.md)的对照建议，尚无本机基准数据。
