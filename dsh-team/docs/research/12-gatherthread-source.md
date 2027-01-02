# 12 · GatherThread 如何把一条协作请求送到另一台 DSH

**两个人各用一台 DSH 开发同一仓库，最值得借鉴的是分开判断谁能读消息、谁能调用对方的 Agent、谁能改哪个分支。** 甲可以借乙授权的 Agent 修改乙的项目文件并拿到成功回复。但要确认乙本人已经接手、在哪个版本做过复核，还得查看任务和代码交付记录。

2027-01-02 静态核对 [TH060419/gatherthread 的固定提交](https://github.com/TH060419/gatherthread/tree/404d14e14b539425f2aea963ff3b8caa00635457)。对应[方案 B](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)。上游将插件与桌面组合标作[集成预览](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/README.md?plain=1#L1-L15)。[Host 包](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/package.json#L1-L21)为 `0.1.0-beta.6`，Apache-2.0，声明 Node.js ≥24、DSH `>=0.2.1-rc.2 <0.3.0`，未覆盖[本机记录](../../STATUS.md)的 `0.4.0-rc.2`。本文只读源码和测试，未安装插件、未运行测试，也未验证线上部署。

## 从插件入口看，哪一端保存什么

```text
甲的浏览器或 DSH ──会话事件──→ GatherThread 服务端 ──按序回放──→ 有权阅读的成员
                               │ SQLite
                               ├─ 普通请求 → 甲选中的运行时 → 甲的 DSH
                               └─ 共享作业 → 乙的授权运行时 → 乙项目内的新 Agent
两条路径的回复与执行来源 ─────→ 请求所属会话
```

- **本机**　[Cordis 层](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/cordis.patch.yml#L15-L39)注入 Agent、会话、持久化和工作区服务，还重写特定版本的 `connection` 依赖。[入口 apply](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/native-plugin.ts#L1072-L1110)注册 RPC 与清理钩子。[配对](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/native-plugin.ts#L695-L716)只保存设备授权，[选择模型后](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/native-plugin.ts#L797-L834)按项目核对角色，权限变化就停掉对应的旧管理器。[项目管理器](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/native-plugin.ts#L1231-L1268)连接本地工作区与 HTTP API，[每个会话的连接器](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/native-plugin.ts#L1422-L1457)绑定项目、云端会话、DSH 会话和模型，在本地文件保存同步进度。把网页对话首次映射到 DSH 时，[本机会话标识](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/config.ts#L306-L320)由映射版本、项目、云端会话和工作区路径共同派生。移植时需要重新核对宿主服务契约。
- **服务端**　[SQLite 使用预写日志](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L1020-L1026)。协作事件按会话序号排列，[WebSocket 订阅](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/server.ts#L1748-L1774)先验证成员资格再补历史。DSH 连接器走[HTTP 分页](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L524-L584)，按运行时和作者筛选待执行请求。其余消息[筛出公开文本](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L1140-L1198)、脱敏并标明原角色。[真正写入 DSH 时](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/dsh-compat.ts#L989-L1023)等 Agent 空闲，按远端事件 ID 去重，把远端答复作为引用上下文追加到 `user/message`，持久化后再推进游标。这样既能展示对话，又不用唤起模型或虚构本机助手轮次。
- **上传边界**　[新建绑定状态](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L1470-L1482)默认打开自动上传。[已完成的本机轮次](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L1201-L1244)会把问答正文、模型和云端基准序号放进待发队列，[收到匹配回执](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L1354-L1409)才推进本机上传游标。手动模式仍可收消息，若本机有待上传轮次，后续 Web 指令要等用户处理，避免游标越过私有内容。[共享上下文版本变化时](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L607-L632)，旧会话标为仅本地，清空旧队列和活动请求，在宿主支持时重建视图。由此不能推断云端删除会抹去各机副本。

## 甲发出请求，究竟谁执行

**甲用自己的 DSH。** [认领接口](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/server.ts#L1639-L1654)进入[数据库事务](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L4533-L4576)，只处理 `agent_request`，拒绝共享作业经此通道认领。发起人、会话、设备、在线运行时、请求所选模型配置要吻合。甲的连接器[先在本地](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L641-L685)保存请求 ID、尝试号、提示词摘要和执行前的本机序号，再调用宿主。[普通租约](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L377-L379)为 5 分钟，最多 3 次尝试。[过期重领](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L4580-L4620)仍受目标和退出状态约束，Team 步骤不在此自动重试。[写回检查](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/database.ts#L4952-L4963)同时看运行时、租约和尝试号，防止迟到结果推进新一轮。

**甲借用乙的 DSH。** 这条路径要跨越四道边界。

1. 乙[选择共享对象](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing-store.ts#L187-L225)，只允许其他有写权限的项目成员，指定源运行时、模型配置与限额。修改设置会增加授权版本。甲发起时服务端[复核来源与收件人](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing-store.ts#L103-L116)，拥有会话阅读权还不够。
2. [共享调度器](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L87-L155)读取有大小上限的会话上下文，Solo 请求须确认上下文会送往乙的设备。它在同一事务中核对内容版本、授权版本与请求摘要，预留额度，写入排队作业和会话请求，提交后才广播。甲在同一会话用相同幂等键重试可取回原作业，输入改变则拒绝。[送往乙设备的数据](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L176-L185)包括指令、上下文、历史消息的截止序号、引用和执行期限。
3. 乙的[连接器预检](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L410-L425)通过后才启动共享控制器。[服务端认领](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L198-L225)检查本机是否有未退出的工作。[控制器](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/bridge/src/shared-agent-controller.ts#L164-L201)复核设备、项目、运行时和授权版本，[新建独立 Agent](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/shared-agent-executor.ts#L62-L93)。只开放项目目录列举、读、写三种工具，不沿用乙的原会话或授予通用 Shell。乙的项目文件仍可能被修改。[本版预检](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/shared-agent-executor.ts#L21-L49)在 Windows 上不启用这项能力。
4. [完成事务](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L285-L306)核对执行尝试与执行端报告的模型，回复关联原请求，保存幂等回执并结算额度。作业表清掉输入和上下文副本，协作会话仍保存请求与回复。这一步能证明一次调用已交回结果，尚不能证明 Git 已提交、测试已通过或乙本人接受了交付责任。

## Team 中断后，谁能证明旧执行已经停止

[Beta 6 的多 Agent 预览](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/README.md?plain=1#L17-L24)有独立的运行和步骤记录，单个运行串行调用。[调度循环](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-teams.ts#L316-L370)检查截止时间、授权和当前步骤，选择本地、共享或云端。[消费回复时](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-teams.ts#L400-L429)核对原请求、上下文、执行来源和模型。[委派规则](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-teams.ts#L443-L475)只允许在配置好的节点间转交，借助栈把结果还给上级节点，遇到澄清指令会暂停。这解决了模型之间的分工。人工交接还需记录谁愿意接手、谁验收。

以一次共享作业为例，服务端同时维护作业结果和本机退出状态。

```text
queued → running → completed / failed
   └────────┴────→ cancelled / timed_out
已运行且退出未确认 → cleanup_pending = 1 → 收到停止回执 → 释放占用
```

共享作业每次[租约上限](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L19-L20)为 15 秒，可[续租](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L221-L236)。[租约失效](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L431-L449)触发取消，超过截止时间则超时。[结束作业](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L332-L369)可先写入失败回复，留下占用。[共享测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/test/agent-sharing-team.test.ts#L481-L496)断言终止 Team 后，普通共享请求仍会收到 `agent_share_busy`，直至清理确认。服务端默认[重启恢复](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/agent-sharing.ts#L36-L43)还会关闭原有共享授权。代价是设备长期失联时，该运行时也可能长期无法接单。

以下两组上游测试分别覆盖故障链中的一段。

- **服务端**　[同一用户在两台设备上的模拟 Codex 测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/test/agent-team-multi-device-recovery.test.ts#L23-L33)丢弃启动回包，再从第二台设备重试。[断言](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/test/agent-team-multi-device-recovery.test.ts#L124-L156)重启后原运行仍只有一次调用且已暂停，旧结果被拒。恢复会新建步骤，旧执行退出前认领返回 `runtime_busy`。收到精确回执后第二次调用才完成。这组断言针对同一人的恢复流程，跨人双 DSH 仍待实测。
- **DSH 连接器**　原生 Team 调用[确认本机已停止](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/connector.ts#L1015-L1077)才将请求、运行时与尝试号组成回执，先持久化再发送。[丢失回执测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/test/connector.test.ts#L690-L710)断言重启后前后共发送两次确认，模型调用和完成上报各一次。另一个[手动上传测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/test/connector.test.ts#L1366-L1390)断言用户上传前，后来的网页请求认领数和提示次数都为零。

## 代码如何保存和送审

| 场景 | 代码去向和版本约束 |
| --- | --- |
| DSH 本地直连 GitHub | [按设备和目标单独授权](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/github-code-sync-controller.ts#L44-L56)，[更换目标清除旧授权](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/src/github-code-sync-controller.ts#L90-L104)。本机[通过 GitHub CLI 取凭据](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/bridge/src/github-code-sync.ts#L222-L231)，有变更时校对基准，只向个人分支[快进推送再读回](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/bridge/src/github-code-sync.ts#L173-L194)。[插件指南](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/README.md?plain=1#L92-L98)标为源码预览，GT 移除成员不会撤销 GitHub 权限。 |
| GT Cloud 自管库 | 服务端[创建裸 Git 库](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/code-repository.ts#L98-L112)，SQLite 记分支状态。[保存与评审](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/code-repository.ts#L260-L319)时，新提交使分支退回草稿。写入者按 head 送审，所有者合并须已送审且 main、head 两个预期提交都匹配。送审状态只表示已提出请求。 |
| GitHub Files 网页保存 | [服务端写入回执](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/github-file-workspace.ts#L171-L206)绑定输入指纹、仓库、连接、授权代次和起始版本。重试检测到已应用的提交就复用，旧授权回执失效。 |
| 托管 GitHub 任务 | [发布草稿 PR](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/apps/server/src/hosted-github.ts#L694-L736)时服务端比对任务前后文件，建分支前后复核 base，已有同名分支须匹配提交。可复用匹配的 PR，或新建草稿。 |

## dsh-team 值得验证的差异

版本校验、写入回执和跨设备恢复都有现成先例。尤其值得借鉴的是[切换仓库再切回的测试](https://github.com/TH060419/gatherthread/blob/404d14e14b539425f2aea963ff3b8caa00635457/packages/dsh-host/test/code-sync-controller.test.ts#L226-L252)。它要求切回后重新授权。把这个思路用于人员交接时，即使再次指派给同一个人，也应更新任务授权版本。旧执行的停止回执可以释放旧占用，旧交付不能替新任务签字。

建议验证**两个人各自用 DSH 完成同一项 Git 交付**。甲发布带目标、基准提交和验收条件的任务。乙本人确认接手后，在自己机器上执行多轮请求，统一向任务登记分支、交付 SHA 和测试证据。甲核对结果，记录验收决定。默认只共享这份记录，补充聊天上下文由双方选择。代价是多一次交接确认，信息不足时可能增加追问。

拿 Git Issue 与 PR 做对照，让乙接手后断线，甲重新分配，再让乙迟交旧提交。旧提交应保留供人挑选，同时拦住自动关单。再让待审分支前移，检查旧测试与签字能否误用于新版本。比较误收旧结果次数、重复调用次数、人工恢复耗时和跨机传输的正文量。用这些数据判断独立 Hub 能否抵消服务维护与授权管理成本，部署方式仍待选择。
