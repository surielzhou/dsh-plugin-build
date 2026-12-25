# 04 · 人类团队与分布式协作先例

> 调研线：代码协作事实、实时共享编辑、消息与持久执行、权限治理。
> 访问日期：2026-12-26（Asia/Shanghai）；来源均为官方文档或官方仓库，文末编号对应链接。
> 读法：**关键事实**为官方文档明示；「对 dsh-team 的适用条件」「架构启示」「待验证假设」都是**推断**，需原型验证。

**结论**：人类团队用 Git 提交、评审与 CI 门禁裁定「代码」；用 CRDT 收敛共享草稿；用至少一次消息 + 幂等 + 持久计时器推进跨时间工作；用显式身份、权限、租户隔离边界。DSH 团队插件应复用这些分工，而不是把多人协作压缩成「多 Agent 调度」。

## 1. 代码事实在 Git，评审与合并是门禁

**关键事实**

- PR 评审有 Comment、Approve、Request changes 三种决定；有读权限即可评论，管理员可要求合并前达到批准数。[1]
- CODEOWNERS 只自动请求所有者评审；启用 “Require review from Code Owners” 才是必需门禁。最后匹配的模式生效；同一行多个 owner 时任一批准即可；CODEOWNERS 自身也需要指定 owner。[2]
- 受保护分支可要求批准、必需状态检查、对话解决、线性历史等；可配置新提交使旧批准失效；默认管理员或 bypass 角色可绕过，需启用 “Do not allow bypassing”。必需检查还可限定可信上报 App；一般有写权限者也能设置检查状态。[3]
- 合并队列先要求 PR 通过保护检查，再把 PR 与「最新目标分支 + 队列中排在它前面的 PR」组合后重跑检查；失败或冲突就移出队列，后续 PR 重建组合；CI 必须监听 `merge_group`。[4]
- GitLab merge trains 同理：B 失败被移出，后面的 C 基于 A+C 重跑；文档明确指出两个 MR 各自通过流水线、合并后仍可能弄坏目标分支。[5]
- 任务与代码靠显式链接联动：PR 描述或提交信息里的 `Fixes #10` 等关键词（仅默认分支生效，每 PR 最多 10 个 issue）在合入默认分支时自动关闭 issue，也可改变 issue 状态。[6]
- Git 无法自动解决的冲突会使合并停下，索引保留共同祖先、HEAD、对方三个版本，由人解决后形成新提交。[7]

**对 dsh-team 的适用条件（推断）**

- 代码唯一事实是提交与引用（repo、branch、commit SHA）；任务只存指向它们的外键和门禁快照（PR 号、base/head SHA、必需 review 状态、check 结论），不能以任务 `done` 反推代码已合并。
- DSH 只准备分支/工作树、提交、发起 PR、回写证据；评审、合并、必需检查交给 GitHub/GitLab 强制，不在插件内实现自动合并。base 变化或 PR 有新提交时必须重验（对应 stale approval 与合并队列）。多个任务并行合并优先使用平台合并队列；没有该功能时可按仓库粒度串行（推断）。

**反例 / 不适用**

- 分支保护默认不约束管理员和 bypass 角色；只写 CODEOWNERS 而不开必需 owner review 不能阻止合并；通配符分支模式与合并队列不兼容（GitHub）；GitLab merge trains 属 Premium/Ultimate；关键词在非默认分支 PR 上被忽略。门禁只覆盖走 PR 的改动，不验证语义正确性。

## 2. 共享文档用 CRDT；「无冲突」不是代码合并

**关键事实**

- Yjs 是 CRDT，共享类型由 Map/Array/Text 等构成，自动合并；网络无关，只要所有更新最终到达，应用顺序无关，且不需要中央真相源。[8] 使用 `y-indexeddb` 后更改持久在本地，重访时从本地加载；状态复制到每个访问过的 peer，服务端数据丢失后可由 peer 恢复。[9]
- Yjs FAQ 明说：**权限无法在 YDoc 内实际执行**，不同权限需要拆成多个 YDoc；ClientID 用于冲突消解，按会话新建；两个 Y.Doc 持有同一 ClientID 时，文档可能永久损坏。[10]
- Automerge 文档类似「JSON 对象 + Git 仓库」：保存每次变更历史，任意两个文档总是可合并。[11] 并发修改不同对象或属性可直接合并；列表并发插入/删除被保留（底层为 RGA，试图保留用户意图）。[12][13] 但**并发写同一属性或同一列表下标**时，它选一个「赢家」：任意但确定、各节点一致；落败值保存在 `getConflicts()` 的冲突对象里，可供 UI 展示。LWW 按操作 ID（counter + actorId）排序，不是墙钟。[12]
- 实时代码协作将「可编辑」绑定到主机项目：Zed 频道成员可像本地检出一样编辑共享项目；访客默认只读，显式 “Allowing Write Access” 后可编辑该通话中共享的所有项目；取消共享会断开连接。[30]

**对 dsh-team 的适用条件（推断）**

- CRDT 适合**共享草稿**：调研笔记、设计方案、检查清单、白板、presence/光标。不适合任务归属、状态、审批结论等需要唯一裁决的字段：Automerge 对同属性并发写只给出任意确定的赢家，会隐藏另一个 claim；这类字段应由 Hub 单写者事务/条件更新处理。
- 按权限域拆文档（团队计划与预算附件分开），鉴权放在同步服务层，因为 YDoc 内无权限且本地副本会留存；不要把密钥写进 CRDT 文档。
- 代码不要用 CRDT 合并：CRDT 保证副本收敛，不提供编译、测试、评审和批准。Zed 式共享工作区适合实时结对，但写权限是粗粒度（通话内所有共享项目），不应等同于合并权；批准后的版本应固定到 commit SHA 或文档哈希。

**反例 / 不适用**

- 「CRDT 无冲突」只是收敛层面的说法：Automerge 官方冲突文档明确存在同属性/下标冲突，只是自动选赢家并保留落败值；要做审批或所有权，必须显式展示并裁决冲突。
- 离线编辑会在重连后合入，不适合「批准后冻结」的文档；Yjs 本地持久化让数据留在所有访问过的 peer，不适用于要和被移出成员隔离的秘密；ClientID 不能当用户身份。

## 3. 消息与持久执行：至少一次投递 + 幂等

**关键事实（NATS JetStream）**

- Stream 持久保存消息；Consumer 是服务端有状态游标；未在时限内 ack 的消息会重投，因此是 **at-least-once**。[14] `AckWait` 默认 30 秒；四种应答：ack（完成）、nak（失败重投）、term（毒消息，不再投）、in-progress（续期）；`MaxDeliver` 限制投递次数（默认 -1 不限）。[15]
- 长任务超过 AckWait 又未发 in-progress 时会被转投给另一个 worker，官方描述为「两个 worker 处理同一订单」，并要求按 `order_id` 等业务键做幂等副作用。[16]
- 保留策略：WorkQueue 在首个 consumer ack 后删消息；Limits 不因 ack 删除，适合审计日志；Interest 要相关 consumer 均 ack 后才删。[17] 去重靠生产者带稳定 `Nats-Msg-Id`，只在流设置的窗口内有效（默认 2 分钟）；超窗重试会再存一份；`PubAck` 只证明已存储，不证明已处理。[18][19]

**关键事实（Temporal）**

- Workflow Event History 是完整的持久日志；Workflow 发 Command，Service 转成 Event；Worker 崩溃后回放历史重建状态。[20] 因此 Workflow 代码必须确定性，不能直接做 I/O 或模型调用，这些要放进 Activity。[21]
- Activity 会重试，可能执行多次或部分完成多次；平台保证的只是 “observed as completed exactly once”。业务幂等键由下游服务强制执行，官方建议用 Workflow Run ID + Activity ID 作幂等键。[22]
- 计时器持久化：Worker/Service 宕机期间到期，恢复后会继续；时延是「至少」，不保证亚秒精度，等待不占 Worker 计算。[21][23]
- Signal 是异步写，不等待结果，Workflow 已关闭时可能失败；Update 是同步、可校验并可返回结果的写请求；Query 只读且不写历史。[24] 人工审批可用 `wait_condition` 挂起（不耗计算），由 Signal 或持久计时器唤醒，做提醒与升级；历史有 51,200 events / 50 MB 上限，用 Continue-As-New 截断。[21]

**对 dsh-team 的适用条件（推断）**

- 把「收件箱事件」与「任务租约」分开：任务存 `taskId`、每次派发 `attemptId`、步骤 `stepId`；所有有副作用的步骤用 `taskId+revision+stepId` 等稳定键做幂等，重复投递视为正常，不依赖消息去重窗口。任务状态转换用 Hub 唯一约束或 CAS 事务，不让 broker 充当状态机。
- 租约设计为 `{owner, leaseId, expiresAt, heartbeatAt}`：`leaseId` 单调递增作 fencing token；领取时发号，长任务用类似 in-progress 的心跳续约；超时可发新租约，Hub 必须拒绝旧 `leaseId` 的写入。Ack 只在结果与证据落库后发送；接管次数上限、毒任务转人工（blocked）都要显式设计。NATS/Temporal 文档没有现成的 DSH 任务 fencing token，这要在 Hub 侧补（推断）。
- 截止时间与提醒时间持久化，重启后扫到期项补发；把「租约过期可接管」与「任务到期需升级」分开。人工审批用持久等待 + 提醒 + 升级，超时不能自动批准（推断）。若要求 DSH 离线也能推进，就不能假设 NATS/Temporal 常在线，需要本地 outbox 与补投（推断）。

**反例 / 不适用**

- WorkQueue 不是「处理恰好一次」：worker 完成副作用后、ack 前崩溃就会重做。[16] 生产者去重窗口默认 2 分钟，过期失效；Temporal 的 exactly-once 只是平台观察到的完成结果唯一，下游副作用仍可能重复。把 LLM 或文件副作用直接放进 Workflow 违反确定性；把长年任务塞进一个 Workflow 会碰历史上限。[21]

## 4. 权限、身份与租户要显式建模

**关键事实**

- GitHub fine-grained PAT 限定单一资源所有者（用户或组织）、特定仓库、特定细粒度权限；组织可要求审批；凭证仍代表用户，用户失去资源访问则令牌失效，且不能超出用户自身权限。可设过期时间；功能缺口包括不能同时访问多个组织、不覆盖部分 API（如 Checks API）；长期组织集成建议用 GitHub App。Classic PAT 可访问该用户可见的所有仓库。[26]
- GitHub OIDC：预先建立信任后，每个 job 自动获得唯一 OIDC JWT；云侧校验 `sub` 等声明后签发仅在本次 job 内有效的短期凭证；无需长期云密钥；仓库自定义属性可成为 claims，用于 ABAC。[27]
- GitLab 审批规则可显式开启，让 Reporter/Planner 仅获得批准权限而无需推送权限（「不需要推代码但需要把关」）；审批人资格按成员关系判定，作者默认不能批准自己的 MR。[29]
- NATS Accounts 是隔离租户：各有用户与 subject 空间，默认互不可见，需显式 export/import 才能跨账户；用户按 subject 的 pub/sub 白名单授权；未配置账户时使用隐式全局 `$G`。[28]
- Temporal Namespace 是隔离单元：Workflow ID 只在 Namespace 内唯一；有资源隔离与每 Namespace 的保留期等配置；访问控制需自建 Authorizer 或 Cloud RBAC；跨 Namespace 的受控路径是 Nexus；单个 Namespace 仍多租户，要自己协调 Workflow ID 与 Task Queue 命名。[25]
- Yjs 的权限不能落到文档内部（见 §2）。[10]

**对 dsh-team 的适用条件（推断）**

- 每个写操作显式记录：`teamId`（租户）、已认证的 `actor`（人）、`clientId`（哪台 DSH）、`onBehalfOf`（若由 agent 代执行）、`role`、`taskId/leaseId`。不要相信消息体里的自报姓名，由 Hub 按连接身份鉴权。
- 角色至少区分 read / comment / claim / approve / merge / admin；**批准权独立于写权限**（GitLab 说明可只审不写）。代码合并门禁仍由 Git 平台按账号与 CODEOWNERS 执行，DSH 审批记录不能替代必需 review。
- 团队即租户（Namespace/Account 粒度）：密钥、任务 ID、主题、审计按团队隔离；跨团队共享显式授权。用短期、逐会话凭证，不要给 DSH 一个能访问所有团队和仓库的全局 PAT。
- 审计独立于运行状态：追加式记录 actor、委派、taskId、leaseId、幂等键、证据链接（commit/PR/检查）与结果；Temporal 历史会因 Continue-As-New 重置且属于执行内部数据，应导出到自己的审计存储（推断）。

**反例 / 不适用**

- PAT 仍与个人绑定且功能缺口明显；classic PAT 过宽。OIDC 的安全性取决于信任策略（`sub`/`aud` 等）；条件过宽就可能被别的仓库或分支冒用。Namespace/Account 本身不自动产生授权，需要 Authorizer/RBAC/权限配置；Temporal 单 Namespace 多团队会撞 ID；Yjs 不能靠文档内规则分权限。

## 5. 架构启示（推断，8 条）

1. **双账本 + 引用**：Git 是代码唯一事实；任务系统只存意图、所有权、门禁快照与引用，不复制代码，也不凭任务状态推断代码状态。
2. **门禁外置**：必需 review（可加 CODEOWNERS）+ 可信必需检查 + 禁止绕过 + 合并队列；DSH 只请求并展示，不自行合并。
3. **显式状态机**：`open → claimed → in_progress → review → merged/done`；claim 不等于完成，完成以合入的 commit 与通过的检查为证。
4. **租约带 fencing token**：`leaseId` 单调递增、心跳续约、过期可接管；旧租约写入被 Hub 拒绝；接管有次数上限，最终转人工。
5. **至少一次 + 业务幂等**：消息只是通知；状态转换靠 Hub 单写者事务或唯一约束；幂等键绑定任务版本与步骤；别迷信短时间去重窗口。
6. **持久时间与人在环**：dueAt 与提醒持久化、重启补扫、允许迟到；审批用持久等待 + 升级，绝不因超时自动放行。
7. **共享草稿可用 CRDT，所有权/审批不可**：按权限域拆文档、展示真实冲突、代码不走 CRDT；实时共享编辑的写权限是便利，不是合并门禁。
8. **租户与权限先行**：团队隔离、短期最小权限凭证、人/客户端/代执行者/租户身份、独立追加式审计；跨团队共享默认关闭。

## 6. 待验证假设（推断）

- **H1（真相与引用）**：DSH 本地 session log 可继续作执行事实，Hub 只存 task/lease/消息与 Git 引用；原型验证「领取→执行→PR→合并→结单」全程无需双写字段，且不新增 Session 事件类型。
- **H2（租约安全）**：带 fencing token 的租约在长模型调用、网络分区、时钟偏移下能保证同一任务最多一个有效写者；注入「暂停超过租约时长」的故障，检查旧写者被拒绝。
- **H3（门禁可用性）**：目标团队使用支持必需 review/checks/合并队列的托管 Git；若团队在本地仓库或无门禁平台工作，插件只能提示风险，不能保证代码质量。
- **H4（CRDT 必要性）**：只有需要离线编辑或真正并发文本编辑时才引入 CRDT；用原型比较它与 Hub 串行编辑的冲突频率、复杂度、审计差异；任务状态字段不进入 CRDT。
- **H5（审批可达性）**：审批人未打开 DSH 时，持久等待 + 提醒 + 升级仍能推进；验证审批超时、重复提交、审批后代码已变化三种情形，以及它与 Git 平台必需 review 的双重记录如何一致。

## 来源（访问于 2026-12-26）

1. GitHub Docs, *Pull request reviews*：https://docs.github.com/en/pull-requests/reference/pull-request-reviews
2. GitHub Docs, *About code owners*：https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
3. GitHub Docs, *About protected branches*：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
4. GitHub Docs, *Managing a merge queue*：https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
5. GitLab Docs, *Merge trains*：https://docs.gitlab.com/ci/pipelines/merge_trains/
6. GitHub Docs, *Linking a pull request to an issue*：https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue
7. Git, *git-merge*：https://git-scm.com/docs/git-merge
8. Yjs Docs, *Introduction*：https://docs.yjs.dev/readme
9. Yjs Docs, *Offline Support*：https://docs.yjs.dev/getting-started/allowing-offline-editing
10. Yjs Docs, *FAQ*：https://docs.yjs.dev/api/faq
11. Automerge Docs, *Concepts*：https://automerge.org/docs/reference/concepts/
12. Automerge Docs, *Conflicts*：https://automerge.org/docs/reference/documents/conflicts/
13. Automerge Docs, *Document Data Model*：https://automerge.org/docs/reference/documents/
14. NATS Docs, *JetStream*：https://docs.nats.io/concepts/jetstream
15. NATS Docs, *Ack responses and redelivery*：https://docs.nats.io/learn/jetstream/acknowledgment
16. NATS Docs, *Scaling a consumer*：https://docs.nats.io/learn/jetstream/worker-pool
17. NATS Docs, *Retention policies*：https://docs.nats.io/learn/jetstream/retention-policies
18. NATS Docs, *Publishing*：https://docs.nats.io/learn/jetstream/publishing
19. NATS Docs, *Your first stream*：https://docs.nats.io/learn/jetstream/your-first-stream
20. Temporal Docs, *Event History*：https://docs.temporal.io/encyclopedia/event-history
21. Temporal Docs, *Build a human-in-the-loop document approval Workflow*：https://docs.temporal.io/guides/reliable-document-approvals
22. Temporal Docs, *Activity Definition*：https://docs.temporal.io/activity-definition
23. Temporal Docs, *Timers and Start Delays*：https://docs.temporal.io/workflow-execution/timers-delays
24. Temporal Docs, *Workflow message passing*：https://docs.temporal.io/encyclopedia/workflow-message-passing
25. Temporal Docs, *Namespace*：https://docs.temporal.io/namespaces
26. GitHub Docs, *Managing your personal access tokens*：https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
27. GitHub Docs, *OpenID Connect*：https://docs.github.com/en/actions/concepts/security/openid-connect
28. NATS Docs, *Security Deep Dive*：https://docs.nats.io/learn/security
29. GitLab Docs, *Merge request approval rules*：https://docs.gitlab.com/user/project/merge_requests/approvals/rules/
30. Zed Docs, *Channels*：https://zed.dev/docs/collaboration/channels
