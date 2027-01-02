# 14 · 两个人各用自己的 DSH，怎样把同一项代码改动交接清楚？

> 2027-01-02 · [调研票 11](../../.scratch/dsh-team-research/issues/11-competitor-architecture.md) · [dsh-team-hub 源码](11-dsh-team-hub-source.md) · [GatherThread 源码](12-gatherthread-source.md) · [Relay 源码](13-relay-source.md)

**最值得验证的产品方向是跨人复测与接管。** 让乙在自己的电脑上打开一项工作时，能回答三个问题。我能拿到甲的哪一版代码？甲上一次执行停了吗？哪些结果还能用来验收这一版？如果甲明天回到旧会话，双方还应看得出哪条结果属于哪一版。

本仓库恰好有这种分工。[插件评审规则](../../../docs/review-issues.md)以包版本和提交号标识候选，[浏览器插件协作约定](../../../dsh-chrome/AGENTS.md)由 Codex 提交修复、dsh 复现和测试、Gemini 独立评审。可先把这类交接作为试验场景。三个角色是工作分工，不能据此假定已经存在三个独立用户或设备。

**如果只做一个入口，建议让乙从已有 PR 发起“在我的 DSH 复测”。** 可以先给乙看一张这样的交接单，下面是示例数据。

> **这次请求只请你复测，甲仍负责修复。**
>
> PR 已从 H1 更新到 H2。你的工作区还在 H1，有本地修改，暂不切换。
> 甲在 H2 上测过新客户端。你的旧客户端测试上次通过的是 H1。
>
> **下一步**　选择独立工作区，确认 H2 与测试范围。完成后预览将发回的摘要。

这一步不要求甲迁移会话，不要求乙出借 Agent，也不要求项目把仓库写权限交给常驻进程。它适合有桌面环境、插件版本、私有依赖或人工操作条件的验收。若一套 CI 已经完整覆盖验收条件，直接链接检查即可，无需再请乙重跑。

## 一、三个产品，各自以什么为中心

| 关注点 | dsh-team-hub · A 的网关变体 | GatherThread · 接近 B | Relay · 接近 C |
|---|---|---|---|
| 用户得到什么 | 进到获准共享的工作区，查看并参与同一会话 | 把多人讨论、设备、Agent 和文件协作放在同一项目中 | 在各自的 DSH 里围绕同一组 Issue 和 PR 分工、收件和接手 |
| 运行位置 | 所有人经一个 Node 网关进入同一 DSH Web | 协作服务协调多个运行端，也提供可选的托管执行 | 各人运行本地插件，以 GitHub 或 Gitee 沟通。可另部署项目 Runner |
| 权威记录 | DSH 保存会话。网关保存账号、授权、审计 | 服务器保存有序事件和执行状态。代码归属取决于所选同步方式 | 共享任务落在平台 Issue，私人待办、投递与记忆在本机 |
| 一次操作成功说明什么 | 宿主已接受请求 | 某个运行端对某次请求的结果获接纳 | 某人已接受交接或平台记录已变更 |
| 重连要恢复什么 | 当前可见范围与连续的会话事件 | 事件游标、待发数据、有效尝试、执行退出状态 | 当前线程、待处理请求、回复来源和跟进状态 |
| 新增维护工作 | 跟随 DSH Web 协议、事件格式与客户端更新 | 服务端存储、设备授权、同步、兼容与重启恢复 | 适配平台差异、额度和轮询，处理部分写入与人工裁决 |
| 本次核对版本 | [0.3.3](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/package.json#L1-L10) · MIT | [DSH Host 0.1.0-beta.6](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/package.json#L1-L23) · Apache-2.0 | [0.1.19](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/package.json#L1-L12) · [自定义许可](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/LICENSE#L1-L12) |

这些是接近 A、B、C 的参照。尤其应注意，名称带 Hub 的第一个产品只接一个上游 DSH。GatherThread 的覆盖范围则远超[首轮设想](05-feasibility-and-architecture.md)中只保存协作元数据的 Team Hub。下文的版本与行为都限定在三份默认分支快照，未宣称市场独有或其他版本缺少某功能。

## 二、同一次交接，沿三条调用路径推演

设甲在提交 `H1` 完成第一版，乙准备复测。期间甲断网，同一 PR 又更新到 `H2`。乙稍后交回一份通过报告。下面是基于源码的推演，H1 和 H2 是示意编号。

### A · 乙能参与甲的工作，但代码仍在同一台宿主上

网关从 DSH 的工作区与会话清单判断归属，批准乙访问以后，乙可以把补测要求排进甲的会话。[消息检查](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L425-L442)限制了普通共享成员的操作，[成功回执](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L692-L695)只证明宿主收到了请求。乙断线再回来，[会话流](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L328-L395)还会检查当前访问权和事件序号。

**可借鉴**的是在操作发出、结果返回、后续推送时重新判断权限。网关会[隐藏写入范围](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/session-journal.mjs#L116-L129)，还会给普通成员返回[占位用量](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L535-L537)。dsh-team 应区分“未获共享”和“确认没有改动”，也应区分“未计量”和“零成本”。若乙需要在另一台机器独立复测，还得取得可访问的 Git 提交，浏览历史无法代替这一步。

### B · 接收某次执行结果，与接任长期负责人是两件事

GatherThread 在[普通请求认领事务](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L4533-L4575)中核对发起人、会话、设备和目标运行端。[结果校验](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L4952-L4963)同时看租约和尝试编号。[跨成员使用 Agent](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L87-L155)另有共享路径。服务端允许某人使用另一位成员授权的执行能力，并不意味着后者接下了代码维护责任。

它还区分“请求停止”和“执行器确认已退出”。在[丢回执与重启测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/test/agent-team-multi-device-recovery.test.ts#L124-L161)中，服务重启后恢复为暂停，同一请求不会再次记为新启动。测试用的是[模拟 Codex 运行端](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/test/agent-team-multi-device-recovery.test.ts#L24-L34)，不能当作两台 DSH 的实机验收。

**不要低估它的代码交付能力。** 下面四条路径分别解决不同问题。

| 路径 | 它已经检查什么 | 对本项目的意义 |
|---|---|---|
| [本机 GitHub 同步](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/bridge/src/github-code-sync.ts#L173-L194) | 检查分支头、推个人分支、再读回结果 | 要让乙拿到可检出的版本，单有本地完成消息不够 |
| [GT 自管仓库](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/code-repository.ts#L260-L319) | 新提交使原送审状态回到草稿。合并时查主线和分支头、提交送审状态及角色 | 单独按提交检查并非新的差异点 |
| [GitHub 文件编辑](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/github-file-workspace.ts#L171-L194) | 用原始请求、仓库绑定和授权代次判断一次重试 | 换仓库或换授权以后，旧回执不能直接套用 |
| [托管任务发草稿 PR](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/hosted-github.ts#L686-L736) | 校对结果版本和基线，先查已有分支和 PR，再决定是否新建 | 可以借去重方法。此功能属于托管任务，不能算到普通 DSH 本地同步上 |

### C · 甲交出了责任，乙还需确认拿到哪一版

Relay 的[交接工具](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2374-L2391)记录目标人，并在 Issue 里发送编号请求。[接手函数](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L424-L446)等指定成员接受才变更负责人并更新租期。已有执行者字段可以保留。这给出了有用的产品区分，负责交付的人、具体执行者和复测人可能各不相同。

还有三条分开的路径。[任务读取](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L158-L179)将已关闭的 Issue 显示为完成。[合并跟进](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L185-L213)会把平台已合并或已关闭的结果带回本机待办。[GitHub PR 卡片与合并](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/github.js#L285-L332)可以展示分支、变更概况并发送合并请求。所查[任务结束路径](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2351-L2368)没有把乙的测试报告与当前 PR 提交逐一核对。不能据此推断平台没有自己的分支保护。

**最值得复用的是用户动作的顺序。** 先发请求，再由收件人接手。一份公开评论不会自动取得本地权限。[编号请求分流](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L1581-L1599)会根据挂机状态和本机策略决定是否自动投递。[双实例测试](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/two-hosts.test.mjs#L274-L289)断言了交接请求入箱与接受后换人，不能把它读成跨机并发认领的保证。

**Relay 也有自动修复和复核。** [另行部署的 Runner](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/docs/RUNNER.md?plain=1#L3-L10)由项目端克隆、测试、推送，个人端可领推理任务。它会[先尝试复现](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L207-L225)，修复通过后[开 PR 并携带提交号发起复核](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L248-L266)，还会[重跑测试并按提交处理退回意见](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L279-L309)。这些能力值得对标。自动修复、换一个推理进程、给回复附 SHA，单独拿出来都难构成差异。

更有价值的问题是**复核人实际看了哪份代码**。这版默认工作区[在打开时采集一次文件文本](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/workspace.mjs#L123-L134)。复核请求沿用[修改前取得的上下文](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L228-L260)，附有 PR 引用、日志和新提交号，未显式传新补丁。项目端仍有沙箱实测，但这条请求本身不能证明第二个人重新检出了提交。乙若能在自己的环境取回 H2、核对改动并报告执行范围，就能补上这一层证据。

## 三、我们可以把哪件事做得更好

优先做**让接手人能独立复测的交接单**。它只需要共享已确认的代码版本、验收条件和最少的必要证据。聊天、运行和平台合并仍由各自系统记录。示例中的各行可以分别变更，避免把一个状态覆盖到所有环节。

| 乙打开交接单时看到的内容 | 乙能据此作什么决定 |
|---|---|
| 任务要求保持旧接口可用，同时让新客户端能读取分页结果 | 两份需求都要验证。只测新接口不能结单 |
| 甲已分享 `H1`，平台当前候选为 `H2`，原工作区另有未分享的本地改动 | 从可取回的提交开始。明确标出本地改动不在交接范围内，不能把断线电脑里的文件当作可恢复内容 |
| 乙已接手复测，甲仍负责修复。甲的旧运行没有停止回执 | 乙可在独立目录只读检查新版本。转移写入责任须另行确认 |
| 乙的旧客户端测试通过，实际检出的是 `H1` | 报告保留在 H1 历史，H2 显示待复测。报告里能看见执行人、环境、检查项与未覆盖范围 |
| 主线刚前进，H2 的组合检查仍在排队 | 保留 H2 单独运行的结果，等待对新组合的验证。人工批准和平台合并各自显示 |

这里“已接手复测”不转移实现权。只有明确请求**转交实现**，才需要处理旧执行和后续写入。原作者报告有本机改动时只共享这个事实，不默认上传文件。若原设备根本未回报，应显示未知。仅凭干净的当前目录也不能证明对方没有别的未提交改动。

交接单还要标明**每条结论从哪里来**。甲手填的“本机通过”、乙的插件读取的检出版本与进程退出结果、平台返回的检查与人工审核分别展示。退出码为零只能说明那条命令成功结束。若实际检出与目标不符、工作区含其他改动或测试没有覆盖约定条件，不能自动计入候选版本通过。插件记录也不能单独证明两人身份独立，或测试机器上的数据真实无误。

### 三个值得优先验证的区别

**1. 接手之前先核对能否复现。** 由接收端比对仓库身份、实际检出的提交、工作区是否有本地变更、可用测试条件与目标版本。对方发来的命令只是说明，本机用户决定是否执行。缺少目标提交、依赖或权限时，指出缺哪项。复测范围可按验收条件拆分。无需共享整个会话，也不必给同事使用本机模型的权利。

**2. 版本变化时指出哪些结论失效。** 给每条结果附上候选提交、实际检出版本、环境与条件。区分实现者自测、另一台机器复测、独立评审、平台检查及合并事实。代码更新只把受影响的旧证据移出当前验收，保留历史与原因。拿不准影响范围时保守地要求复核。[GitHub 可按设置取消过期批准](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)，[合并队列还会检查组合版本](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)。dsh-team 的机会在于关联**仓库之外的本地复测和人工验收**。不能仅照搬一个 GitHub 状态徽章。

**3. 断网换人时，让未知状态可见且可处理。** 分开记录交接请求、接手确认和旧执行结束。过期结果可以作为参考，不能覆盖当前验收。若要求自动接管，还要让接收共享写入的一方校验当前执行代次。只在插件界面改负责人，不能阻止 Git 凭据仍有效的旧机器另行推送。若创建 PR 的结果未知，先查询平台，查不清就停在待核实。[Relay 的建单确认](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/task-proposals.js#L93-L119)与[GatherThread 的草稿 PR 恢复](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/hosted-github.ts#L719-L735)分别展示了保留失败供人处理与按外部记录核对的做法。

## 四、如何放进现有 DSH 与 Git 工作流

以下是候选分工图，只描述读写责任。图中的本机检查、交接单与对账功能都尚未实现。

```text
甲的 DSH                                      乙的 DSH
本机会话、工作区、执行许可                      独立工作区、本机许可、复测记录
     │ 明确分享任务、提交和验收条件                  │ 接受请求，核对检出版本
     └──────────────┐                ┌────────────┘
                    ▼                ▼
            共享交接记录　角色、尝试、证据引用
               C 可先用既有 Issue / PR
               B 可另存有并发约束的任务状态
                          │ 读回当前提交、检查和合并结果
                          ▼
            Git 平台　代码、PR、评审、检查与合并
```

- **执行归本机。** 本机 Desktop 安装包 `@deepseek-ai/dsh` 为 `0.4.0-rc.2`。`dsh-agent-team/README.zh.md` 第 195 行明确单进程范围，`dsh-tool-session-control/README.zh.md` 第 123–128 行说明组合限制与投递结果未知时的重试风险。接手动作应显式进入乙选择的工作区。模型可见内容经现有会话机制留痕，不跨机写别人的 Session 日志。
- **给其他 DSH 插件留一个小入口。** 候选做法是让本机测试插件按验收项提供结果、实际检出版本、环境摘要和本地报告引用。dsh-team 先展示将要分享的字段，经本人确认再发。甲发来“检查旧版浏览器兼容性”，乙本机选择可用的插件并授权。只分享所需结论，原始浏览记录、私有路径与完整日志留在本机。对端不可指定任意工具或代替乙批准执行。这项分工仍需验证宿主接口。
- **平台事实按引用读取。** 可以读[按提交列出的检查](https://docs.github.com/en/rest/checks/runs#list-check-runs-for-a-git-reference)和[提交状态](https://docs.github.com/en/rest/commits/statuses#get-the-combined-status-for-a-specific-reference)。字段缺失、不可见和检查通过分开显示。若某个平台无法提供同等证据，降低自动判断程度。Relay 的 [Gitee 合并适配](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/gitee.js#L500-L512)与[跟进类型限制](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L27-L33)说明，不同平台支持哪些动作需要逐项核对。
- **协作记录只设一个最终写入处。** 允许人工裁决时用 C 作对照，插件可整理交接材料、核对版本、报告歧义，无需第一天就自建服务。若必须自动仲裁两人抢单、设备撤权和恢复顺序，B 再承担这些职责，Issue 只保留链接与摘要。两处都能独立宣布最终负责人时，很难在离线后解释冲突。A 适用于接受共用执行环境的协助场景。
- **不依赖私有客户端实现。** 本机 `dsh-doc/references/practices.md` 第 7–9、34 行要求沿已有日志、上下文和界面扩展点工作。可以借鉴网关的权限复核，但不跟随其[启动时的客户端兼容补丁](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L431-L446)。不复制三方代码，不承诺跨版本可用。

## 五、用什么证据决定要不要做

先用同一仓库、同一对参与者、相同变更与验收条件，对比普通 PR 评论、带相同字段的人工交接模板、DSH 辅助核对三种方式。模板是重要对照。若一张写清楚的 PR 表格就能解决问题，插件应聚焦机器可以自动核实的部分。只在自动接管是刚需时再把 B 加入故障对照。

| 演练 | 需要观察的结果 | 会改变方向的结果 |
|---|---|---|
| 甲只交付提交、验收条件和证据，乙在独立目录重做检查 | 乙首次成功复测耗时、追问次数、能独立复现的任务占比 | 辅助核对与模板同样费时，缩减界面与自动化范围 |
| 报告制作期间从 H1 更新到 H2，随后主线前进 | H1 误判 H2 通过的次数、组合检查遗漏、无谓重测次数 | 即使核对提交仍频繁误判，应先解决证据来源与版本对应 |
| 两人同时领实现任务，再安排两人分别独立评审 | 前者只应有一份有效实现责任，后者两份评审都应保留 | 若已有人愿意裁决且极少碰撞，B 的新增运维收益有限 |
| 甲断线，乙确认接手，甲恢复并上报旧结果 | 记录旧报告归档、误结单、人工恢复分钟数，另查 Git 平台有没有独立发生写入 | 若 C 无法满足必须自动拒绝过期写入的要求，再验证 B 与平台门禁 |
| 平台已创建 PR 但调用方未收到回执 | 重复 PR 数、状态未知数、恢复时的人工介入 | 先证明能核对既有结果，再考虑自动重试 |

所有方案均记录完成率、人工复核时间、每次成功交付的总成本、工具调用与恢复耗时。越权执行、未同意的数据外发、旧版本误验收需要逐例排查。以上是可证伪的建议，未实际运行，尚无优化结论。

**研究范围。** 逐条阅读三个固定提交的说明、清单、实现与测试断言。只读取上游文本，没有执行上游测试、连接真实账号或改动用户配置。源码路径只能证明所查实现，不足以保证部署后的表现。主拓扑、首个场景、通信协议与原型分别留在[票 05–08](../../.scratch/dsh-team-research/map.md)。
