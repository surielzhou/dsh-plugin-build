# 08 · 两人各带一个编码 Agent 时，协作会卡在哪里

> [调研票 10](../../.scratch/dsh-team-research/issues/10-evidence-review.md) · 2027-01-02 核读 18 条中英文讨论 · [调研目录](README.md)

**先读三处。** [Symphony 的两个 GitHub 方案](https://github.com/openai/symphony/discussions/52) 给出了不自建服务的起点。[Gas City 的重复认领记录](https://github.com/gastownhall/gascity/issues/1052#issuecomment-4555029532) 说明，同一份工作交给两名实现者可能白费，交给两名评审却可能多发现一个问题。[Foremerge 的讨论](https://news.ycombinator.com/item?id=49789356) 则把问题推进一步。即使任务各有负责人、两边修改的文件毫无重叠，双方也可能对同一个接口做出相反的决定。

三条线索值得分开验证。团队用什么工具看进度？谁有权开始下一次写入？合并后的行为由谁验证？[票 05](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md) 中的 A 为共享一个 Host，B 为各机 DSH 加 Team Hub，C 为各机 DSH 加现有 Git 平台。下表最后一列是针对这三种候选方案提出的实验，均未执行。

## 1. 团队究竟要共享哪些信息

| 发帖日与原帖 | 讨论中的分歧或证据 | 给 dsh-team 的验证问题 |
|---|---|---|
| 01 · 2026-03-14 · [Symphony #52，GitHub tracker integration](https://github.com/openai/symphony/discussions/52) | 发帖人用 Issue 表示工作项、Projects v2 字段表示状态、PR 表示交付。[另一位作者](https://github.com/openai/symphony/discussions/52#discussioncomment-16865852) 只用范围标签和一个状态标签。两人介绍的都是各自的 fork，不能据此推断上游已支持。 | 先让 C 走完一次认领、退回和再次交付。删掉状态标签，或同时留下两个，下一台机器能否发现歧义并停下？ |
| 02 · 2026-11-25 · [V2EX，用本地 IM 替代硬编排](https://v2ex.com/t/1259752) | 作者希望实现、审查和测试直接交流，减少主会话转述。第 2 楼的 DSH 插件作者建议先按 PR 拆大任务，第 4 楼主张接手前先读统一状态。原帖讨论的是个人多 Agent 工作。 | 把同一条“开始测试”消息发送两次，再让负责人撤回交付。接收方是看最新任务状态，还是被旧消息重新唤起？ |
| 03 · 2026-11-14 · [HN，Claude Code Projects 与并行执行](https://news.ycombinator.com/item?id=50492141) · 101 分 / 99 评 | 开发者解释，协调者汇总多条线程的问题，减少人的切换。有用户需要本机资源，[开发者回应](https://news.ycombinator.com/item?id=50493164) 可在授权后使用本机，另有用户认为反复确认打断工作。 | B 可集中展示问题，每个人仍在本机决定是否执行。两人各收到一个请求时，能否只看自己的待办，且一眼认出目标机器？ |
| 04 · 2026-10-19 · [Cursor 论坛，Project coordinator with local agents](https://forum.cursor.com/t/project-coordinator-with-local-agents/175337) | 提问者追问桌面端与命令行同时接入的后果。[第 10 楼](https://forum.cursor.com/t/project-coordinator-with-local-agents/175337/10) 说明同一检出目录可出现两个执行器，一个执行器也可能接到多个 Agent。回复建议按任务隔离目录。 | 在一台机器上让两个执行入口指向同一目录。A、B、C 都要按实际工作目录识别冲突，不能拿执行器数量推算隔离程度。 |

## 2. 为什么抢到任务后仍会重复劳动

| 发帖日与原帖 | 讨论中的分歧或证据 | 给 dsh-team 的验证问题 |
|---|---|---|
| 05 · 2026-04-21 · [Gas City #1052，两个会话执行同一任务](https://github.com/gastownhall/gascity/issues/1052) · 已关闭 | 团队记录了两个执行者先读到同一任务、后认领的情形。[5 月 27 日跟进](https://github.com/gastownhall/gascity/issues/1052#issuecomment-4555029532) 中，一次重复实现留下废弃分支，另一次重复评审发现了额外错误。[已合入的 #2985](https://github.com/gastownhall/gascity/pull/2985) 明示只改提示词，不能据此认定所有调度路径都能避免重复。 | 两机同时抢同一实现任务，败方在写入前停止。另设明确要求双人复核的任务，检查两份独立意见都被保留。分开统计意外重复和计划内复核。 |
| 06 · 2026-02-05 · [HN，Agent Teams 构建 C 编译器](https://news.ycombinator.com/item?id=46903616) · 735 分 / 738 评 | [评论者](https://news.ycombinator.com/item?id=46909393) 区分了抢同一个任务和不同任务撞上同一故障。[实验作者](https://www.anthropic.com/engineering/building-c-compiler) 描述了用 Git 文件认领任务，以及多人卡在同一内核错误后改用 GCC 分批对照的过程。 | 给两个任务设置同一个依赖故障。检查 C 和 B 各多久能发现共同原因，期间跑了多少次相同诊断，谁负责修复、谁等待。 |
| 07 · 2021-09-05 · [Temporal，如何避免同一任务派两次](https://community.temporal.io/t/how-does-temporal-make-sure-it-doesnt-schedule-the-same-task-twice/2868) | [第 2 楼](https://community.temporal.io/t/how-does-temporal-make-sure-it-doesnt-schedule-the-same-task-twice/2868/2) 区分队列重复投递、执行前登记已开始、超时后调度新尝试。发帖人继续追问并发写入，回复解释了条件更新。 | 先重放同一条派单，再让旧机器离线、另一台接管。旧机器恢复时，原负责人能否用过期凭据把任务改回已完成？ |
| 08 · 2021-11-17 · [Temporal，Activity 执行保证](https://community.temporal.io/t/execution-guarantees-of-activities/3405) | 2022-07-06 的追问给出具体反例。外部操作已经成功，但回执丢失，于是工作流重试。[第 11 楼](https://community.temporal.io/t/execution-guarantees-of-activities/3405/11) 解释了重试配置与幂等处理的关系。 | 模拟创建 PR 成功、回执丢失。恢复时先查已有交付，只有查明未执行才补做。无法查明时让人核对，统计重复 PR 数和待核对数。 |

**07 与 08 要连读。** 团队服务即使只给一次尝试发放一个有效认领，也可能收不到外部系统已经执行的回执。B 要能撤销过期的任务写入，还要单独处理已发往 Git 的动作。C 同样需要查验 PR 与提交记录。

## 3. 交接代码、审批和合并各有哪些误判

| 发帖日与原帖 | 讨论中的分歧或证据 | 给 dsh-team 的验证问题 |
|---|---|---|
| 09 · 2026-02-06 · [V2EX，Codex App 多任务与 worktree](https://v2ex.com/t/1191158) | 第 1 楼倾向在合并时解决冲突。第 3 楼担心共享目录中别人的未提交改动被清理，第 5 楼认为项目说明足以降低风险。三人提供的是经验判断。 | 给共享目录留下一处未提交的人工修改，再让另一任务开始、取消和恢复。与独立 worktree 对照，逐次检查改动是否原样保留。 |
| 10 · 2026-07-19 · [Codex #34238，界面提示已交回本地，线程仍在工作树](https://github.com/openai/codex/issues/34238) · 开放 | [另一位用户在新构建上的复现](https://github.com/openai/codex/issues/34238#issuecomment-5022687112) 中，文件复制成功，但下一条消息仍改动原工作树。问题报告涉及同机切换，尚不能推断跨机发生率。 | 交接后第一次写入前回读仓库、分支、提交和实际目录。切换失败时不得继续写旧目录。共享记录只需工作区标识，无须暴露本机完整路径。 |
| 11 · 2026-09-21 · [HN，Foremerge 与并行任务意图冲突](https://news.ycombinator.com/item?id=49789356) · 45 分 / 20 评 | [作者](https://news.ycombinator.com/item?id=49795854) 主张先提示范围重叠，验收时再拦截，也承认当时默认没有把声明与实际差异对照。[另一支团队](https://news.ycombinator.com/item?id=49797952) 则保留模块负责人，对矛盾要求协商或上报。 | 甲替换接口，乙在另一文件调用旧接口。对比只看路径、预告接口改动、合并前契约测试三步分别抓到什么，再加一组同文件但互不影响的对照，统计误报。 |
| 12 · 2026-03-18 · [Claude Code #35637，远程端看不到权限请求](https://github.com/anthropics/claude-code/issues/35637) · 开放 | 有用户报告桌面端正在等确认，手机端却像挂起。[同日补测](https://github.com/anthropics/claude-code/issues/35637#issuecomment-4079526074) 发现不同入口有不同表现，后续回复还记录了文件写入请求。 | 模拟远程界面收不到弹窗。队友应能区分等待本机授权、已离线和执行失败。超时不能自动批准，也不能直接重派同一动作。 |
| 13 · 2025-06-14 · [GitHub Community #162826，Copilot 派单后能否自动跑工作流](https://github.com/orgs/community/discussions/162826) | 仓库所有者希望减少重复确认。[回复](https://github.com/orgs/community/discussions/162826#discussioncomment-13787532) 指出工作流调用的脚本也可能变更。[GitHub 2026-03-13 更新](https://github.blog/changelog/2026-03-13-optionally-skip-approval-for-copilot-coding-agent-actions-workflows/) 已提供可选设置，默认仍需审批。 | 分别记录谁指派任务、谁允许本机执行、谁批准当前提交的 CI。审批后若候选代码改变，检查旧同意能否被误用到新提交。 |
| 14 · 2023-01-11 · [GitHub Community #43988，合并队列为什么重复检查](https://github.com/orgs/community/discussions/43988) | [参与者](https://github.com/orgs/community/discussions/43988#discussioncomment-6685535) 质疑分支已是最新且排第一时重跑的价值。其他回复讨论主干变动的风险。[GitHub 文档](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) 说明使用 Actions 时要为合并组触发检查。 | 分别测试基线未动和另一 PR 抢先合入。记录额外 CI 分钟数，检查评审通过的提交和实际候选合并结果能否对应。 |

## 4. 并行提速由谁买单

| 发帖日与原帖 | 讨论中的分歧或证据 | 给 dsh-team 的验证问题 |
|---|---|---|
| 15 · 2026-05-29 · [GitHub Community #197319，维护者如何处理贡献噪声](https://github.com/orgs/community/discussions/197319) | 一方希望识别短时大量投稿，减少维护者白费时间。[另一方](https://github.com/orgs/community/discussions/197319#discussioncomment-17443094) 的难题是给合格 PR 排序，参考 CI、作者最近活动、敏感文件和变更规模。 | 固定同一位评审者，同时提交三份可审 PR。分别测首次有效反馈时间、人工审查分钟和等待期间的返工，观察增加执行者后队列是否积压。 |
| 16 · 2026-02-12 · [HN，你在用 Agent 编排器写代码吗](https://news.ycombinator.com/item?id=46993479) · 41 分 / 60 评 | 有人担心管理并发和纠错比串行更慢、用量更高。[另一位实践者](https://news.ycombinator.com/item?id=47130830) 称将大范围规划与小范围实现放在不同上下文后更有效。两方没有使用同一任务和预算。 | 同预算比较单会话、规划后交接、两人并行。分别记录交接消耗、重复阅读和返工，按最终人工验收的工作项计成本。 |
| 17 · 2026-02-08 · [LINUX DO，Claude Code Agent Teams 试用](https://linux.do/t/topic/1584306) | 作者报告子任务实际模型与指定模型不符，部分页面需返工，子会话结束后难以续改。第 8 楼认为并行后结果更细。两者都是短期体感，无法推出提速倍数。 | 对照计划与实际用量。让接手人仅凭目标、提交、测试结果和剩余问题修复一处退回项，记录需要再向原作者询问几次。 |
| 18 · 2026-10-13 · [HN，Anthropic 重做版本控制](https://news.ycombinator.com/item?id=50073633) · 900 分 / 1,013 评 | [项目方参与者](https://news.ycombinator.com/item?id=50079857) 回应了只比写入吞吐的局限。[企业开发者](https://news.ycombinator.com/item?id=50087894) 则指出目标、路线和跨团队摩擦依然存在。大规模内部平台的负载与两人团队相距很远。 | 将耗时拆为等决策、等执行、等评审、等 CI 和返工。若主要耗时是等待人决定接口，先试明确负责人和验收条件，再评估新服务的收益。 |

## 对第 05 号决策的影响

- **A 适合作为同机对照。** 04、09、10 指出执行入口、检出目录和交接后实际写入位置可能各不相同。即使同机工作顺畅，仍需单独证明两名用户的审批能否分开。
- **C 值得做完整的对照。** 用 01 的一种状态表达方式，加上 14 的合并检查，先测人工认领和异步评审。若按 PR 划分工作就很少碰撞，单独部署服务的收益需要额外证据。
- **B 最值得测的是接管。** 用 05、07、08 连续演练双机抢单、断线接管、旧机重连和外部回执丢失。和 C 比较每次正确恢复所需的人工次数，同时记录新增服务不可用时的后果。06、11 所述的共同故障和接口冲突仍需单独处理。

## 取样与证据边界

检索覆盖并行开发、交接、认领冲突、恢复、审批、评审队列和成本。入选依据是有追问、复现、对立经验或可核对的后续改动。18 条主帖包括 5 条 Hacker News、4 条 GitHub Discussions、3 条 GitHub Issues、2 条 V2EX、2 条 Temporal 论坛、1 条 Cursor 论坛和 1 条 LINUX DO。评论直链、对应 PR、官方说明不重复计数。

日期按原帖显示，HN 取页面 UTC 时间。HN 分数与评论数、Issue 开闭状态为检索时公开页面快照，无法代表普遍程度。讨论者包含工具作者，也有个人用户。文中将用户自述、项目方说明与合入记录分开使用，未复现这些产品的历史问题，也没有在 DSH 上测过任何方案。
