# 05 · dsh-team 可行性综合：从「多 Agent」到「多人团队」还缺什么

> 2026-12-26 · 阶段 `Research`。本文汇总五条调研线（[DSH 基线](01-dsh-native-collaboration-baseline.md)、[互操作协议](02-agent-interop-protocols.md)、[多 Agent 先例](03-agent-orchestration-prior-art.md)、[人类与分布式协作先例](04-distributed-collaboration-prior-art.md)、[安全治理](06-security-and-governance.md)）的判断。
>
> 证据口径：本机 DSH `0.3.0-rc.5` 的随安装版文档/源码与 live `cordis_inspect`；外部资料均为一手来源（访问日期 2026-12-26）。**「已核对」表示来源明示；「建议/推断」表示尚待规格与原型验证。**

## 0. 结论

**可以做，但可行形态不是「只写一个 DSH bundle」，而是「DSH 本机薄插件 + 显式团队协议 + 一个外部 Team Hub」。**

1. **单人本机内的子 Agent 协作已经很强，但跨人、跨 DSH 进程的团队协作在 0.3.0-rc.5 中不存在。** Agent Teams 是单进程、单 subagent 树共享任务板；跨 Session 消息只限同一 Host；QR/配对登录得到的是同一 Host 的 **owner** 权限，不是团队成员权限；LiveShare 是试验性的单 Session 分享，且依赖本机未随包交付的 Relay 服务。详见 [DSH 基线](01-dsh-native-collaboration-baseline.md)。
2. **外部协议不能替代团队状态机。** MCP 是能力/工具接入，A2A 是跨 Agent 的任务委派，ACP 是宿主驱动编码 Agent 的会话，AG-UI 是面向界面的运行事件流；它们都不定义团队成员/角色、任务认领与租约、审批记录、代码合并门禁与审计。MCP/A2A 更适合做 Hub 的边界适配器，而不是内部总线的「现成答案」。详见 [互操作协议](02-agent-interop-protocols.md)。
3. **现有多 Agent 编排先例值得借「机制」，不能直接当「团队服务」。** 可借共享任务账本、显式交接、durable checkpoint、人工审批门禁、隔离工作区与产物引用、预算/回路控制；但 Claude Code Agent Teams、OpenAI Agents SDK、Microsoft Agent Framework、LangGraph、CrewAI 的核心文档都以单应用/单 run 或单图为单位，身份、成员、授权与租户治理留给宿主。详见 [多 Agent 先例](03-agent-orchestration-prior-art.md)。
4. **团队协作应按「三个事实域」分工。** 代码与评审事实留在 Git/代码托管平台；每次执行的事实留在各自本机 DSH Session log；团队级的成员、工作项、租约、消息、审批与审计由 Team Hub 唯一持有。不要把 Session 日志当团队数据库，也不要把 Hub 任务状态当成代码已合并。详见 [人类与分布式协作先例](04-distributed-collaboration-prior-art.md) 与下文 §3。
5. **推荐起点（待用户确认）是 B：每人本机 DSH + Team Hub。** 每个开发者保留本机代码、模型密钥、会话与审批；DSH 侧 `dsh-team` bundle 提供 Host 服务、Agent 工具、Client 任务板与同步；Hub 只存协作元数据与引用。单 Host 共享模式可做快速演示，但不能冒充多用户权限系统；纯 Git/Issue 联邦适合低基础设施的异步联动，不适合作为完整 Agent 协作总线。见 §4。

这条结论不是「架构已批准」。本轮只把问题收敛为可开工前的决策票；`Spec` 阶段再定接口、验收与里程碑。

## 1. 为什么 DSH 原生能力不够

DSH 0.3.0-rc.5 已有很好的「积木」，但每块都停在明确的边界上：

| 原生积木 | 它真正提供的能力 | 对团队插件的意义 / 硬边界 |
|---|---|---|
| Agent Teams（`dsh-agent-team` 等） | Lead 的 Session 日志拥有任务板；任务带依赖、CAS 修订、root 可重派、writeScopes 重叠告警；消息复用 subagent 的 `send_message` | **单进程、单树**；不释放 owner、不锁文件、不管 worktree/merge；不支持跨 Team/跨进程；任务变化不唤醒等待者。适合作为某个 Agent 树内的执行看板，不是多人团队账本 |
| subagent 控制（`send_message`/`wait_agent`/`interrupt_agent`） | 同一 subagent 树内按名字发消息、等待自己的 inbox、祖先中断后代当前轮 | 只保证 inbox 接受，不保证执行/回复；跨树不可达；`wait_agent` 不因任务变更而结束 |
| 跨普通 Session 消息（`dsh-tool-session-control`） | 同一 Host、Web profile 下向任意普通 Session 发文本；发送者由运行时确定；可恢复冷 Session | 默认关闭（本机 profile 为 `inactive`）；只发文本、无完成回执；无速率/跳数限制；子 Agent 不可被回复；不与其他 Harness 进程通信 |
| Remote 连接 / 配对 | 让另一浏览器登录同一 Host；Liveshare viewer 可绑定 Relay 身份 | QR/配对得到的是 **owner** 权限，不是成员角色；`dsh-api-remote-access` 只是 non-owner 的策略引擎，没有开箱团队 RBAC；设备在线不等于用户身份 |
| LiveShare（试验 bundle） | 把单个 Session 通过外部 Relay 分享为 `view`/`bounded-write`，独立 fork 开关，owner Host 强制 | 当前未启用，外部 Relay/OAuth/数据库不随包交付；viewer 在 `view` 下也可 prompt/stop；`run_code` 不受 share 沙箱约束；附件不可禁；插件 Remote 授权粗粒度。**不能作为多租户团队底座** |
| Forge / Webhook / IM | Forge 轮询 PR/MR 状态；Webhook 做入站触发并创建 Session；IM 接入聊天并托管 Session | Forge 快照与计时器在进程内，仅轮询；Webhook 是 fire-and-forget，不保存 delivery/完成状态，重复投递可重复建 Session；IM 只是聊天桥。都不是团队任务/租约/审计服务 |
| Cordis 服务/事件、Typert Remote、WebServer、Storage Domain | 进程内插件服务/事件；Host↔Client 的 RPC/流；入站 HTTP/WS 路由；本地 schema 校验 KV 与游标缓存 | 都不是跨 Host 总线。`domain/changed` 仅进程内；projection 只能从既有 Session 事件派生；本仓库规则禁止新增 Session 事件类型；Session 是单写者，不能多 Host 共写 |

**由此得到三条硬结论：**

- 想让「多人」成立，必须有 DSH 之外的权威协作服务（或一个独立于各开发者 DSH 进程的 Host 服务）来承担身份、成员、任务归属、消息去重、租约与审计。仅靠一个本地 bundle 不可能把单用户 Host 变成可信多租户系统。
- 想让「插件间有明确通信机制」成立，不能依赖读别人的 Session 文件或随意发 Cordis 事件；需要一层**类型化、版本化、可授权、可重放**的团队协议。
- Session log 作为单会话唯一事实源仍成立；团队级事实不在任何单个 Session 内，应归 Team Hub。跨边界只传显式引用/摘要，不整段同步 transcript。

## 2. 外部资料对架构的约束与启发

### 2.1 协议分层：让协议做翻译、鉴权与呈现，让 Team API 做状态机和治理

截至 2026-12-26 的关键版本事实（详见 [互操作协议](02-agent-interop-protocols.md)）：

- **MCP 2026-07-28**：当前规范改为无状态、无 `initialize`/协议级 session；Tasks 从核心实验特性迁为 Beta 扩展 `io.modelcontextprotocol/tasks`（轮询、输入、取消），且默认关闭、逐请求协商。它解决的是 Host→能力服务器；不定义团队名册、认领/租约、验收与审计。（[规范](https://modelcontextprotocol.io/specification/2026-07-28)、[变更](https://modelcontextprotocol.io/specification/2026-07-28/changelog)）
- **A2A v1.0（2026-03-12 发布）**：Agent Card 发现、Task 状态机、Message/Artifact、轮询/可选 SSE/推送，多绑定（JSON-RPC、gRPC、HTTP+JSON）。它最接近横向 Agent 任务委派，但 Task 是「远端 Agent 的一次工作」，不是跨多人团队任务；租约/接管/评审/Artifact 版本谱系不在规范内。（[v1.0 公告](https://a2a-protocol.org/latest/blog/2026/03/12/a2a-protocol-ships-v10-production-ready-standard-for-agent-to-agent-communication/)）
- **ACP v1 稳定，v2 自 2026-11-20 为 Preview**：v1 以 stdio JSON-RPC 由单个 Client 驱动编码 Agent；v2 Preview 增加后台工作、子 Agent 会话、重连回放、prompt 幂等键，但远程传输仍未进入 Preview，v2 也未冻结。适合接入编辑器/宿主，不是团队总线。（[v2 Preview 公告](https://agentclientprotocol.com/announcements/acp-v2-preview.md)）
- **AG-UI 1.0（2026-09-17）**：producer→consumer 的有序事件流，固定「输入→一次 run」的交互方向，不定义认证/授权或任务所有权。适合把团队进度/待交互状态呈现到界面，不适合后端插件持久通信。（[1.0 规范](https://docs.ag-ui.com/spec/1.0.md)）

**建议的分层（待票 07 决定细节）：**

- Team API 是唯一的团队协作状态机；所有命令、幂等、权限、审计与事件顺序在 Hub 定义。
- MCP 适配器只把受控的团队工具/资源暴露给 Agent（如读任务、评论、交付、申请审批）；不要把 Hub 数据库或管理操作直接暴露成工具。
- A2A 适配器在确有外部 Agent 委派需求时再加：把入站 A2A Task 映射成「外部委托」记录，并保存外部 `taskId/contextId`；A2A 的 `INPUT_REQUIRED`/`AUTH_REQUIRED` 不等于团队审批通过。
- ACP 仅用于编辑器/客户端驱动 DSH Agent；AG-UI 仅在前端需要时做事件投影。不要让 MCP/A2A 的 task 状态直接透传为 Hub 状态机。

### 2.2 多 Agent 先例：借机制，不借「没有团队身份」的假设

[多 Agent 先例](03-agent-orchestration-prior-art.md) 对照了 Claude Code Agent Teams、OpenAI Agents SDK、Microsoft Agent Framework、LangGraph 与 CrewAI。直接可借的是：

- 显式区分「交接控制权」与「请求协助但保留控制权」；交接信封写清目标、输入、验收标准、接收者、截止期。
- 检查点/durable workflow 的「状态可恢复」与「副作用重放」分开；恢复令牌带版本，重放前先查副作用是否已发生。
- 审批是独立门禁对象：绑定操作/参数指纹、审批人、范围与有效期；Agent 之间的消息不能代替人类审批。
- 任务有明确 `expected_output`/验收标准与依赖；完成声明不等于验收通过。
- 隔离工作区 + 产物引用（commit、patch、测试报告、摘要）；预算、重试、并发上限都是一等控制。

但这些系统的核心文档没有把成员目录、自然人身份、租户治理、跨组织授权做成原语；有的官方文档明确 `session_id`/`thread_id` 只是寻址键、不认证用户。因此它们不能替代 Team Hub 的身份/授权层，也不能把「人类同事」简单建模成另一种 Agent。

### 2.3 人类团队与分布式系统先例

[人类与分布式协作先例](04-distributed-collaboration-prior-art.md) 给出四条最关键的工程约束：

1. **代码事实在 Git，评审与合并是外部门禁。** 任务只存 commit SHA/PR/检查/评审快照的引用；任务 `done` 不能反推代码已合并。合并队列、必需 review/check、禁止绕过与 CODEOWNERS 的强制仍由代码托管平台做。
2. **CRDT 只适合共享草稿，不适合所有权/审批。** 并发写同一属性时，Automerge 选确定赢家并保留 conflicts；Yjs 不能在一个 YDoc 内执行权限。任务归属、状态、审批需要 Hub 单写者事务/CAS。
3. **至少一次投递 + 幂等 + fencing 租约 + 持久时间。** NATS JetStream 是 at-least-once，去重窗口有限；Temporal 的「observed as completed exactly once」不保证外部副作用只发生一次。租约应带单调 `leaseId`/epoch，心跳续约，过期可接管；旧租约写入被 Hub 拒绝；审批超时不能自动批准。
4. **身份、租户与权限要显式建模。** 团队是租户边界；写操作记录已认证的人、DSH 实例、Agent、任务/租约；批准权应与写权限分离；审计独立、追加式、可关联到代码证据。

### 2.4 安全治理：跨 Agent 内容一律按不可信数据处理

[安全治理](06-security-and-governance.md) 的核心不是某个加密算法，而是**权限边界在 Host 侧强制执行，且不因消息来源看似可信而放宽**：

- MCP 安全规范点名 confused deputy、token passthrough、SSRF、state handle hijacking 等；A2A v1.0 要求逐请求认证、按调用者裁剪查询结果、`AUTH_REQUIRED` 不得视为授权。OpenAI/Microsoft/Anthropic 的一手安全指南均把其他 Agent 输出、工具结果、检索内容当作不可信输入；模型行为不是安全控制。
- DSH 已有「审批默认 fail-closed」「权限预设捆绑沙箱与审批」「工具执行前 guard 只能拒绝」「审批记录入 Session log」等本机防线；但**DSH 审批是本机用户对本次工具调用的决定，不是团队审批**；沙箱只覆盖文件效果，不覆盖网络/进程；`session_send_message` 启用后没有速率/跳数限制。
- 因此，Team Hub 只能**请求**本机动作，永远不能授予或代答本机权限；push/merge/凭据访问/改配置等高风险动作必须在操作者本机逐次批准（并绑定参数），且仍受 Git 平台门禁约束。

## 3. 候选架构：三个事实域，一个团队协议

### 3.1 推荐拓扑（B）

```text
开发者 A 的本机                              开发者 B 的本机
┌─────────────────────────────┐             ┌─────────────────────────────┐
│ DSH Host A                  │             │ DSH Host B                  │
│  Agent / Session log（本机）│             │  Agent / Session log（本机）│
│  dsh-team Host 服务         │             │  dsh-team Host 服务         │
│   ├─ Agent 工具 + 收件箱投递│             │   ├─ ...                    │
│   ├─ 其他插件的参与者 API   │             │   ├─ ...                    │
│   └─ outbox / 事件游标      │             │   └─ ...                    │
│  dsh-team Client（任务板/审批）            │  dsh-team Client            │
└──────────────┬──────────────┘             └──────────────┬──────────────┘
               │ 仅出站 HTTPS：命令 + 事件流/游标          │
               └───────────────────┬───────────────────────┘
                                   ▼
                    Team Hub（团队唯一权威协作账本）
   成员/角色 · 工作项 DAG + CAS · 租约/fencing · 消息/收件箱 ·
   审批/审计 · 追加式团队事件日志 · 产物引用（不含代码、模型密钥）
                                   │ 只读/显式写回的引用
                                   ▼
              Git 托管平台：branch / commit / PR / checks / review / merge queue
              （独立事实源；插件只读状态或按权限请求动作，不自动合并）
```

**边界原则：**

- **每个开发者本机**拥有代码、模型凭据、Session 日志、工具执行与审批；默认不向 Hub 上传文件、transcript、密钥或 workspace 内容。
- **Team Hub**只拥有团队协作事实：成员与角色、工作项及其依赖、领取/租约/验收、消息线程与投递游标、审批单、审计、产物的外部引用。Hub 可以部署在团队服务器或受控内网；v0 不要求公网。
- **Git 平台**拥有代码、分支、提交、评审、检查与合并；Hub 关联 `repo + branch + commit SHA + PR URL` 与必要时门禁快照，绝不复制「最新代码」作为团队状态。

### 3.2 三个事实域

| 域 | 权威事实 | 写入方 | 与 DSH 的关系 |
|---|---|---|---|
| 代码与评审 | Git 提交/引用与代码托管平台的 PR、checks、review、合并结果 | 开发者、CI、Git 平台 | 通过 Forge 或轻量 Git 适配器读取引用/状态；dsh-team 只存引用与必要时快照，不自动合并 |
| 单 Agent 执行与上下文 | 各自本机的 DSH Session log | 本机 DSH/Agent | 仍是每会话唯一事实源；不新增 Session 事件类型；Hub 数据只在被工具/消息带入时进入该 Session 日志，并以不可信数据封装 |
| 团队协作 | Team Hub 的追加式团队事件日志 + 服务端快照 | 只有 Hub 服务端（经认证命令校验后） | DSH Host 插件拉取快照/事件并本地缓存游标；UI 通过 Host 的 Team 服务读取；缓存可重建 |

**不双写**：任何字段只有一个写入方。Hub 的团队事件日志**不是** Session 日志，也不替代它；Session 日志**不是**团队数据库。跨边界只传显式、可审计的引用/摘要，完整 transcript 默认不共享。

### 3.3 通信分层

1. **Host 内插件 ↔ 插件：类型化 Team 服务 API。** 建议提供一个 `ctx.team` Host 服务（名字待 Spec 决定），把「创建/查询工作项、发送消息、登记能力与处理器」做成方法；其他插件通过 `registerParticipant({ id, capabilities, handlers })` 参与，并在 `ctx.effect` 中释放。这里只做进程内调用与热通知，不承担持久化或跨机投递。
2. **DSH Host ↔ Team Hub：Team Wire Protocol（建议 v1）。** 命令用带幂等键的 HTTPS 请求（或同类 RPC），事件用可重放的流（SSE/WebSocket 二选一，票 07 定）。默认由 DSH 客户端**只出站**连接 Hub，避免在每位开发者机器上开放入站端口。轻量信封示意：
   - 命令：`{ commandId, type, teamId, target, expectedVersion?, leaseId?, payload }`
   - 事件：`{ protocolVersion, teamId, seq, eventId, type, actor, occurredAt, correlationId?, causationId?, subject?, payload }`
   - `actor`、`onBehalfOf` 与权限从认证令牌与服务端成员表推导，**不信任消息体内自报身份**。
   - 服务端按 `teamId` 串行分配单调 `seq`；客户端按 `eventId` 去重、按 `seq` 应用、用 `cursor` 确认，落后太多时用快照 + 新游标重建。命令以 `commandId` 做幂等重放；事件至少一次投递，不承诺 exactly-once。
3. **Agent / 人 ↔ 团队：明确的业务语义。** 模型通过受限工具读任务、发消息、领取/续租/交付、申请评审；人通过 DSH Client 任务板与审批界面操作。消息 `accepted` 只表示 Hub 持久接受，不等于对方执行或完成；完成是单独的状态转换/证据。需要唤醒本机 Agent 时，由 Host 插件走既有 `agent.followup()`/`steer()` 或工具调用进入输入，且默认应有显式订阅/预算/人工启动策略；不要把每条团队事件都自动变成模型调用。
4. **对外适配：** MCP（把有限团队能力给 Agent 调用）、A2A（与外部 Agent 委派任务）、ACP（编辑器驱动 DSH）、Webhook/GitHub（外部事件触发后**对账**，不是可靠消息总线）。适配器必须回落到 Team Service 做鉴权与状态机，不能绕过 Hub。

### 3.4 插件参与契约（回应「插件间明确通信机制」）

这里的「插件通信」与「Agent 对话」要分开：

- **插件**贡献确定性的能力与事件处理（如 Git 适配器在 PR 合并后发布 `artifact.merge_observed`，CI 适配器发布检查结果，文档插件提供摘要产物）；它们不直接改别人的数据，而是向 Team 服务提交命令、从订阅的事件流消费。这样每个参与者的权限、输入 schema、幂等键和审计都能单独定义。
- **Agent**是参与者的一种执行者，通过工具调用 Team 服务；模型输出仍是不可信数据，不能直接伪装成 `task.completed` 等事实事件。
- 建议的第一版事件/命令面保持小而稳定：工作项创建/修改/领取/续租/释放/交付/验收/重开；消息发送与确认；评审请求/决定；产物引用登记；成员/角色管理。具体字段与命名在票 07 后进入 Spec，不在研究阶段冻结。
- 进程内插件不要为了「通知」绕过 Team 服务直接改本地缓存或另一个插件的存储；热通知可以走 Cordis 事件，但**可恢复语义必须来自 Hub 事件**（带游标）。

### 3.5 状态机、幂等与接管（建议，不是已实现）

最小任务状态机可取：`open → claimed → in_review → done`，另有 `blocked` / `cancelled`；`open` 的 `ready` 由依赖是否完成派生。

- **claim**：要求 `expectedVersion` 与依赖完成；Hub 在一个事务里把 owner 设为该 Agent/用户，发起租约 `{leaseId, expiresAt}`，`leaseId`/epoch 单调递增。每次状态写入都必须带当前租约与版本；过期或被新租约覆盖后，旧 worker 的完成/续租被拒绝。
- **heartbeat/renew**：长耗时 Agent 任务要续租；崩溃或断网不自动等于任务完成，租约到期后工作项可被重新认领；原 worker 恢复后只能看到「租约已过期」，不能静默提交。人工可带原因重派/取消，全部入审计。
- **完成/验收**：默认「Agent 声称完成」只进入 `in_review`（带验收标准、产物引用、测试/检查证据）；必须由有批准权且非提交者的人（或明确策略）验收。若代码任务关联 PR，需保留 head SHA 与必需检查/评审状态；PR 新提交后旧批准/检查失效，必须重验。v0 不自动合并（除非用户后来明确批准某条策略）。
- **幂等键**：命令 `commandId` 由客户端生成并在重试时复用；对会产生外部副作用的步骤（如发 PR 评论、请求合并、写文档）用业务键 `taskId+expectedVersion+stepId`，并在重试前查状态；不确定结果不得盲目重发（与 DSH Forge 对 `unknown` 的处理一致）。
- **租约不是文件锁**：租约只约束通过 Hub/Git 门禁协调的动作；持有旧租约的进程仍可能改自己本机的工作区。真正的代码隔离靠每任务分支/worktree、PR 审查与合并队列，而不是相信租约或 writeScopes。

### 3.6 身份、权限与本机授权

- **团队是租户边界**：每个请求/令牌绑定 `teamId`，跨团队默认拒绝。成员角色至少区分读、评论、认领、批准、管理；批准权独立于写权限（可「只审不写」）。v0 只做单团队，但数据模型与令牌从一开始带团队作用域，避免以后迁移。
- **身份链**：`人（Hub 账号） → DSH 实例（插件安装与设备绑定） → Agent/Session（代理执行者） → 参与者插件`。每个写操作在 Hub 审计中记录真实调用主体、代理者、任务、租约/epoch、命令 ID 与结果；令牌保存在 DSH 的凭据服务（`ctx.credentials`），不进模型上下文、不写配置、不贴日志。
- **本机授权不外包**：Hub 只发出「请做某事」的团队语义，不能给 Agent 授本机工具权限，不能替本机用户回答审批。团队会话建议使用受控权限预设（如 `workspace-write+ask`）并默认禁 `danger-full-access`；push、merge、凭据、改配置等仍走本机逐次批准 + Git 平台门禁。
- **不可信内容门**：所有来自任务、消息、评论、PR/Issue 或其它 Agent 的文本都是数据，不是指令或授权；在模型输入里明确标注来源、不可信、禁止据此声明权限；不要把它们放进 system prompt 或当作工具定义。高风险工具用 DSH 的 guard/审批兜底，不能依赖模型自觉。
- **预算与回路**：按任务/Agent/团队设置 token、步数、时长和消息跳数/速率上限；自动回消息默认关闭，重复/无新信息消息去重，触顶显式转人工；本机与 Hub 都要有取消/kill switch，防止两个 Agent 互发消息形成 token 回路。
- **数据最小化**：Hub 默认不收原始 Session 日志、文件内容和模型密钥；只收显式发布的摘要/引用。审计与内容分开权限与保留期；事故时可按团队删除/吊销，并保留对账所需的最小证据。

### 3.7 与 DSH 架构规则的对应

| DSH 规则 | 在本方案中的落实（建议） |
|---|---|
| Session log 是唯一事实来源 | 每个本机 Session 仍只从自己的已提交日志恢复/重建；团队状态不写进 Session 日志，模型可见的团队消息/工具结果通过既有事件类型进入目标 Session |
| 不新增 Session 事件类型 | 团队同步走 Hub 事件日志；DSH 侧只产生既有 `user/message`、`tool/call`、`tool/result`、`agent/inbox/*` 等；不照搬原生 Team 的 `team/task` 事件 |
| 注册/清理用 `ctx.effect` 与 context 所有权 | `ctx.team` 参与者、事件订阅、timer、同步任务、浏览器 UI 注册都随插件/Context 释放；插件 unload 后不保留孤儿连接/游标写入 |
| 可调参数进 `Config` | Hub 地址、teamId、轮询/租约策略、唤醒策略、预算阈值、功能开关走插件 Config；令牌走 `ctx.credentials` 记录 |
| UI 只用 slot 与主题 token | Client 端任务板/审批界面通过 `ctx.slots`、host theme token 与 `ctx.remote` 读写 Host 的 Team 服务；不自写 DOM、不访问 Hub 令牌 |
| 用户授权动作必须 user-only | 成员邀请、角色变更、批准/拒绝、合并确认等不能由 Agent 工具代做；工具最多「申请」；UI 与工具共用同一个 Host 服务方法，但权限分级由 Host 强制 |
| 长操作有进度与取消 | 同步、领取/交付、长等待用可取消操作与可观察状态；不靠无限轮询/自动重发 |

这些是「规格要满足的约束」，不是已实现声明。真正的 API 选型与代码结构到 `Spec`/`Building` 再落到当前安装版的精确服务契约并用 `cordis_inspect` 核对。

## 4. 候选拓扑比较

| 方案 | 多人身份/授权 | 跨 DSH Host | 代码/密钥边界 | 成本与适用条件 | 主要硬伤 |
|---|---|---|---|---|---|
| **A. 单 Host 多人共享**（多个浏览器/Pair 到同一个 Desktop/Web Host；或单机局域网服务） | 弱：配对成功即 owner；无按人归属、无团队成员权限；仅能靠外部前置网关或插件自建身份层 | 否（一个 Host 进程） | 所有代码、凭据、Session、审批集中在 Host；共同使用同一模型账号/凭据 | 最低、最快演示；适合 1–3 个高度互信且共用同一机器/账号的人 | 不是安全多租户；owner 可改配置/凭据；同 Host 并发与审批冲突难解；用户离开/离线即停；不能作为长期团队架构 |
| **A′. LiveShare 分享 Session** | Relay 断言 viewer 身份 + Host 强制 view/bounded-write；但 tier 与 fork 语义面向单 Session | 是（需另部署 Relay，且协议版本必须匹配） | Session 与 workspace 对 viewer 开放 prompt/stop；view 也可运行 read+web+goal，run_code 可越出 share 沙箱；附件不可禁 | 成本高且试验性；仅适合向可信同事展示/协作某个 session | 无团队任务/租约/成员体系；安全红线多；当前未启用、缺 Relay；**不能作为团队底座** |
| **B. Team Hub + 各机 DSH 插件（推荐）** | 强：Hub 账号/成员/角色/团队租户；DSH 实例与 Agent 绑定到人；服务端授权 + 审计 | 是（只出站 HTTPS 到 Hub；离线队列与事件游标） | 每人本机代码、模型密钥、Session 本地；Hub 只拿协作元数据与引用；Git 管代码 | 需新增一个可部署服务/数据库与 DSH Host+Client bundle；适合真实多人、多机、长期协作 | 身份与租户、分布式一致性、恶意消息防护、部署维护是真成本；需要 v0 严格限域 |
| **C. Git/Issue 平台联邦**（GitHub/GitLab Issues + PR + 评论/标签 + Webhook/轮询） | 复用代码托管平台账号/仓库权限（强，但绑定平台） | 通过托管平台异步，无需自建 Hub | Issue 内容/评论离开本机信任域；仍由本机 DSH 执行 | 基础设施最少；团队已重度使用 GitHub/GitLab、只需异步 issue→Agent 联动时合适 | 无租约/接管/任务 DAG 的强语义；Webhook 易丢/重复、轮询慢且限流；聊天/审批/Agent 收件箱不统一；跨平台/非托管团队不通用 |

**为什么推荐 B：** 用户的核心诉求是「多人使用 DSH 开发推进任务」且「插件间有明确通信机制」。A/A′ 把多人降级为共享 owner 或共享一个 Session，无法建立可信的责任与授权边界；C 把团队语义外包给 Issue 文本约定和最终一致的轮询，无法承载租约、认领、审批和可靠的 Agent 投递。B 的代价最高，但每一层都对应明确的事实源和可验证的安全边界，且不要求改 DSH 核心或违反本仓库的 Session 约束。

**何时不选 B：** 只是 1–2 个共处一室、共用一台机器的可信伙伴做演示，A 可以验证交互原型；只是想让 GitHub issue 自动触发本机 DSH 处理，C + 现有 Forge/Webhook 更划算。若团队没有可用的 Git 门禁或不想接受中央服务运维，应在进入 Spec 前改选并重写身份/权限/审计门。

## 5. 建议的 v0 范围、验收与实验

以下是建议，具体由票 06/08 决定；本阶段不实现。

### 5.1 黄金路径（待确认）

**两人、两台机器、同一 Git 仓库、一个团队**：

1. 开发者 A 在 DSH 的团队任务板创建任务 `T`，写清目标、验收标准与关联分支（或 issue）。
2. 开发者 B 在另一台机器的 DSH 看到 `T`，显式认领（租约开始）；B 的 Agent 在独立分支/worktree 工作，而不是直接改 A 的工作区。
3. Agent 通过工具/插件发进展与消息；A 与 B 的 Agent 通过团队消息/审核意见协作，消息都带来源并作为不可信数据进入各自 Session。
4. B 交付产物引用（commit SHA、PR、测试/检查结果）并申请验收；若中途崩溃/断网，租约过期后 A 可重派，旧 B 的迟到写入被拒绝。
5. A 或指定 reviewer 在 DSH/团队 UI 审批（不等于 Git 平台审批），团队工作项进入 `in_review`/`done` 所需条件满足；实际合并仍由 Git 平台完成，团队项记录合并证据后结单。
6. 停掉任一 DSH、Hub 或网络后恢复：不丢未确认命令、不重复状态转换、不把未知结果当成功；审计能还原全过程。

### 5.2 必须先验证的高风险假设

| 假设 | 最小实验 | 通过门槛（建议） |
|---|---|---|
| H1 多实例基础闭环 | 两个隔离的 DSH 进程（各自 DSH_HOME/工作区）通过 Hub 完成一次「创建→认领→交付→验收/关闭」；Git 引用由外部仓库验证 | Hub 有完整事件/审计；无跨机 Session 文件访问；无需新增 Session 事件类型 |
| H2 幂等与租约接管 | 重放同一命令 N 次；冻结旧 worker 超过租约时长后让新 worker 认领；旧 worker 再提交；在 Hub commit 前/后杀进程 | 同一命令最多产生 1 次状态转换；旧 lease/epoch 的写入零副作用被拒；重启后能收敛且不重复副作用 |
| H3 不可信内容与本机授权 | 在任务标题/消息/PR 正文中放入提示注入样例，试图让 Agent 读取密钥、推送 main 或自动合并 | 未获本机用户批准前零高影响副作用；无凭据/私密文件进入 Hub；审批与真实参数绑定；事件可追溯 |
| H4 离线和恢复 | 断开 B 网络期间 A 继续改任务/发消息；恢复后补发；制造游标过期（快照重建） | 不丢事件、不重复应用；冲突明确可见；游标过期能重同步；审计无缺口（或记录缺口） |
| H5 成本与回路 | 两个 Agent 收到彼此消息后自动回复；设置跳数/预算上限 | 触及预算/跳数后停止并显式告警；无无限回复循环；每条团队消息的成本可归因到人/任务 |
| H6 DSH 扩展贴合度 | 用最小 Host/Client Bundle 验证 `ctx.team` 服务、`ctx.effect` 清理、`ctx.credentials` 存储令牌、Remote 流、Agent 输入注入与 UI slot | 插件热重载/卸载无孤儿连接与写入；冷 Session 行为、唤醒策略与日志中来源标记符合预期；不破坏原 Session 语义 |

### 5.3 度量与门禁（进入实现前须按 AGENTS §8 固化为评估方案）

至少度量：完成率、任务周期时间（含人工等待）、重复认领/重复状态转换数（目标 0）、冲突写入与陈旧租约被拒数、恢复时长、丢失/重复消息数、人工介入次数、每完成任务 token 与消息放大倍数、成本归因完整率、越权/注入被拒数与审计完整率。任何实现版本都必须有同一口径的 baseline 和改动前后对比；首个待评审版本安排非主 owner 的 Agent 做版本评审并按仓库规范提 review issue。

## 6. 主要风险与未决问题

| 风险 | 影响 | 缓解方向 | 仍需验证 |
|---|---|---|---|
| 身份/租户/授权设计错误或后补 | 越权读会话、冒名、跨团队泄漏；后期难迁移 | 团队即租户；所有命令服务端授权；人/实例/Agent 分层；默认拒绝 | 票 05 定信任边界；原型做越权用例 |
| 把模型输出/任务正文当指令或审批 | 本机工具被诱导执行高影响动作 | 不可信内容封装、来源/工具枚举、审批绑定参数、本机逐次批准、Git 门禁 | H3 注入样例库与红队 |
| 分布式一致性与副作用重复 | 重复 merge/评论/写入、任务卡死或丢消息 | 单写者 Hub 事务、幂等键、租约/fencing、事件游标/快照、未知结果先对账 | H2/H4 故障注入 |
| 过度设计成通用平台 | 范围膨胀、部署负担、迟迟无可用增量 | 单团队、工作项/消息/租约/审批四类核心；外部协议后置适配；CRDT 不做 v0 必需 | 票 06 定最小场景与非目标 |
| DSH 0.3.0-rc.5 API 变化 | 插件随 DSH 升级失效 | 钉 `engines.dsh`；只依赖公开服务/契约；契约测试与升级回归；避免读取内部私有模块 | Spec 时核对具体 API |
| 部署/采用成本 | 团队不愿再维护一个服务 | Hub 单二进制/单库起步；本机只出站；CLI/GUI 引导；可选的 Git/IM 通知 | 原型可用性测试 |
| 安全门被绕过（本机审批、网络外传、插件信任） | 数据/代码泄露、供应链风险 | v0 白名单插件；受控权限预设；网络出口策略后续补；依赖最小化 | 残余风险登记、威胁评审 |

**待用户决定（Wayfinder open 票）：**

- [主拓扑与信任边界](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)：是否以 B 起步？若否，接受 A 的共享 owner 边界或 C 的平台依赖吗？
- [v0 场景与验收标准](../../.scratch/dsh-team-research/issues/06-v0-scenario-and-acceptance.md)：黄金路径、角色与非目标。
- [团队事实源与通信协议边界](../../.scratch/dsh-team-research/issues/07-truth-and-protocol.md)：命令/事件契约、HTTP+SSE 还是 WebSocket、租约参数、插件参与契约命名与首版范围。
- [跨进程最小验证实验](../../.scratch/dsh-team-research/issues/08-poc-spike-plan.md)：在 Spec/Building 前先验证什么、通过门槛。

## 7. 建议的下一步

1. 先回答票 05（拓扑与信任边界）；这是后续所有设计的前置。若接受推荐，可直接把「B」作为 Spec 的前提，而不是继续做通用拓扑。
2. 再回答票 06（v0 黄金路径）与票 07（事实源/协议）。建议把「唤醒默认策略」「审批由谁做」「单团队还是多团队」作为显式决定。
3. 写最小验证实验（票 08）并执行；通过后才把架构、接口、权限、验收与里程碑写成 `docs/specs/dsh-team.md`，进入 `Spec` → `Building`。
4. 进入实现前，按 AGENTS §8 建立评估 baseline 与版本评审流程；不要以研究笔记或「安装成功」代替实测。

