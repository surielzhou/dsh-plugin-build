# DSH 原生协作能力基线（0.3.0-rc.5）

> 调研日期：2026-12-26。范围：本机 Desktop profile，只读核对（未安装/启用插件、未改 profile、未启动服务）。运行版由 `cordis_inspect Runtime.getVersion` 确认是 `0.3.0-rc.5`。
>
> 来源缩写：`PKG` = `/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai`；`DOC` = `PKG/dsh/docs`。`Service.listService` 是**生成的 API 目录**，不代表服务已挂载；是否运行以 live 的 `Config.listConfigs` 和 `Tool.listTools` 为准。

## 摘要

DSH 原生只覆盖**单 Host 的子 Agent 树**和**单 Session 的对外分享**。Agent Teams 有持久任务板与 CAS，但不做跨进程、成员授权或文件锁；子 Agent/跨 Session 消息只保证“入箱”，不保证执行或回复；Remote 二维码/配对是整台 Host 的 owner 权限，不是团队成员权限。Forge、Webhook、IM 分别解决 PR 状态、入站触发、聊天接入，均无通用团队任务/租约/权限模型。**推断：多人插件必须自建或接入外部权威服务，承担身份、任务归属、并发、消息可靠性与审计。**

## 1. Agent Teams、subagent 与跨 Session 消息

### Desktop 运行时核对

| 能力 | `Config.listConfigs` / `Tool.listTools` 观测 | 结论 |
|---|---|---|
| Agent Teams | live 行 `agent-team`/`tool-agent-team`=`schema`、`ui-agent-team`=`absent`（运行但无 Config，不是未加载）；`agent-team` 未配置 `defaultEnabled`（默认 `false`）。本 delegated session 的 `Tool.listTools` 有 `list_agents/wait_agent/send_message/subagent/subagent_fork`，无 `team_task_*`、`interrupt_agent` | 组件已挂载，Team 按 Session 默认关；UI 不是独立成员系统 |
| 跨普通 Session | `include:tool-session-control` 为 `inactive`，工具表无 `session_send_message` | 默认关闭，本 profile 不可用 |
| LiveShare | 262 个 live Loader 条目中无 `liveshare-*`；Service 目录中的 `liveshareShares` 只是静态 API | 未启用 |
| Forge | `forge`、`forge-github`、`forge-gitlab`、`forge-session`、`forge-panel` 均为 live 行；无 webhook/IM live 行 | Forge 已挂载；Webhook/IM 未挂载 |
| Remote / Device Hub | `remote-connection`、`device-hub` 为 `schema`，`remote-access` 为 `absent`（无 Config 运行）；`webhookRuntime`、`im` 仅见于静态 API 目录 | Remote/设备目录已挂载；不等于多用户账号体系 |

### Agent Teams 的契约

- **范围与持久性**：一个 root 及全部可达 continuable descendants 共享一块板；普通 Session fork 另起一棵树。任务/开关由 root 的 Session 日志拥有（`team/mode`、`team/task`），要求 `sessionPersistence`；`agentTeam` 只是投影。`team_task_*` 含 create/list/get/update。`PKG/dsh-agent-team/README.md:25–87,103–150`；`PKG/dsh-tool-agent-team/README.md:51–63`。
- **任务认领与依赖**：只有 `pending` 且全部依赖已完成的任务可 claim；否则 `TEAM_TASK_BLOCKED`，且先验 owner 权限。所有变更带 `expectedRevision` 做 CAS，过期报 `TEAM_TASK_STALE_REVISION`；root 可重派给自己或可达 descendant，其他成员只能自行 claim。删除保留 tombstone；`maxTasks=256` 仅计未删除任务；任务变化不唤醒 Agent。
- **写范围**：`writeScopes` 是 workspace 相对路径前缀，不能是绝对路径或含 `..`；只对重叠的 pending/in-progress 任务追加警告，**不阻止操作，也不是锁**。Bash、formatter、代码生成器及外部写者均可绕过。`PKG/dsh-agent-team/README.md:71–77,132–134,194–202`。
- **消息路径**：不另造团队消息工具；用标准 `list_agents`/`send_message`，由 subagent runtime 负责寻址、发送者归属和冷恢复。任务/Team 模式变化不结束 `wait_agent`、不写入收件箱，也不启动空闲 Agent。`PKG/dsh-agent-team/README.md:67–83,128–130`。
- **硬限制**：单进程、单树；无 worktree/远端成员/merge/文件锁；跨 Team 不能通信；仅祖先能中断后代；root 失效则无 active Team；**无自动释放 owner**（不活跃、中断、退出、失败均不释放）；历史 queued 消息不补投。默认深度 `1`、每树 `8` 个活跃子 Agent。`PKG/dsh-agent-team/README.md:187–202`；`PKG/dsh-subagent/README.md:49–59`。

### subagent 控制与普通 Session 控制的区别

- **`send_message` / `wait_agent` / `interrupt_agent`**：只限同一棵 subagent 树。目标是存活 root 或驻留 continuable 成员；运行中下一步收到 Steer，空闲则唤醒/恢复一轮，只恢复目标。成功仅返回收件箱的 `messageId`，不是回复或完成。`wait_agent` 只等调用者 next-step inbox，有未报告输入立即返回，不消费/不启动 Agent；新消息、完成通知、用户 steering 会唤醒，任务/状态变化不会，结果仅 `timedOut`。`interrupt_agent` 仅祖先可调，停止本地目标**当前轮**（保留队列、后代继续），返回“请求已接受”非“已停止”；外部执行永久停止。本 profile 无该工具。`PKG/dsh-tool-subagent-control/README.md:45–62,194–205`。
- **`session_send_message`（`dsh-tool-session-control`）**：仅 Web composition（`dsh-web-app`）且默认关闭；`headless/sdk/sdk-minimal/acp` 无此工具。可向**同一 Host** 的任意普通 Session 发消息，跨 Workspace/目录；运行中作 steer、空闲启动一轮、非活跃先恢复并保持驻留。发送者由运行上下文确定，不能冒名；`message_id` 只表示目标收件箱已接受，不代表运行/回复。只发文本、无附件；subagent 不可寻址，普通 Session 不能用它回复 subagent；无速率/跳数限制，自动互回可形成 token 循环；接收非幂等、结果不明不能自动重试；不与另一 Harness 进程通信。`PKG/dsh-tool-session-control/README.md:12,28–56,119–128`；`DOC/user/session-control.zh.md:25–68`。

## 2. LiveShare、Remote 与身份边界

### LiveShare（`dsh-experimental-liveshare`）

它把 owner 的一个 Session 通过外部 **Liveshare Relay** 提供给多个 viewer：viewer 用 owner 的 Web shell 界面，权限由 owner Host 强制。默认 Web profile 不包含；此次 live Config 无其条目，**当前未启用**。包内有 owner 侧网关/凭据/分享管理，**不含** Relay 服务、OAuth、数据库或部署；`liveshare-protocol` 只是线协议、身份约定和测试 mock 的库，明确说明单独交付。owner、viewer、Relay 必须同协议版本。`PKG/dsh-experimental-liveshare/README.md:12,28–76,115–136,161–180`；`PKG/dsh-experimental-liveshare-protocol/README.md:27–42,73–83`。

| 层级 | viewer 实际能做什么 | 关键限制 |
|---|---|---|
| `view` | **不是被动观看**：可向共享 Session 发 prompt、停止当前轮；读取/搜索、网页、技能、`run_code`；两 tier 均可管 goal、答问、上传附件、跟随 job（不能 kill） | viewer 发起的轮次套只读沙箱；owner 自己的轮次仍用原生工具和权限 |
| `write` | 在 `view` 基础上可 `edit`/`write` 共享 workspace 内文件 | `bash`、`pwsh`、`cua`、`plugin_manager`、`schedule_*` 等不授予；无终端预览或 `workspaceFiles/*` |

- **fork 独立开关**：不随 tier 改变；viewer 从已完成源前缀 fork，child 沿用相应只读/限写上限；停止 share 撤销其授权的 forks。记录过的请求用预留重放同一 child，但 child 已建、记录前中断时重试可能再 fork（非完全幂等）。
- **身份/Relay**：owner 从 Share 对话框填 Relay 地址，Relay 上 OAuth/PKCE 一次性登录后由 Host 保存 Relay 凭据；viewer 身份是 Relay 断言的三元组 `providerId:tenantId:subjectId`，Host 转成 `share-viewer` Peer 并绑定权限快照；未认证、撤权、过期、不可达均 fail closed。relay 审计由其自身持久保存。`PKG/dsh-experimental-liveshare/README.md:72–105,115–136`。
- **安全红线**：`run_code` 虽放行，但**程序不受 share 沙箱约束**，可读写共享 workspace 外文件（嵌套 `tools.*` 才检查）。可读 Session 的 viewer 就能上传附件，owner 无法关闭。可选插件 Remote 方法按 share 整组授权，无读写分级/方法沙箱/per-viewer 区分，信任插件代码。另有 symlink TOCTOU、`@` 候选泄漏全 Host Session、本地图片读取风险。`PKG/dsh-experimental-liveshare/README.md:92–105,159–180`。

### Remote connection、non-owner RBAC、Device Hub

- **QR / 配对**：已登录 owner 发起的二维码（一次性 256-bit 凭据）或 owner 批准的配对申请，最终兑换**同一 Host 的 Remote owner cookie**；README 明确“a signed-in browser has owner access”，经配对登录者也 owner 并可批准其他设备。不是只读访客/团队成员，也不隔离 Workspace。QR 默认 120s、cookie 30 天；配对请求只在进程内，重启/卸载丢失（已发 cookie 不自动撤销）。`PKG/dsh-client-remote-connection/README.md:12–49,57–69,91,155–160`。
- **`dsh-api-remote-access`**：只是 non-owner Peer 的**策略引擎**，owner 绕过。业务包须注册 principal/role/resource 绑定并 `invalidate`；资源彼此独立，无通用用户/团队角色，LiveShare 才注册 `share-viewer`。Gateway 检查每个资源，列表/快照依 `allows()`；精确 Fetch 路由绕过 Gateway，未声明规则对所有 non-owner 403；交互审批 non-owner 仍不可用。`PKG/dsh-api-remote-access/README.md:27–48,79–90`。
- **Device Hub**：维护设备身份、浏览器 presence/在线流、属性和 owner 可见目录；默认按浏览器 origin 的 IndexedDB 私钥识别设备，一登录一 Peer；支持设备级登出（逐个 issuer 撤销）。但**在线状态不等于用户身份**：设备可多人共用，一人也可多设备；Host UUID 随 Host 重启/Connection 重建改变，目录在内存、Hub 重载清历史，不能替代成员/角色/授权。`PKG/dsh-device-hub/README.md:12,28–48,116–130,225–258,268–272`。

## 3. Forge、Webhook、IM 能承担哪段

| 组件 | 触发/事实与持久性 | 对团队协作的边界 |
|---|---|---|
| Forge / forge-session | `ctx.forge` 统一 PR/MR 提供方与轮询；GitHub/GitLab 在 Host 用已登录 `gh`/`glab`。**仅轮询**，快照/计时器内存态、重启丢失；写操作按 `headSha` 防过期、不自动重试，`unknown` 需在托管侧核对。`forge-session` 从 `git push`/CLI 输出发现 PR，将 `plugin:forge-session/binding` 写入 Session 日志，fork 继承，子 Session **不汇总给父**；无模型工具。 | 只解决“PR 评审上下文/状态”，不是成员、任务或消息系统。`PKG/dsh-experimental-forge/README.md:28–65,106–111`；`PKG/dsh-experimental-forge-session/README.md:37–56,90–102`。 |
| Webhook / webhook-github | `ctx.webhookRuntime` 是**进程本地、fire-and-forget** 规则 runtime：`dispatch()` 启动规则后不等回调；唯一内建动作是规则返回非 null 时创建普通 Workspace-backed Session；**不保留 delivery 或完成状态**。`webhook-github` 是 `webServer+credentials` 的签名 HTTP 适配器（secret、body 上限）。 | 适合“外部事件→新建 Session”，无持久邮箱、去重、ack、重试或完成回写；`deliveryId` 只作数据，非 dedupe。可靠触发需外部幂等键/队列、对账并轮询 Session。无 live 行与包文件；以上依 DOC/静态 API。`DOC/capability-seams.zh.md:949`；`DOC/config-catalog.zh.md:6490–6509`。 |
| IM (`dsh-im`) | 文档/静态 `ctx.im` API：单进程 IM host，有**持久消息库、托管 Session、入站 `im/message` 分发、恢复轮询、发送回执**；模型用 `im_*` 显式读写，权限由 source 准入与 chat 读写决定。`im_send` 返回 `confirmed/failed/uncertain/partial`；**不确定发送不自动重复**；`operationId` 可记持久回执，`deliveredTo(key,deliveryId)` 查投递；输出默认不公开。 | 可做“聊天入口 + 通知/回执”，仍不是任务 DAG、认领/租约、成员角色或跨 Host 调度器。无 live 行、包文件缺失，精确去重/恢复顺序未实核。`DOC/config-catalog.zh.md:2701–2782`；`DOC/tool-catalog.zh.md:64–285`；`DOC/capability-seams.zh.md:822`。 |

## 4. 插件通信面与自有状态落点

| 扩展面 | 可以用来做什么 | 不能假设什么 |
|---|---|---|
| Cordis `ctx` 服务 / 事件 | 注册/消费类型化服务、`agent/*`/`session/event` 等事件与 waterfall，工具注册到 `ctx.tools`，清理由 `ctx.effect` 所有权保证 | 都是进程内；服务未挂载要可选处理。`domain/changed` 也只在本进程通知 |
| Typert Remote（RPC） | Host 服务 `extends TypertRemoteService` 并用 `@Remote`/`@RemoteScope` 暴露到 Client `ctx.remote`；有参数校验、取消、unary/stream/uplink、重连 | 是浏览器 Client↔Host，不是 Host↔Host。现有 Web/Desktop 还须在 `dsh-api-remotes` 构建期显式选入；non-owner 受 Remote Access 检查 |
| `ctx.webServer` 路由 | `register` 精确/前缀 HTTP、`registerUpgrade` WebSocket、资源响应、index 注入；可做外部 ingress | 默认 `required` 需 live Peer；`anonymous` 仍过 Connection 源检查；精确 Fetch 路由绕过 Gateway，需自建鉴权；不提供公网穿透/集群协调 |
| MCP client | 出站连接外部 MCP（stdio/Streamable HTTP），把 tools/resources 以 `mcp__server__tool` 注册进当前模型上下文，支持超时/取消/重连 | 这是“DSH 当 MCP 客户端”，不是把 DSH Session/团队 API 暴露为服务器的通用服务；结果依赖远端幂等，传输错误可能出现 unknown outcome |
| ACP / SDK server | `dsh-acp` 自动化 JSON-RPC stdio；`dsh-sdk-jsonrpc-server` 以 stdio 给外部控制器建/续 Session 并回传事件 | 都不是带认证的多租户网络服务器：ACP 无鉴权、仅标准自动化面；SDK 也是单进程 stdio。可作本机编排，不能直接当团队 Hub |

**状态放置：**

- **Session log**：append-only 唯一事实源；fork/恢复/导出均由其派生。持久化 `SessionHandle` 是唯一入口，写入须 `flush` 才保证崩溃后存活；一个 Session 只允许一个 live writer（进程内 claim + POSIX `flock`），第二写者报 `SessionAlreadyOwnedError`/`session/writer-held`。核心允许插件 declaration merging 扩展事件，但**本项目禁止新增 Session 事件类型**，不能照搬原生 Team 的 `team/task`。`DOC/architecture.zh.md:124–134`；`DOC/subsystems/persistence.zh.md:7–11,102–112`；`PKG/dsh-session-persistence-jsonl/README.md:170`。
- **Session projection**：对单 Session 已提交日志做纯同步 fold 的**派生视图**，可发 `summary`；checkpoint 只是缓存，重启可重放原日志验证。不是多 Session 聚合器，也不能造新事实；禁新增事件下只能折叠既有事件（工具调用/结果、消息等），语义/格式变化受限。适合“把既有事实做成 UI 读数”，不适合团队权威账本。`PKG/dsh-session-projection/README.md:12,32–58,100–108,170–176`。
- **Storage domain**：`ctx.storageDomain` 是 Host 侧 schema-validated KV，适合非 Session 的持久数据（share 元数据、游标、映射、缓存）；每 domain 一条写链、后端持久确认后 resolve，再发 `domain/changed`。限制：变化仅单进程可见；无跨表事务/二级索引/多段 key；内存是权威副本，未知持久结果须关闭重开；不能当多 Host 数据库。`PKG/dsh-storage-domain/README.md:32,69–90,128–148`。
- **外部服务**：任务认领 CAS、成员/权限、跨 Host 消息、租约、幂等去重、审计与离线恢复应由外部 DB/服务权威持有，DSH 插件做已认证适配器，本地只留缓存/游标（推断）。原生不保证多 Host 共写一个 Session 文件。

## 5. 硬边界与待实验

1. **Agent Teams ≠ 多人团队系统**：单进程、单树，任务板只有日志与 CAS；不释放 owner、不锁文件、无跨进程租约。最多作 Team 内部执行看板，不能独自承担跨机协作（推断）。
2. **消息只保证入箱**：`send_message` 的 `messageId`、`session_send_message` 的 `message_id` 都不代表执行、回复或完成；跨 Session 只限 Web 且同 Host，子 Agent 目标不可回复，无 hop/rate 限制，接收非幂等。可靠消息必须另建去重/游标/会话确认/重试协议。
3. **owner 权限不是成员角色**：QR/配对 = 整台 Host 的 owner；`dsh-api-remote-access` 只提供策略挂钩，没有开箱的团队 RBAC；Device Hub 只认设备/连接，不认“人”。多用户必须有外部身份映射与授权。
4. **LiveShare 是最近的多人 Session 原语，但不是安全多租户底座**：viewer 可 prompt/stop，`run_code` 越出共享沙箱、附件不可禁、插件 Remote 授权粗粒度且信任代码；还要另部署匹配 Relay。只应向可信同事、受控 Session 开放，先做安全实验（推断）。
5. **Forge/Webhook/IM 各管一段，拼不成完整团队协作**：Forge 只做代码托管状态且轮询易失；Webhook 无交付状态、fire-and-forget；IM 有持久入站/回执但只是聊天桥，未安装且不是任务/租约。三者不足以免去外部权威存储。
6. **Cordis/Remote/WebServer 不是跨 Host 总线**：Cordis 事件是进程内；Typert Remote 是 Client↔Host；WebServer 是入站边缘；MCP 是出站工具桥；ACP/SDK 是本地 stdio 自动化。插件间跨机通信需另定外部 API/队列与鉴权（推断）。
7. **不新增 Session 事件类型时，持久团队事实不能塞进日志**：日志单一写者且跨 Host 不支持；projection 只能派生；storage domain 只适合本地 sidecar。若坚持该约束，应把团队任务/消息/租约放外部服务或明确改成“不共享、不强一致”的本地缓存（推断）。
**仍未知/需实验**

- LiveShare 在真实 Relay 下的登录、ACL、撤权、多源/fork、插件端点与 `run_code` 缺口；本机无 Relay。
- Team 多客户端、root 归档/崩溃后的恢复与容量；能否作为插件内看板。
- Webhook/IM 最终投递语义：README/src 不在 ASAR，无法实测签名、去重、顺序、重启窗口与撤回；需对应版本包和运行环境。
- 无新增 Session 事件时如何落可审计团队事实：外部数据模型、与 Session 的关系、保留/清理及只读 projection 的 UI 面。
- 多 Host 共写 Session/writer-held 的官方支持程度未明；身份目录也缺失（DSH 账号、Remote owner、Device Hub 设备、IM 用户互不等同）。

## 来源

- 运行时证据：`cordis_inspect`（2026-12-26）`Runtime.getVersion`、`Config.listConfigs` 三页共 262 条与精确 name/entry 查询、`Tool.listTools`，以及 `Service.listService` 静态契约。Config 状态语义见 `PKG/dsh-cordis-host-runner/src/inspect-config.ts:11–18,30–39`（`absent`=运行但无 Config；`inactive`=disabled/未见 fiber）。
- Team/subagent：`PKG/dsh-agent-team/README.md:25–87,103–150,187–202`；`PKG/dsh-tool-agent-team/README.md:25–63,90–96,123–164`；`PKG/dsh-client-ui-agent-team/README.md:28–40,85–90`；`PKG/dsh-subagent/README.md:49–59,89–91,255–270`；`PKG/dsh-tool-subagent-control/README.md:43–62,194–205`；`PKG/dsh-tool-session-control/README.md:12,28–56,119–128`；`DOC/subsystems/session.zh.md:5–11`；`DOC/subsystems/persistence.zh.md:7–11,102–112`。
- Remote/LiveShare：`PKG/dsh-experimental-liveshare/README.md:12–76,82–136,159–180` 与 `package.json:39–56,167–173`；`PKG/dsh-experimental-liveshare-protocol/README.md:27–42,73–83`；`PKG/dsh-client-remote-connection/README.md:37–69,89–91,155–160`；`PKG/dsh-api-remote-access/README.md:27–48,79–90`；`PKG/dsh-device-hub/README.md:12–48,225–272`；`PKG/dsh-api-gateway/README.md:27–51`。
- Forge/触发/IM：`PKG/dsh-experimental-forge/README.md:28–65,106–111`；`PKG/dsh-experimental-forge-session/README.md:37–56,90–102`；`PKG/dsh-experimental-forge-github/README.md:37–43,126–134`；`DOC/capability-seams.zh.md:822,949`；`DOC/config-catalog.zh.md:2698–2824,6490–6509`；`DOC/tool-catalog.zh.md:62–285`；`DOC/persistence-catalog.zh.md:3625–3647,4485–4491,4594`。
- 扩展面/存储：`DOC/architecture.zh.md:7–11,61–73,124–169`；`PKG/dsh-typert-protocol/README.md:27–63,157–165`；`PKG/dsh-api-remotes/README.md:27–49,73–79`；`PKG/dsh-host-webserver/README.md:59–69,132–141`；`PKG/dsh-mcp-client/README.md:28–32,96–104,177–183`；`PKG/dsh-acp/README.md:12,55–84,165–183`；`PKG/dsh-sdk-jsonrpc-server/README.md:12,28–38,77–85`；`PKG/dsh-storage/README.md:12,28–46,77–90`；`PKG/dsh-storage-domain/README.md:30–90,128–148`；`PKG/dsh-session-projection/README.md:12–58,100–108,170–176`。
