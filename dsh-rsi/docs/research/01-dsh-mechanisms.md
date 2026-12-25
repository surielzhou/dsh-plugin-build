# 01 · DSH 0.3.0-rc.5 机制基线与硬边界

- 调研问题：`dsh-rsi/.scratch/dsh-rsi-research/issues/01-dsh-mechanisms.md`
- 调研日期：2026-12-26
- 运行环境：Desktop profile（`DSH_PROFILE=desktop`，`DSH_PROFILE_DIR=/Users/suriel/.dsh/profiles/desktop`，`DSH_HOME=/Users/suriel/.dsh`）
- 范围：只读核对当前安装版 DSH 的文档、包 README/源码、bundle patch 与 `cordis_inspect`；没有安装/启用/禁用任何插件，没有改 profile，没有运行写类 `plugin_manager` 操作。本文不包含任何密钥、token、凭据值或用户对话正文。

## 0. 证据口径与复核入口

### 0.1 路径别名（安装版 0.3.0-rc.5）

- `$DSH = /Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh`
- `$PKG = /Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai`
- 下文的 `$DSH/docs/...`、`$PKG/dsh-<pkg>/...` 都可在本机直接 `read`（ASAR 内路径）。`cordis_inspect` 是运行时 Host 只读服务/事件/Config 探针。
- 版本：`cordis_inspect` Host `Runtime.getVersion` 返回 `0.3.0-rc.5`；`$DSH/package.json` 的包名/版本为 `@deepseek-ai/dsh@0.3.0-rc.5`（运行时确认）。

### 0.2 证据等级

- **【运行时确认】**：本次会话通过 `cordis_inspect` 或运行时返回的 Tool 列表直接观察到的结果（2026-12-26 的快照）。
- **【文档/源码确认】**：安装版 `$DSH/docs`、`$PKG/*/README.md`、bundle patch 或源码中的可复核原文（带行号）。
- **【推断/未验证】**：设计建议、尚未实际调用验证或有条件才能成立的判断；集中列在 §8。

`Config.listConfigs` 的 `status` 判读约定（本文只作阅读辅助）：`inactive` 视为未加载；`schema`/`absent` 视为已加载（分别有/无 Config schema）。该判读与同一快照中 `Service.listService`/`Tool.listTools` 结果一致（例如 `include:config-editor` 为 `absent`，但 `configEditor` 服务在运行时目录中；`include:tool-worktree` 为 `absent`，但 `enter_worktree` 可调用）。**不能只凭安装目录里有某个包就认定它在当前 profile 启用。**

### 0.3 运行时快照摘要（2026-12-26）

| 检查 | 观察结果 |
|---|---|
| Host `Service.listService` | 目录含 `sessions`、`sessionPersistence`、`sessionData`、`sessionProjections`、`sessionQuery`、`sessionController`、`sessionTelemetry`、`storage`、`storageDomain`、`goals`、`schedule`、`subagents`、`workflowEngine`、`jobs`、`worktrees`、`commands`、`skills`、`agentPresets`、`pluginManager`、`hmr`、`configEditor`、`profileContext`、`approval`、`userQuestions`、`agentTeams`、`tools`、`systemPrompt`、`agents` 等（运行时确认） |
| Host `Event.listEvents` | 含 `session/event`、`session/created`、`session/disposed`、`session/flush`、`tools/pre-execute`、`tools/post-execute`、`tools/result`、`tools/change`、`agent/created`、`agent/pre-step`、`agent/turn-stopping`、`agent/disposed`、`plugin-manager/changed`、`plugin-manager/operation`、`hmr/change`、`hmr/reload`、`app-boot/config-reload`、`domain/changed`、`session-telemetry/record`、`workflow/*` 等（运行时确认） |
| Host `Config.listConfigs` | 共 262 条；`include:hmr`、`include:plugin-manager`、`include:config-editor`、`include:storage`、`include:storage-json`、`include:storage-domain`、`include:session-persistence-jsonl`、`include:session-projection`、`include:session-query-sqlite`、`include:schedule`、`include:goal`、`include:goal-round-driver`、`include:session-telemetry-otel`、`include:approval`、`include:user-questions`、`include:worktree`、`include:tool-worktree` 存在且未被标为 `inactive`；`include:tool-bash`、`include:tool-fs`、`include:tool-workflow`、`include:tool-subagent`、`include:tool-goal` 等在 host 根为 `inactive`（运行时确认） |
| 会话 `Tool.listTools`（本委派会话） | 可见：`bash`、`read`、`write`、`edit`、`apply_patch`、`glob`、`grep`、`workflow`、`subagent`、`subagent_fork`、`list_agents`、`wait_agent`、`send_message`、`list_subagent_models`、`get_goal`、`create_goal`、`update_goal`、`schedule_create/list/view/edit`、`job_output/job_list/job_kill`、`enter_worktree`、`exit_worktree`、`plugin_manager`、`skill`、`ask_user_question`、`todo_write`、`cordis_inspect`、`present`、`web_search/web_fetch`、`cua_run_code` 等（运行时确认） |
| 本会话未见 | 当前 scope 的 `Tool.listTools` 没有 `team_*` 工具；`agent-team` 与 `tool-agent-team` 的 Config 行存在且在运行时目录中有 `agentTeams` 服务，但**不能据此认定当前 agent 可用**（运行时确认） |
| 本机 profile bundles（只读观察） | `~/.dsh/profiles/desktop/package.json` 的 `dsh.profile.bundles` 含 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-desktop-host`、`@deepseek-ai/dsh-experimental-forge-bundle` 等；本机 profile 的 `cordis.patch.yml` 未见对 `session-query-sqlite`、`hmr` 的覆盖（本机只读观察） |

**为什么 host 根的 `tool-*` 是 `inactive` 却仍能调用**：`dsh-web-app/cordis.patch.yml:592-714` 把 agent-plane 工具行在 host 根禁用，交给每个 session 的 agent preset；`dsh-web-app/presets/standard.patch.yml:21-47,86-133` 在 preset 内挂载 `tool-bash`、`tool-fs`、`tool-jobs`、`tool-schedule`、`tool-goal`、`tool-subagent`、`workflow-ptc`、`tool-workflow`、`tool-plugin-manager` 等。判断“模型可见”要以实际 `Tool.listTools` 为准，不能只看 host Config 目录，也不能只看安装目录。

---

## 1. Session log / projections / query / event

**一句话**：Session log 是 append-only 的模型历史唯一事实源；插件能通过已声明的事件、领域服务与工具/上下文入口写入，但**没有**给外部插件用的“任意事件/外部元数据”安全通道；外部评测/Issue 必须用 `(sessionId, seq, turn, step, callId)` 这类稳定坐标在 Session log 之外建立自己的关联记录。

### 1.1 事实源与模型可见约束

- `Session` 是 typed `SessionEvent` 的 **append-only log**；LLM 消息历史由它派生（`deriveMessages()`），不单独存储；replay 是同一批事件的再派生（`$DSH/docs/subsystems/session.md:5`）。
- **Model-visible means logged**：每个模型请求必须能从 log 重建；新的模型可见输入需要 session events；改变已有消息内容的插件注册 pure message projections（`$DSH/docs/architecture.md:124-132`）。
- 持久化不是一个内存结构：`$DSH/docs/architecture.md:106,124-132` 明确 `turn/*`、`step/*`、`user/message`、`assistant/message`、`assistant/attempt`、`tool/*` 等是 durable session events；`agent/*` 等 live extension points 不写入模型历史。
- 三层事件域：Session events（durable facts，`session/event`）、Agent events（live agent）、Capability events（`fs/*`、`tools/*`、`telemetry/*`）（`$DSH/docs/architecture.md:63-73`）。

**与评测直接相关的坐标字段**（均可从 log 事件读到）：

| 事件 | 关键字段 | 用途 | 来源 |
|---|---|---|---|
| `turn/start` / `turn/end` | `turn`；end 的 `reason`（`completed` / `aborted` / `blocked` / `error` / `max-tokens` / `interrupted` / `forked`） | 回合级成功/失败/截断/取消 | `$DSH/docs/subsystems/session.md:27-47,995-1040` |
| `step/start` / `step/end` | `turn`,`step` | 步数、模型调用+工具调用单元 | `$DSH/docs/subsystems/session.md:44-47` |
| `tool/call` | `turn`,`step`,`callId`,`name`,`arguments`（原始 JSON 字符串） | 工具调用审计/配对 | `$DSH/docs/subsystems/session.md:101-106` |
| `tool/result` | `turn`,`step`,`message`、`error`、`meta` | 模型可见结果、结构化错误、tool-private 元数据 | `$DSH/docs/subsystems/session.md:107-130` |
| `assistant/message` | `usage`、嵌入的完整 timed stream | token 统计；成功模型输出 | `$DSH/docs/subsystems/session.md:76-94` |
| `assistant/attempt` | 失败/重试/取消/流错误的 `stream` | 失败尝试与用量证据，不进入模型历史 | `$DSH/docs/subsystems/session.md:96-100,809` |
| `request/header` | `header.config`、`header.tools`（模型路由 + 工具 schema 快照） | 复现实验/对比 baseline | `$DSH/docs/subsystems/session.md:132-140,182-203` |
| `agent/created` 的 `source` | `startup`/`resume`/`clear`/`compact`（live 事件，不是 log 事件） | 生命周期观察 | `$DSH/docs/subsystems/core.md:400-405` |

- **Session header 没有任意元数据字段**：`SessionHeader` 只有 id/createdAt/cwd/parentSession/isSeeded/origin/delegationDepth/agentPreset 等（`$DSH/docs/subsystems/persistence.md:137-197`），且 header 是存储元数据、不属于 `SessionEventMap`、不进入 `deriveMessages()`（同文件 `:139`）。不要拿 `cwd`/`parentSession` 等字段夹带 eval/issue ID。
- `seq` 是 log 内单调序号（`seq = log.length`），事件带 `time`（epoch ms）（`$DSH/docs/subsystems/session.md:225-293`）。`turn`/`step`/`callId` 是事件数据里的稳定关联键（`$DSH/docs/subsystems/session.md:34-47,101-130`）。

### 1.2 能读什么

| 入口 | 范围/能力 | 边界与注意 | 来源 |
|---|---|---|---|
| `ctx.sessions.get(id)` / `list()` | 仅**当前进程 live** 的 Session 对象 | 冷 Session 不在其中；`get(id)` 返回包了 Session 的 Agent 对象所用的那一个；读实时事件/进行 append 需谨慎 | 运行时 `Service.listService`；`$PKG/dsh-session-store/README.md:82-91` |
| `ctx.sessionQuery.*` | live-preferred 逻辑语料：`listSessions`、`readSession`、`readSurface`、`listEvents`、`filterEvents`、`readEvent`、`traceSession`、`traceEvent`、`readTitle*`；精确读不激活 cold Session | 全文搜索两个方法依赖 index provider；本 profile 默认搜索关闭（见下） | `$DSH/docs/subsystems/session-query.md:377-512` |
| `session/event` | post-commit、fire-and-forget 的 append feed；监听者失败被包含 | 不能用它否决 append；`session.flush` 才是 awaited 持久化屏障 | `$DSH/docs/subsystems/session.md:1737-1778`；`$DSH/docs/architecture.md:106` |
| `ctx.sessionProjections` | 已注册 projection 的 `getProjections`、`onChanged`、`onEventChanged`、`getProjectionsFromCache` | 只读派生视图；状态由 committed session events 的同步 `apply` 驱动，**没有写 API**；要注册新 projection 需声明事件并定义 `ProjectionDefinition` | 运行时目录；`$DSH/docs/subsystems/session-projection.md:5,45-111`；`$PKG/dsh-session-projection/README.md:34-68` |
| `ctx.sessionPersistence.stat/list/open` | 按 Session 的持久化句柄/快照（冷读/诊断）；open 有 single-writer 约束 | 不是主要读取 API；精确读优先 `sessionQuery` | `$DSH/docs/subsystems/persistence.md:5-11,281-330` |
| `ctx.sessionTelemetry` | 出站遥测后端接口（emit/flush/shutdown），不是本地查询 API | 不会把导出数据反向写入 session log | `$DSH/docs/subsystems/session-telemetry.md:140-175` |

**可复核的关键点**：

- `ctx.sessionQuery.filterSessions` 接受 `id`/`cwd`/`created-at`/`parent`/`availability` 谓词；`filterEvents` 接受 `seq`/`time`/`type`/`surface`/`text` 谓词；`text` 是对**首方语义文本**的大小写不敏感、空白灵活的字面扫描（`$DSH/docs/subsystems/session-query.md:109-147`）。
- 全文检索 `searchSessions`/`searchEvents` 需要 SQLite provider 被允许打开；`$PKG/dsh-base/cordis.patch.yml:158-170` 与 `$PKG/dsh-web-app/cordis.patch.yml:22-30` 都把 `session-query-sqlite` 配置为 `openAt: never`、`path: ':memory:'`，并说明搜索调用于是失败为 `SESSION_QUERY_SEARCH_DISABLED`；错误码见 `$DSH/docs/subsystems/session-query.md:341-365`。本 profile 的 `cordis.patch.yml` 未见覆盖（本机只读观察）。**所以 RSI 不能假设可以用 FTS 搜会话；要么用精确读+`filterEvents` 自己扫/建索引，要么让用户显式改 profile 开启搜索。**
- `Session.eventAt()`、`snapshotEvents()`、`ownEvents()` 的 JSDoc 标注为 deprecated：新生产代码禁用，改用 `readEvents()` / `sessionQuery`（`$DSH/docs/subsystems/session.md:522-560`；`$PKG/dsh-session-store/README.md:131-133`）。
- `sessionQuery` 的 `listSessions` 返回全部逻辑语料（newest-first 克隆记录），`readSession` 读并 replay 校验完整 log 而不激活 Session（`$DSH/docs/subsystems/session-query.md:415-428`）；它没有按调用方 Session 过滤的 ACL 参数（运行时目录方法签名）。**同进程插件可以读本机所有会话，隐私边界不是运行时自动保证的。**

### 1.3 能写什么、不能写什么

| 写入方式 | 能写 | 不能写 / 限制 | 来源 |
|---|---|---|---|
| `Session.append(existing type, data, ...opts)` | 已声明可写事件；`seq` 连续分配；同批次验证后一起提交 | append-only：没有 update/delete；store-owned Session 必须已完成创建 announcement；payload 必须 lossless JSON；surface event 必须带 `surfaceOp`；`session/end-seed` 只能构造器/`buildForkSeed` 创建；不能自造未声明事件类型 | `$DSH/docs/subsystems/session.md:573-630,1042-1056,1109-1113` |
| `agent.inject(message)` | 将模型可见 context 排入下一个 pre-step（`user/message`，带 source，进 log） | 不会唤醒 idle agent；可能错过已经 claim 了本批的 pre-step；取消/销毁可丢 pending | `$DSH/docs/subsystems/core.md:127-135`；`$DSH/docs/architecture.md:160-161` |
| `agent.followup/steer/send` | 驱动模型输入；最终进入 `user/message` 表面 | 会开 turn 或改下一步；`followup` 不返回“后续回合成功”的句柄 | `$DSH/docs/subsystems/core.md:98-135,188` |
| 领域服务（如 `ctx.goals.create`） | 由服务 owner 追加其声明事件（如 `goal/change`），维护自己的 fold/校验 | 只能通过服务校验 API；domain 状态可能是 log-derived（goal 的 durable state 完全由 session log 支撑） | `$PKG/dsh-goal/README.md:70-72,97-101`；`$DSH/docs/subsystems/goal.md:91-119` |
| `ctx.sessions.registerMessageProjection` | 为带 `@messageProjection` 声明的事件注册 pure 解释器，改变**已有消息的派生内容** | 不是新的写入通道；没有 interpreter 的 restore/fold 会被拒绝，卸载被使用的定义会阻断缓存读 | `$DSH/docs/subsystems/session.md:363-397` |
| 声明合并新增 `SessionEventMap` 成员 | 运行时类型上允许（merge-extensible），可声明 log-only 事件 | **AGENTS.md 明令不新增 Session 事件类型**；文档承认新增非 lossless 或破坏 owner relation 的类型是对磁盘格式的破坏性变更；外部插件的事件类型不会自动进 released persistence schema | `$DSH/docs/subsystems/session.md:1058-1064,1109-1113`；`/Users/suriel/Project/dsh-plugin-build/AGENTS.md` §3 |
| `appendPluginRecord(session, type, data)` | 追加 `plugin:<owner>/<record>` 的 `ignorable: true` 实验性记录；不进模型表面；`pluginRecordOf` 可读 | 只允许 **DSH 仓库 `packages/experimental/` 下的包**；`verify-plugin-record-callers` 拒绝仓库内其他生产调用方；**仓库外插件也不得调用**（仓库检查管不到外部，但契约禁止）；records 是 experimental、不是 released schema | `$PKG/dsh-session-store/README.md:137-145`；`$DSH/docs/subsystems/session.md:1066-1107` |

- **运行时没有 per-plugin 的 session 写权限隔离**：`Session.append` 是 Session 的公开接口；goal README 明确说明“trusted in-process producers”可以直接 append 伪造的 `goal/change`，严格 replay 只是完整性检测，不是插件隔离（`$PKG/dsh-goal/README.md:161`）。此外已安装的 Host 插件在进程内运行，处于 workspace 沙箱之外（`$PKG/dsh-plugin-manager/README.md:31`）。因此**“不新增 Session 事件类型、不滥用 appendPluginRecord、不伪造核心事件”只能靠契约/评审/测试约束，运行时挡不住恶意插件**。
- `appendPluginRecord` 还有一个类约束：参数虽然是 interface `Session`，实现通过包内私有方法提交，传入只实现接口的对象会抛 `TypeError`（`$PKG/dsh-session-store/README.md:264`）。对 dsh-rsi 而言这是又一个“不要用”的理由。
- 插件对 session 的写要看生命周期：`agent.ctx` 的注册在 agent 销毁时 unwind；`AgentHandle.dispose()` 会停 loop、等退出、注销 agent、移除 session、再 unwind scoped world（`$DSH/docs/subsystems/core.md:22-38,66-67`）。

### 1.4 把外部事件与 session/turn/step 关联：可用的官方锚点与限制

**结论：DSH 0.3.0-rc.5 没有“外部对象（评测、GitHub issue）↔ Session/事件”的内置外键字段或通用链接服务。** 能做的是在自己的记录里保存 session 坐标，并用只读查询回验。否则就要把引用做成模型可见的工具结果/用户上下文，让它随正常路径入 log。

可用的锚点（都有来源）：

1. **`sessionId + seq`** 是 log 的精确地址：`SessionSeq` 连续单调（`$DSH/docs/subsystems/session.md:225-293`）；`ctx.sessionQuery.readEvent({sessionId, seq, before?, after?})` 返回目标事件及相邻窗口（`$DSH/docs/subsystems/session-query.md:265-299,506-512`），`readSession(sessionId)` 可读并 replay 校验完整 log（`:420-428`）。
2. **`turn`/`step`/`callId`**：`tool/call` 带 `turn`,`step`,`callId`,`name`,`arguments`；`tool/result` 用相同 `callId` 配对；`assistant/message`/`attempt` 与 `tool/*` 都有 turn/step（`$DSH/docs/subsystems/session.md:44-130`）。`ToolRunContext`（工具 execute 的 `exec`）带 `callId`、`rootCallId`、`agent`、`toolStep` 等（turn/step 从对应事件读取），并可 `deferContext()`（`$DSH/docs/subsystems/tools.md:388-456`）。
3. **工具自带的持久化元数据**：`tool/result.meta` 是 tool-private、core opaque、必须 JSON-serializable、会随 log 重放的载荷（`$DSH/docs/subsystems/session.md:111-130`）；`ToolDefinition.output.presentationMeta?(args,value)` 是纯投影，用来提供这类元数据（`$DSH/docs/subsystems/tools.md:13-22`）。**把 evalRunId/issue 引用放进 meta 是“模型不额外消耗 token、但可回查”的合法候选**（具体 `defineTool` 是否透传自定义 `presentationMeta` 见 §8 PoC）。
4. **`session/event` 的 post-commit 监听**：可以从 `tool/result` / `user/message` 事件拿到 `seq`，并按 `callId`/内容匹配把它写入 RSI 自己的 domain 记录；这是“先有事件、后有外部映射”的可靠方向。`ctx.sessions.flush(session)` 是显式的 durability checkpoint（`$PKG/dsh-session-store/README.md:159-161`；`$DSH/docs/subsystems/session.md:1109-1113`）——RSI 若要引用已落盘的证据，应先 flush 再宣称 durable。
5. **模型可见的外部上下文**：`agent.inject({role:'user', content:..., source:...})` 会作为 `user/message` 进入 log（`$DSH/docs/subsystems/core.md:127-135`）；若需要唤醒/驱动，用 `followup`/`steer`。也可以用 `agent/pre-step` 返回 `{kind:'enter', messages}` 把上下文放进有记录的 step（`$DSH/docs/subsystems/core.md:375-389`）。`user/message.source` 可标明来源类型（`$DSH/docs/subsystems/session.md:48-55`）。
6. **外部记录载体**：`ctx.storageDomain`（§2）或 Git 仓库文件（评审/版本/回滚）；不建议把 Session log 当外部事件数据库。`domain/changed` 仅进程内（`$DSH/docs/subsystems/storage.md:149-170`）。

**关于 GitHub issue**：运行时 `ctx.forge` 的方法面向 change request/PR（`register`、`changeRequestFromUrl`、`findByHead`、`merge`、`review`、`diff` 等），`Service.listService` 中没有 issue 服务或 issue 方法（运行时确认）。官方 `$DSH/docs/user/guide/github-review.md:1-14,63-69` 只描述一个 opt-in 的 **pull_request → ready_for_review → 创建只读评审 Session** 的 webhook 示例，而且需要显式安装 `dsh-webhook`/`dsh-webhook-github` 并加 `--patch` overlay；它不是 issue 跟踪通道，当前 profile 也未见它被启用。因此 **issue ↔ session 的绑定必须由 dsh-rsi 自己或外部脚本维护**（抓取 issue URL/number/body hash，存到自己的 domain/Git 记录；把 URL 作为模型可见 context 时才经正常路径入 log）。【推断/建议】

建议的最小关联记录形状（**推断，不是 DSH 已提供的 schema**）：

```text
RsiEvidenceLink {
  subjectType: 'eval-run' | 'review-issue',
  subjectId: string,                 // 外部系统稳定 id（如 evalRunId / issue URL）
  sessionId, seqStart, seqEnd?,      // 证据窗口；单事件可只用 seq
  turn?, step?, callId?,             // 从对应事件读到的坐标（tool/call|result）
  eventTypes: string[],              // 校验时检查
  dshVersion, pluginVersion, gitCommit,
  createdAt, createdBy
}
```

回验方法：`sessionQuery.readEvent({sessionId, seq})` 取目标事件，核对 `type`/`callId`/`time`；用 `sessionQuery.traceSession(sessionId)` 得到 fork/subagent 血缘（`$DSH/docs/subsystems/session-query.md:488-495`）；跨仓库的 `gitCommit` 与 plugin version 由 Git 侧负责。**`sessionId` 只是本机标识，不应把整段 session 内容复制进 issue/Git**。

---

## 2. 持久化：`storage` / `storageDomain` / `domain` / `profileContext`

### 2.1 服务、包名与 API 一览

| 名称 | 包 | 运行时 key | API 概要 | 来源 |
|---|---|---|---|---|
| storage hub | `@deepseek-ai/dsh-storage`（`dsh-storage`） | `ctx.storage` | `backend` 注册表；`mount(form, facility)` / `form(form)`；本身不做 IO | `$DSH/docs/subsystems/storage.md:9-24`；运行时目录 `storage` |
| JSON backend | `@deepseek-ai/dsh-storage-json` | backend `json` | `root` 必填；`single` 一 unit 一个 `<unit>.json`；`per-record` 每记录文件；原子写；本机 root 为 `$DSH_HOME/storages` | 运行时目录；`$PKG/dsh-base/cordis.patch.yml:193-204`；`$PKG/dsh-storage-json/README.md:36-50,74-90` |
| SQLite backend | `@deepseek-ai/dsh-storage-sqlite`（仅安装版文档列出） | backend `sqlite` | 文档列出的另一 provider；当前 profile 的 `storage-domain` 配置是 `backend: json`，Config 目录未见 sqlite 行 | `$DSH/docs/subsystems/storage.md:5`；`$PKG/dsh-base/cordis.patch.yml:201-204`；运行时 Config/listService |
| storage domain | `@deepseek-ai/dsh-storage-domain`（`dsh-storage-domain`） | `ctx.storageDomain`，也可 `ctx.storage.domain` | `open(spec)` / `get(name)` / `closeAll()`；Domain 句柄 `global` / `table(name)` / `close()`；KvTable `get/entries/keys/size/put/delete/deleteMany/update` | `$DSH/docs/subsystems/storage.md:5,114-147,145-170,208-248`；运行时目录 |
| profile facts | `@deepseek-ai/dsh-app-boot` 提供 | `ctx.profileContext` | **只读事实**：`packageManager`、`startedBundles`、`overlayPaths`、`telemetryDisabledEnv`；没有写方法 | `$PKG/dsh-app-boot/README.md:136`；运行时目录 `profileContext` |

**storageDomain 的 domain 声明要点**（`$DSH/docs/subsystems/storage.md:51-95`；`$PKG/dsh-storage-domain/README.md:34-58`）：

- 由 owning package 用 `defineDomain({name, version, layout?, compatibleVersions?, invalidRecords?, global?, tables})` 声明一次；name/table 名受 `UNIT_NAME_RE` 约束；schema 是 zod。
- `layout: 'single'`（默认，整 unit 一个文档）或 `'per-record'`（每条记录独立文档，适合大/稀疏/可单独丢弃的记录，如 projection cache）。
- `global` 是可选单例槽；`tables` 的每个表有 schema；`domainTable(schema)`。
- 版本：`version` + `compatibleVersions`；未声明兼容的旧版本读会按精确版本拒绝；没有 incompatible-value 迁移 runner；删除/重命名需自己的迁移/保留策略（见 `$DSH/docs/subsystems/storage.md:97-112`；`$PKG/dsh-storage-domain/README.md:148`）。
- `open(spec)` 是严格序列：`already-open` → `backend-not-found` → `facet-unsupported` → 打开 unit（`version-mismatch`/`malformed-medium`）→ 验证每条记录/global（`invalid-record`）→ 构造 Domain（`$DSH/docs/subsystems/storage.md:145-147`）。
- 调用方拥有返回的 Domain 句柄，应自己用 `ctx.effect` disposer 调 `close()`；facility unmount 会关闭仍未关闭的 domain（同处）。
- 读是**同步的已校验内存状态**；写在 per-domain 的串行链上：backend durability → 内存变更 → 发 `domain/changed`（`$DSH/docs/subsystems/storage.md:143`；`$PKG/dsh-storage-domain/README.md:88-90`）。返回的记录是存储对象本身，**不得原地 mutate**；用 `put`/`update` 替换（`$DSH/docs/subsystems/storage.md:143`）。
- `update(key, fn)` 原子读改写；缺失 key 抛 `missing-key`；`deleteMany(keys)` 一个 backend 批次；`domain/changed` 只在 backend 确认持久化后发，且**仅进程内**（`$DSH/docs/subsystems/storage.md:143,149-170`）。
- 明确的限制：**无跨表事务、无二级索引、无 multi-segment key**（`$PKG/dsh-storage-domain/README.md:147-148`）；JSON backend **无跨进程写锁**（`$PKG/dsh-storage-json/README.md:142-145`）；`domain/changed` 不跨进程（`$DSH/docs/subsystems/storage.md:170`）。SQLite/JSON 的 backend 路由切换不迁移数据（`$DSH/docs/subsystems/storage.md:112`）。

### 2.2 本机实际路径与 profile 关系

- `$PKG/dsh-base/cordis.patch.yml:193-204`：base bundle 挂载 `storage`、`storage-json`（`root: !!js dshHomePath('storages')`）、`storage-domain`（`backend: json`）。这与本机 `/Users/suriel/.dsh/storages/`（存在 `workspace.json`、`session_projcache` 等）一致（本机只读观察；不再列举其它文件）。
- Session log 自己的持久化是另一条 seam：`session-persistence-jsonl` 的 `root` 是 `dshHomePath('sessions')`（`$PKG/dsh-base/cordis.patch.yml:142-145`），本机为 `/Users/suriel/.dsh/sessions/`；投影 checkpoint 在 `session_projcache` domain（`$DSH/docs/subsystems/storage.md` + base `:206-214`；本机观察）。
- **`ctx.profileContext` 不是存储**：它只包含 profile locations、startup bundle names、`overlayPaths`、telemetry opt-out value（`$PKG/dsh-app-boot/README.md:136`）。运行时目录列出字段 `packageManager`、`startedBundles`、`overlayPaths`、`telemetryDisabledEnv`（运行时确认）。它没有写入/持久化 RSI 记录的能力。
- 依赖 profile 的组件：`plugin-manager` 与 `hmr` 在 base 里以 `disabled: !!js "!ctx.get('profileContext')"` 取决于 profileContext（`$PKG/dsh-base/cordis.patch.yml:20-32`）；`configEditor` README 说需要 Loader + profileContext（`$PKG/dsh-config-editor/README.md:26-31`）；storageDomain **不要求** profileContext，只要 storage hub/backend/路由服务存在。**但当前 Desktop 是 profile 启动**，`profileContext` 已提供（本机环境与运行时目录）。

### 2.3 是否适合跨会话 RSI 记录，与 Git 仓库文件的分工

事实基础：

- `storageDomain` 的设计目标是 host-side durable、schema-validated、change-emitting KV；文档明确说“若数据属于 session event log，用 session persistence，而不是 domain storage”（`$PKG/dsh-storage-domain/README.md:30-32`）。它不在 Git 里、没有 diff/review/history 语义、由本机 `$DSH_HOME` 承载、默认只能单进程一致。
- Session log 是会话历史的权威，但对 RSI 的跨会话/跨插件资产（评测集、指标、提案、决定、版本）来说，session log 是**上下文流**而非可审阅的版本库；而且项目 `AGENTS.md` 要求“session log 是唯一事实来源、不新增 Session 事件类型”。这两点需要区分：**模型行为的事实看 log；RSI 工件的事实看 Git；运行时索引可重建。**

**推断/建议（供决策票 07 用，不是 DSH 保证）**：

| 载体 | 适合放什么 | 不适合放什么 | 理由（证据） |
|---|---|---|---|
| Git 仓库文件（`dsh-rsi/` 里） | 评测用例/口径、baseline、实验结果摘要、改进提案/决定、版本与回滚说明、脱敏后的 issue 引用 | 原始 session log、完整工具输出、凭据 | 可 diff/评审/CI/回滚；`AGENTS.md` 的评测与评审闭环本来就在 Git/GitHub issue 里；DSH 不提供 Git 事务 |
| `ctx.storageDomain`（自己的 domain，如 `rsi`） | 可重建索引：`evalRun ↔ sessionId+seq`、游标/水位、上次扫描位置、pending 队列、issue URL 缓存、短期状态 | 权威评测结论、必须跨机器/跨用户迁移的数据、需要审计历史的决策 | 同步内存读 + 串行持久写 + `domain/changed`；schema 校验；但单机、单进程、无跨表事务/二级索引、无内建迁移 runner（§2.1） |
| Session log | 模型实际见到的对话、工具调用/结果、审批审计、goal/schedule 交付等会话内事实 | RSI 的跨会话配置/评分/候选项登记 | 单一会话上下文；model-visible means logged；append-only；外部插件不能安全新增事件类型/plugin record（§1） |

- 建议 dsh-rsi 的 domain 记录 **只存引用与可重建派生值**（`sessionId`、`seq`、`turn`、`step`、`callId`、commit、hash），并在写入后进行 flush 或保持“索引可能落后、可重建”的语义；不把完整提示词/文件内容导入 Git 或 issue。【推断】
- 记录命名要唯一（domain `already-open` 是全局 per facility 的；domain 名同时是 backend unit 名，`UNIT_NAME_RE` 约束）；建议使用带项目前缀且全局唯一的名称（如 `rsi`），避免与其它插件冲突。关于 domain 的 open 生命周期，优先在插件 `apply` 里 `ctx.effect(() => () => domain.close())`，不要让 HMR 卸载后留悬空句柄（`$DSH/docs/subsystems/storage.md:131-140,145-147`）。【推断/工程建议】

---

## 3. 扩展点：tools、系统提示词、`agent/*` 与 `agent.ctx`

### 3.1 `ctx.tools`：注册与类型化定义

- 注册入口：`ctx.tools.register(tool: ToolDefinition): () => void`；注册是 calling scope 的贡献，会流向该 scope 选中的 root registry（native root 直接提供给模型，PTC root 绑定到程序）；同一 scope 重名、已有 inclusion 提供同名、或保留名 `run_code` 会失败；范围内的 nearer scope 会 shadow 远处注册；返回的 disposer 同时注销工具的 guidance section（`$DSH/docs/subsystems/tools.md:839-852`；运行时目录同签名）。
- 作用域控制：`ctx.tools.restrict({allow?, deny?})`、`include(registry)`、`setRoot`、`setHosts`、`get/getAll(scope)`（`$DSH/docs/subsystems/tools.md:854-977`）。`agent.ctx.tools.register(...)` 可把贡献设为该 agent 局部（见 §3.4）。
- `defineTool`（来自 `@deepseek-ai/dsh-tools`）构造带类型推断的定义：模型可见 name/description/parameters，必须声明 canonical output schema 与 `render(args, value)`，`execute(args, exec)` 只返回 canonical JSON 值；参数先验证，无效输入变普通错误结果（`$PKG/dsh-tools/README.md:32-62`；`$DSH/docs/subsystems/tools.md:181`）。
- **canonical value 与持久化内容分离**：Session 只记录 rendered content 与可选 presentation metadata；programmatic 调用者可拿到 canonical value；若策略必须隐藏程序化值，必须 block 或替换 value（`$PKG/dsh-tools/README.md:36`；`$DSH/docs/subsystems/tools.md:620-624`）。
- `ToolDefinition` 要点（`$DSH/docs/subsystems/tools.md:27-143`）：`output` 必填；`execute(args, exec: ToolRunContext)`；`projectContent`（post-execute 前安装内容）；`finalizeContent`（最后一道 content-only，同步、总函数、不可抛）；`timeoutMs`（合作式，由 timeout policy 的 `tools/execute` wrapper 执行，不发给模型）；`host`（`bound`/`explicit`/`independent`，省略即 local）；`isConcurrencySafe`（只有 `true` 才加入并行组）；UI `presentCall/presentResult` 必须是纯函数（live streaming 与 replay 共用）。
- `ToolRunContext` 可在工具内 `deferContext(UserMessage)`（结果到 loop 后作为额外 context 排入；不塞进正在进行的 tool call 内）与 `concludeTurn()`（成功结果后结束当前 turn）（`$DSH/docs/subsystems/tools.md:428-456`）。

### 3.2 工具执行流水线与审批/guard/result

执行顺序（`$DSH/docs/tool-execution-pipeline.md:6-64`；`$DSH/docs/subsystems/tools.md:363-659`）：

```text
assistant message 含 tool-call
  → 记录 session 事件 tool/call（执行前就落）
  → tools/pre-execute waterfall（allow / deny / cancel / ask；不能改参数）
  → ctx.approval（仅 ask 且 allowed-once 才继续；缺失/拒绝/取消/异常 → deny）
  → 已注册的单调 guards（只能 deny 或 abstain；不能再 allow）
  → tools/execute waterfall（timeout/retry/metrics；wrapper 只可换 exec.signal）
  → 工具 execute() body（可产生 tool-owned session events）
  → projectContent（definition 拥有）
  → tools/post-execute waterfall（accept / 替换 content 或 value / block + feedback / 追加 additionalContexts）
  → finalizeContent（同步、最后 content-only）
  → tools/result 同步通知（冻结后的最终结果，只读观察，不能修改）
  → session 事件 tool/result（模型可见的唯一结果）
  → additional contexts 在记录 tool/result 后注入 user/message
```

关键决策类型与约束：

- `PreToolDecision = allow | deny{reason,info?} | cancel | ask{reason?,displayReason?}`；**参数不能重写**，因为历史、审计、UI、执行必须一致（`$DSH/docs/subsystems/tools.md:628-643,657`）。`ask` 只有在 approval 服务返回 `allowed-once` 才执行；非 grant/无 approval 通道/无 agent 的请求 → denial，错误码 `APPROVAL_REJECTED` / `APPROVAL_CANCELLED` / `APPROVAL_UNAVAILABLE`（`$DSH/docs/subsystems/tools.md:620,657`）。
- `ToolGuard = (exec) => string | ToolGuardDenial | undefined`；无 allow 结果，故监听器顺序不能把 denial 改回 permission；在 pre-execute 之后、工具 body 之前运行（`$DSH/docs/subsystems/tools.md:543-565`；运行时目录同签名）。
- `PostToolDecision`：`accept`（原样，或替换 `content`，或替换 `value`，二者不可同时；可附 `additionalContexts`）或 `block`（feedback 变成 `isError`；可附 info/context）。`block` 会移除 value（`$DSH/docs/subsystems/tools.md:645-659`）。**content 替换是展示策略，不是保密策略**：监听器若必须藏程序化值，必须 block 或替换 value（`:659`；`$PKG/dsh-tools/README.md:36`）。
- `tools/result` 是 `emit`：观察者只得到冻结后的 lossless JSON 结果，不能转换它，观察者失败被包含（`$DSH/docs/subsystems/tools.md:1113-1128`；事件目录 `tools/result`）。
- 工具错误不会结束 turn（`$DSH/docs/subsystems/tools.md:659`；`$PKG/dsh-tools/README.md:12`）；`UNKNOWN_TOOL`、`INVALID_ARGS`、`ABORTED` 等是普通失败结果（`$DSH/docs/subsystems/tools.md:659`）。
- `tools/change` 在工具注册/注销、inclusion/restrict/root 选择变化时 emit；监听者抛错会让贡献被撤销（`$DSH/docs/subsystems/tools.md:989-1011`）。

对 dsh-rsi 的含义：可以注册自己的工具（如 `rsi_record_evidence`、`rsi_propose`）并通过 `guard` 做硬性拒绝；**不要指望 pre-execute 改写危险参数**；需要人工确认时用 `ask`（或自己的 `ctx.approval.request`），但要知道子代理/无 answerer 时会 fail-closed；把结果的可回溯 ID 放进 `output.presentationMeta` 或渲染文本即可随 `tool/result` 持久化。

### 3.3 `ctx.systemPrompt.section / context` 及相关

- API（运行时目录 + `$DSH/docs/subsystems/system-prompt.md:132-221`）：`section(PromptSection)`、`context(PromptContext)`、`tools(provider)`、`variable(name, provider)`、`suppressRuntimeContext()`、`refreshContext(assembly, context?)`、`assemble(context?)`、`getSectionOrder/getContextOrder`。
- `PromptSection`（`:50-87`）：`name`、`order`、静态或按 `AssembleContext` 求值的 `text`、`interpolate?`、`complete?`、`replacement?`、`retirement?`。规则：**最近的 scope 赢得同 name，同 scope 内最新注册赢**；按 order 升序拼接，同 order 按 name 的 code-unit 序；`complete: true` 表示整段系统提示只有这一节（多于一个有效的 complete 会 assembly 失败），assembly waterfall 之后它会被恢复；卸载一个可见注册后，在下一次 assembly 对曾经 admit 过该 name 的 Session 生成 retirement notice（支持 `ctx.effect`/disposer 自动退休）。
- `PromptContext`（`:90-108`）：动态/缓存安全；`name` 唯一，`order`，`text`，`interpolate?`，`required?`；agent-loop 只在其变化或 compaction 移除时，把完整当前快照作为 **user-role durable context** 追加到已保留模型历史之后（`:92`；运行时签名）。`required: true` 在 optional runtime context 被 suppress 时保留（`:110`）。
- `system-prompt/assemble` 是 waterfall（`:230-250`）；返回的 section text 决定 update；**省略一个曾经 admitted 的 section 不会撤回旧指令；空文本会撤回；注册被 disposal 才触发 retirement**（`:232`）。tool declarations 始终 provider-owned（section waterfall 不能改）。注册了 `complete` section 后，listeners 不能再增补/替换该 scope 的 system prompt。
- `ctx.systemPrompt.tools(provider)` 注册 tool schema provider（`:178-185`）；工具本身的 `ToolDefinition.guidance` 也会经 `ctx.tools.register()` 关联注册为系统提示 section，并只在工具被当前 scope resolve 时渲染（`$PKG/dsh-tools/README.md:64`；`$DSH/docs/subsystems/tools.md:151-178`）。
- **模型可见即已记录**：系统提示的渲染结果本身通过 `system/message` surface nodes 入 log；`PromptContext` 的快照通过 `user/message` 入 log；插件如果“只改内存里的 prompt 但不落 session event”，就违反 `$DSH/docs/architecture.md:124-132`。
- 对 RSI：`section` 适合注入简短的“RSI 操作规范/工具使用准则”并随卸载自动退休；`context` 适合周期性的、可丢弃的环境摘要（但会进模型历史，影响 token 与 KV cache）；不要把易变的大段评测数据塞进 system section（每次变更都会产生 replacement/replacement notice，且影响前缀复用）。【推断/工程建议】

### 3.4 `agent/*` 事件与 `agent.ctx` 生命周期

**Agent 与所有权**：`ctx.agents.create/resume/createFromData` 返回 `AgentHandle { agent, dispose() }`；`AgentHandle.dispose()` 是 owner 的能力：停止 loop、等退出、注销 agent、移除 Session、unwind scoped world（`$DSH/docs/subsystems/core.md:15-38`）。
`CreateAgentOptions.setup`（`AgentSetup`）在 Session store entry 和 `session/created` 完成之后、Agent 注册之前，收到 `(agentCtx, agent)`；在 `agentCtx` 里注册的一切在 `agent/created` 与第一次 prompt assembly 之前就绪；setup 拒绝/commit 抛错/owner dispose 会回滚（移除 Session、保留已恢复的 pending input 与已写入事件）（`$DSH/docs/subsystems/core.md:41`）。
`Agent.ctx` 是 agent 局部 context：贡献 agent-local、在 disposal 时 unwind、disposal 后拒绝注册（`$DSH/docs/subsystems/core.md:66-67`）。**做 per-session/per-agent 的 RSI 注册（监听、工具、projection reader）应优先用 `agent.ctx` 或 `setup` 的 `agentCtx`，让 cleanup 自动发生**；不要用全局 `ctx` 持久堆叠。
`ctx.agents.register(agent)` 的 JSDoc 特别说明：通过 `agent.ctx` 调用只 scopes EFFECTS，dispatch scoping 仍要传 carrier（`$DSH/docs/subsystems/core.md:779-795`）。

**关键 `agent/*` 事件（运行时 Event.listEvents 的签名与模式）**：

| 事件 | 模式 | 何时/用途 | 注意 | 来源 |
|---|---|---|---|---|
| `agent/created` | serial，await | entered agent 完成 factory setup 后；listeners 逐个 await，之后创建才 resolve；AgentLoop 在所有 listener 结束前保留 queue | 抛错/拒绝会令创建失败并跳过后续 listener；disposal 会保留 scope/session 直到 dispatch 结束；**不得在里面 await `agent.whenIdle()` 或自己 owner 的 disposal** | `$DSH/docs/subsystems/core.md:869-890` |
| `agent/pre-step` | waterfall | 模型 step 前唯一 waterfall；可 `reject` 或 `enter(messages, startsRequestSeries?)`，决定下一步进入的消息批 | `messages` 是已 claim 的批；最终 decision 省略的消息保持移除；后插入的仍 pending；要 `next()` 委托，否则短路 | `$DSH/docs/subsystems/core.md:375-389,1010-1027` |
| `agent/request-error` | waterfall | failed model step 关闭后、turn 关闭前；可返回 `{kind:'retry'}` 或走默认失败 | 与 turn/step 失败证据相关 | `$DSH/docs/subsystems/core.md:391-396,1036-1056` |
| `agent/turn-stopping` | serial，无 next | 一个 turn 没有 live tool calls/新 steering 时、实际 `turn/end` 前的“serial terminal checkpoint” | 它只是 in-process 的结束前钩子；**不是**持久化事务边界；`turn/end` 之后仍可能有 job 等 log-only 事件（见 §4） | 运行时 Event 目录；`$DSH/docs/architecture.md:100-106`；`$DSH/docs/agent-lifecycle.md:68-81` |
| `agent/disposed` | emit | 离开 registry；AgentLoop 在 driver quiescence 与 scoped-registration unwind 之后、session detach 之前 emit | 适合清理 per-agent 资源 | `$DSH/docs/subsystems/core.md:896-912` |
| `agent/status` / `agent/inbox/*` / `agent/error` / `agent/assistant-stream` | emit | 状态、收件箱、错误、流式帧 | `agent/assistant-stream` 的 chunk 是 process-local transient；durable 结算看 `assistant/message` 或 `assistant/attempt` | 运行时 Event 目录；`$DSH/docs/agent-lifecycle.md:84-90` |

- 完整 turn/step 序列与 waterfall 关系见 `$DSH/docs/agent-lifecycle.md:24-82` 与 `$DSH/docs/architecture.md:79-106`：`turn/start` → claim input → `agent/pre-step` → `step/start` → `agent/request`（deprecated）→ 记 `system/message`/`user/message`/`request/header` → 模型流 → `assistant/message|attempt` → `tool/call` → tools pipeline → `tool/result` → `step/end` → `agent/turn-stopping` → `turn/end`；`agent/request` 是 deprecated，只调整 controls，不能改 provider/model/effort（`$DSH/docs/architecture.md:112-116`）。
- 持久化恢复：crash mid-turn 的日志不截断；resume 读取有效前缀，由 agent-loop 计算 `interruptedTurnClosers`（缺失 tool errors、开放 `step/end`、合成 `turn/end {kind:'interrupted'}`）并以普通 batch 追加（`$DSH/docs/subsystems/persistence.md:108-114`）。**评测不要把“缺少 turn/end”当作无失败；要按 interrupted 规则归一化。**

---

## 4. 自主编排：goals、schedule、subagent/workflow、jobs、worktrees、commands、skills、presets

### 4.1 总表（真实服务/包、模型入口、当前 profile 状态）

| 机制 | 真实服务 / 包 | 本会话模型可见入口（运行时 `Tool.listTools`） | 当前 Desktop profile 观察 | 持久性/来源 |
|---|---|---|---|---|
| Goals | `ctx.goals`（`@deepseek-ai/dsh-goal`）+ `@deepseek-ai/dsh-goal-round-driver` + `@deepseek-ai/dsh-tool-goal` + `@deepseek-ai/dsh-command-goal` | `get_goal`、`create_goal`、`update_goal`；slash `/goal` | host Config 有 `goal`、`goal-round-driver`；`tool-goal` 在 preset 内（standard `:44-47`）；运行时工具在 | durable state 是 session log 的 `goal/change`（goal README `:70-72,97-101`） |
| Schedule / reminders | `ctx.schedule`（`@deepseek-ai/dsh-schedule`）+ `@deepseek-ai/dsh-tool-schedule` | `schedule_create`、`schedule_list`、`schedule_view`、`schedule_edit` | Config 有 `schedule`；运行时工具在；`schedule` domain 是 `$DSH_HOME/storages/schedule.json`（schedule README `:79-82`） | Host 持久任务；**没有名为 `reminders` 的独立服务**；到期以 `user/message`（source producer kind `schedule`）投递（schedule README `:272-298`） |
| Subagent | `ctx.subagents`（`@deepseek-ai/dsh-subagent`）+ spawn/fork in-process providers + `dsh-tool-subagent` + `dsh-tool-subagent-control` | `subagent`、`subagent_fork`、`list_agents`、`wait_agent`、`send_message`、`list_subagent_models` | 运行时工具在；provider 行 `subagent-spawn-in-process`/`subagent-fork-in-process` 在 Config 目录 | child 有 durable session；activation 是进程内；`subagent/start,end` events 是 observe-only（subagent README `:239-245`；运行时 Event 目录） |
| Workflow | `ctx.workflowEngine`（`@deepseek-ai/dsh-workflow`）+ `@deepseek-ai/dsh-workflow-ptc` + `dsh-tool-workflow` | `workflow`（`run_in_background` 可转成 job） | host 根 `workflow-ptc`/`tool-workflow` 为 `inactive`，但 preset 内挂载（standard `:108-113`）；运行时 `workflow` 工具在 | run 事件 `workflow/*` observe-only；tool-workflow 在 parent session 写 `tool-workflow/run-start/run-end` 展示记录（workflow doc `:123-133`） |
| Jobs | `ctx.jobs`（`@deepseek-ai/dsh-jobs`，实现 `dsh-jobs-local`）+ `dsh-tool-jobs` | `job_output`、`job_list`、`job_kill` | 运行时工具在；`dsh-jobs-local` 行在 Config 目录 | **进程内** registry；owned job 的 `job/registered`/`job/settled` log-only 事件（jobs.md `:25-31`；dsh-jobs README `:126-128`） |
| Worktrees | `ctx.worktrees`（`@deepseek-ai/dsh-experimental-worktree`）+ `@deepseek-ai/dsh-experimental-tool-worktree` | `enter_worktree`、`exit_worktree` | 运行时工具在；profile bundles 有 forge bundle；Config 有 `worktree`/`tool-worktree` 且非 inactive | 创建/进入写 `plugin:worktree/created|entered`；branch/checkout 保留；归档时清理（worktree README `:35-57,95-99`） |
| Commands | `ctx.commands`（`@deepseek-ai/dsh-commands`） | **不是模型工具**；是人在 UI/适配器输入的 slash 命令；本会话无对应工具 | `commands` 服务在；standard preset 含 `command-goal`（`:44-45`）与 `/compact`（`$PKG/dsh-web-app/presets/standard.patch.yml:78-79`） | `command/run` 等事件记录；handler 直接执行，不经模型（commands.md `:55-93`） |
| Skills | `ctx.skills`（`@deepseek-ai/dsh-skill`）+ `dsh-skill-filesystem`（preset）+ `dsh-tool-skill` | `skill({name})`；初始/变更时的 skill 目录作为 user-role `<system-reminder>` | 运行时 `skill` 工具在；standard preset 有 `skill-filesystem`、`tool-skill`（`:37-43`） | 可选说明，不是 session events；目录只含 name+description（skills.md `:237-243`） |
| Agent presets | `ctx.agentPresets`（`@deepseek-ai/dsh-agent-preset` + registry） | 无工具；session 由 preset 组合 | `agent-preset-registry` 在 base 为 disabled、web-app 重新启用并默认 `standard`（web-app patch `:711-714`）；`preset-standard` 行存在 | 定义是 YAML 配置；live Agent 的 composition 不变，新 Agent 可用新定义（preset README `:78`） |
| Agent Teams | `ctx.agentTeams`（`dsh-agent-team`） | 本会话 `Tool.listTools` 未见 `team_*` | 服务在运行时目录；`tool-agent-team` 行存在 | 文档说按 caller `isEnabled`/`setEnabled` 控制（运行时目录方法）——不能因为服务在就假设已启用 |

### 4.2 Goals（会话内目标与自动续轮）

- `ctx.goals` 是“**backed exclusively by the owning session log**”的 goal service（运行时目录）；goal 是同一 session 的**一个**持久目标（`GoalSnapshot{objective, phase, maxGoalRounds}`；phase `active|paused|blocked|complete`）；每次变更写 `goal/change`（完整 post-mutation snapshot 或 clear tombstone），strict fold 拒绝不连续 revision/非法 transition 等（`$DSH/docs/subsystems/goal.md:9-30,91-119`；`$PKG/dsh-goal/README.md:12,70-72,97-101`）。
- **不调度**：`dsh-goal` 只存状态；自动继续在 `dsh-goal-round-driver`（`$PKG/dsh-goal/README.md:28,157`）。driver 只在 exact live agent **whole-agent idle**、active 且 continuation **armed**、且剩余 round 时排队一个 goal-round prompt；如果 subagent 服务加载，则要等 agent 的 progressing descendants settle；completion/pause/blocking 抑制后续（`$PKG/dsh-goal-round-driver/README.md:12,49-57`）。
- round 的 user message 带 `GoalMessageSource{kind:'goal', goalId, revision, round}`；只有真正 enter 到 `user/message` 才递增 `roundsStarted`（`$DSH/docs/subsystems/goal.md:119-129`；driver README `:71`）。
- **activation 是进程内、不持久**：`armed`/`disarmed` 在 per-session cache；fresh cache 与每个 `agent/created` 都会 disarm，即使 replay 看到 active durability；resume/fork 后必须显式 human-authorized `resume`（`$PKG/dsh-goal/README.md:72,99,109`；driver README `:57`）。`disarm()` 不写 revision。
- 默认 `maxGoalRounds` 256；只能配置正整数；round budget 不是 token/钱/时间/配额预算（`$PKG/dsh-goal/README.md:12,44-48,158`；driver README `:128`）。
- 无独立 evaluator：调用者声称 complete/block 即权威；`$PKG/dsh-goal/README.md:159` 明说“evaluator-backed certification is deferred”。**所以对 RSI：goal 可以做“让同一会话持续跑改进任务”的容器，但完成判定必须由 dsh-rsi 自己的 eval 记录把关，不能被 goal 的 complete 自证。**
- 模型入口：`get_goal/create_goal/update_goal`（运行时工具）；`$DSH/docs/subsystems/goal.md:174-264` 的 `ctx.goals` API 是同一状态的服务面。`/goal` 命令在 standard preset（`$PKG/dsh-web-app/presets/standard.patch.yml:44-47`）。

### 4.3 Schedule / reminders

- `ctx.schedule`（`@deepseek-ai/dsh-schedule`）是 Host 级持久任务管理；**reads/management writes 不激活 Session，只有 delivery 才创建或恢复 Session**（运行时目录描述；`$DSH/docs/subsystems/schedule.md:5`）。
- 7 种 timing：`after`、`at`、`every`（≥60s）、`daily`、`weekly`、`cron`（5-field）、`rrule`（DTSTART + RRULE 两行，RFC 5545 子集）（`$DSH/docs/subsystems/schedule.md:33-45,57-80`）。
- delivery targets：`session`（已有、非 archived、非 delegated child）、`new_once`（预留 Session id 后复用）、`new`（每次新建，pending targetSessionId 先持久化）（`$DSH/docs/subsystems/schedule.md:84-93`）。模型 `schedule_create` 的 `target` 取值是 `this_session`/`new_once`/`new`（运行时工具 schema）。
- 存储：`schedule` domain version 2，兼容 [1]，整 unit；JSON 路径 `<DSH_HOME>/storages/schedule.json`（`$PKG/dsh-schedule/README.md:79-82`；本机 `~/.dsh/storages` 下未见 `schedule.json`，应理解为尚未创建，不能据此推断服务未启用）。
- 投递：到期时作为 **user-role message（producer kind `schedule`）** 进目标 Session；one-shot 带 `schedule_id_json`、`occurrence_at`、`reminder_prompt_json`；批次只含最新 missed occurrence；回执 `{scheduledAt, deliveredAt, messageId, targetSessionId}` 表示 Session inbox 已持久化（**不是模型完成**）（`$DSH/docs/subsystems/schedule.md:124-142`；`$PKG/dsh-schedule/README.md:272-298`）。
- 限制：Host 必须运行；每 task 最小投递间隔 60s（newSessionIntervalSeconds 可提高，最高一周）；same-session recurring 共享一条 message；Host timer 驱动；`history` 最多 200 条/30 天（默认）；`schedule/changed` 是管理变更事件（`$DSH/docs/subsystems/schedule.md:131-142`；运行时 Event 目录）。
- 模型入口：`schedule_create/list/view/edit`（运行时工具）；工具 schema 只接受 RRULE 字符串（`schedule_create.rrule`），其它 timing 由 `ctx.schedule` 管理 API 表达（`$DSH/docs/subsystems/schedule.md:82`；运行时工具描述）。
- 对 RSI：可以用 `new_once`/`new` 的 schedule 做周期巡检/夜间评测；缺点是无“完成回调”给调度器，评测失败不会自动改 task；结果关联要靠 session 里的 deliveries 与你的域记录。需要 host 常驻，重启/停机只补最新一次（`$DSH/docs/subsystems/schedule.md:33,140`）。

### 4.4 Subagent 与 Workflow

- Subagent：`ctx.subagents`（named provider registry：`spawn`、`fork` in-process providers 在 Config 目录）是可续跑的本地子 Agent；`subagent` 工具启动**独立上下文**的激活，`subagent_fork` 继承已完成的历史；结果/消息通过 `send_message`/`wait_agent` 等交互（运行时工具；`$PKG/dsh-tool-subagent/README.md:12,28-34`）。
- **权限边界（关键）**：每个 in-process child 的 runtime-context 明确写：*“your permission scope was fixed when you were started and cannot be widened from inside this session — operations that require approval are rejected automatically”*（`$PKG/dsh-subagent/README.md:239-245`）。`ctx.userQuestions.ask()` 在 request 携带 agent 时会验证 live AgentRegistry，并**拒绝 `origin === 'subagent'` 的 Session**；错误信息要求把未决问题放进子代理的最终结果交给父级（`$PKG/dsh-user-questions/README.md:35,47`）。因此：**dsh-rsi 的子代理不能自己升级权限或向人提问；人类批准必须由 lead/parent 发起。**
- Subagent 的 provider capabilities 决定是否继承父 composition；`spawn` 可独立选 `agentPreset`，`fork` 继承 parent composition（`$DSH/docs/subsystems/subagent.md:148-152`；运行时工具）。
- Workflow：`ctx.workflowEngine.start({script, meta, args?, parent, signal?, subagentProvider?, maxTotalAgents?})`，plain JavaScript body（top-level await/return），helper `agent()/parallel()/pipeline()/phase()/log()`；`parent` 必填，所有 child 归属于它并走 subagent seam（cwd/lineage/depth）（`$DSH/docs/subsystems/workflow.md:13-37,98-121`；`$PKG/dsh-workflow/README.md:32-53`）。
- Workflow `result` 的 stopReason 是 closed union `completed|cancelled|error`；cancel/dispose 必须清理子进程/子 Agents；没整体 deadline（`$DSH/docs/subsystems/workflow.md:65-117`）。`workflow/*` 事件是 observe-only 数据快照（不含 live run、`workflow/end` 不含返回值），监听者 throw 不扩散（`:123-133`）。`tool-workflow` 在 parent session 写 `tool-workflow/run-start/run-end` 的 durable Chat records，但只是展示事实，执行所有权仍归 workflow（`:127-133`）。
- Workflow 工具可 `run_in_background: true` → 立即返回 `{kind:'background', jobId, runId}` 并注册为 owned `workflow` job（`$PKG/dsh-tool-workflow/README.md:42`）。**这仍受 jobs 的进程内生命周期限制。**

### 4.5 Jobs

- `ctx.jobs`（`@deepseek-ai/dsh-jobs` 抽象 seam；实现 `dsh-jobs-local`）是**进程内**后台任务 registry；工具 `job_output/job_list/job_kill`（运行时工具；`$PKG/dsh-jobs/README.md:28,53,126-128`）。
- Job 归属 owner Session：其他 agent 不能读/停；id 可预测，安全边界是 owner authorization，不是 id 保密（`$PKG/dsh-jobs/README.md:36-40,72-74`）。owner 的 live agent 必须匹配；agent disposal 会取消并等待 job（`$DSH/docs/subsystems/jobs.md:88-99`）。
- Owned job 会在 owner Session 写 log-only 的 `job/registered` / `job/settled`（由全局唯一 `jobId` 配对）；**settled 可能晚于 `turn/end`**；应用 teardown/崩溃可造成缺失 `job/settled`，缺失 = incomplete，不能伪造 finish time（`$DSH/docs/subsystems/jobs.md:25-31`）。时间戳是 registry commit，不是精确 CPU/进程边界（`:27`）。
- 输出在 bounded ring；模型侧读取（`job_output`）推进 cursor；独立观察用非消费的 `readAt`（`$PKG/dsh-jobs/README.md:90,126-128`）。
- 对 RSI：长 eval 可以用 job 并行，但 **DSH 重启/插件 HMR 卸载后 job 状态与输出可能丢失**（合同明确 in-process），因此评测必须把结果写入自己的 durable 记录（domain/Git）而不是只留在 job 输出里。`job_kill` 是取消，`remove` 是 registry API（不是模型工具）；不要把 job 记录当完整审计。

### 4.6 Worktrees

- `ctx.worktrees`（`@deepseek-ai/dsh-experimental-worktree`）创建/进入/退出/恢复 retained Git worktree；`enter_worktree({name?, from?})` 新建或进入已有，`exit_worktree()` 返回原来的 checkout；Web/Desktop 通过“Change requests & worktrees”（forge bundle）暴露这两个模型工具（运行时工具在；`$PKG/dsh-experimental-tool-worktree/README.md:12,28-37`；`$PKG/dsh-experimental-worktree/README.md:12`）。
- 默认目录 `<current checkout root>/.agents/worktrees/<name>`；创建会新建分支与 checkout，通过 `ctx.workingDirectory.set` 进入；`from` 解析成本地 commit（默认 HEAD），`fetch:true` 时只拉取指定 remote-tracking 分支；**staged/unstaged/untracked/ignored 源文件不会复制**（`$PKG/dsh-experimental-worktree/README.md:35-47`）。→ 想做 RSI 隔离实验，候选修改必须先 commit 到分支（或在进入后再应用 patch），否则不会被带进 worktree。
- 写入权限：Git 与目录分配走调用 Session 的 subprocess/sandbox 与现有 file policy；archive cleanup 不受限；链接 worktree 的 Git admin 目录需要 linked-worktree grant（`$PKG/dsh-experimental-worktree/README.md:57,99`）。`exit` 保留 checkout/branch；archive 时只有未引用且清理检查通过的 checkout 才被 `git worktree remove`（`:43-45`）。**worktree 不是 OS 级隔离；它只是 Git checkout + 现有 sandbox 的约束。**
- 模型工具只做创建/进入/退出；列目录、merge、删除 branch/checkout 不在 `enter/exit` 工具内（`$PKG/dsh-experimental-tool-worktree/README.md:86`）。

### 4.7 Commands 与 Skills

- **Commands**：`ctx.commands` 是人类命令注册表；`CommandDefinition { name, description, input?, recordInput?, handler(invocation) }`。handler 直接对 receiving agent 执行、**不把命令发给模型**；结果是 direct UI outcomes，不是 tool results/session events（`$DSH/docs/subsystems/commands.md:5,29-57,81-93`）；`command/run` 事件记录 invocation，`recordInput` 默认 true；`command/done` 可引用 `sourceEventSeq`（`:44-49,93`）。标准 preset 含 `/goal`（command-goal）和 `/compact`。→ 适合做“人类启动一次 RSI 循环/审批”的入口，不能当模型可调用工具。
- **Skills**：`ctx.skills`（`@deepseek-ai/dsh-skill`）是分层（host+per-scope）provider registry；本地 provider 根优先级：`<projectRoot>/.dsh/skills`(100) → `<projectRoot>/.agents/skills`(200) → `Config.customSkillDirs`(300) → `<dshHome>/skills`(400) → `<agentsHome>/skills`(500) → 配置的 bundled(600)（`$DSH/docs/subsystems/skills.md:64-77`）。`dsh-tool-skill` 把可用 skill 的 name+description 作为 durable `<system-reminder>` 在首个 pre-step 注入；之后每步按当前可见 catalog 比较并做替换/空 replacement（`:237-243`）。`skill({name})` 重新读取完整定义，返回 `<skill_content>`/`<skill_resources>`/`<skill_instructions>`；body-only 修改影响后续工具调用而不发 catalog message（`:243`）。→ 适合把 RSI 的“操作手册/流程”做成 skill，但**不要把状态放在 skill 里**；skill 不是事件源。

### 4.8 Agent Presets（被问到但容易误解的边界）

- `@deepseek-ai/dsh-agent-preset` 让一个 Session 的 child plugin 用 YAML 组合；definitions eager load，edits 影响**后续创建**的 Agents（`$PKG/dsh-agent-preset/README.md:12`）。registry 拥有 revision retention/release；live Agent 的 composition 保持不变（`:78`）。声明是纯数据，不提供目录/拷贝/删除能力（`:84`）。
- Plugin Manager **不能**编辑 agent preset 的 composition；agent-preset rows 对 UI/管理器 read-only（`$PKG/dsh-plugin-manager/README.md:31,194`）。因此 RSI 若要给模型新增工具，“挂在 preset 内”或“改 preset 定义”都需要单独的设计/人工流程（改 profile patch 或用 `ctx.agentPresets.register`/registry API 的代码路径），不能假设 plugin_manager 能改。当前 Desktop 的 `standard` preset 由 web-app patch 插入（`$PKG/dsh-web-app/presets/standard.patch.yml:1-10`；`$PKG/dsh-web-app/cordis.patch.yml:708-714`）。

---

## 5. 插件生命周期与自修改

### 5.1 Bundle / patch / profile 的真实形态

- **Profile**：命名 composition，存在 `$DSH_HOME`；保存 `package.json` 的 `dsh.profile.bundles` 有序列表、out-of-tree 依赖、以及用户自己的 `cordis.patch.yml`（`$DSH/docs/architecture.md:13-25`；本机 `~/.dsh/profiles/desktop/`）。
- **Bundle**：package 在 `package.json` 的 `dsh.bundle.patch` 指向 patch 文件（可为字符串或字符串数组；`dsh-base` 是单个，`dsh-web-app` 是数组，见 `$PKG/dsh-web-app/package.json` / `dsh-base/package.json` 的 `dsh` 字段）。Host-only bundle 最小 manifest 与 patch 示例见 `$PKG/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md:3-27`。
- **Patch dialect**（`$PKG/dsh-agent-preset/skills/dsh-doc/references/composition-reference.md:5-18`）：`insert: [rows]` 追加 rows（可插入 group id）；带 `id` 且无 `insert` 的 patch 覆盖已有 row，**`config` 是整体替换，不是 deep merge**；`disabled` 可 boolean/null/`!!js` 表达式；`!!js` 在 row 的注入激活后用插件 context 求值；`isolate` 映射服务 radius。`profile bundles` 顺序 + profile patch + `--patch` overlay 决定最终 precedence（`$DSH/docs/architecture.md:17-25`；`$PKG/dsh-app-boot/README.md:52-60`）。
- patch 也带来一个 RSI 相关注意点：修改 config 必须重述该 row 的**全部** config 字段，否则未写字段丢失（`$PKG/dsh-agent-preset/skills/dsh-doc/references/composition-reference.md:10`；`$PKG/dsh-base/cordis.patch.yml:5-10` 注释）。`Config` schema 用 `cordis_inspect Config.listConfigs({entry})` 读取后再写。

### 5.2 `plugin_manager` 的安装/卸载/更新能力与限制

- 服务 `ctx.pluginManager`；`plugin_manager` 工具的动作是 `list_plugins`、`list_bundles`、`set_plugin`、`set_bundle`、`install_bundle`、`remove_bundle`、`list_version_exemptions`、`set_version_exemption`（运行时工具 schema）；服务还有 `inspect`、`list_versions`、`updateBundle`、`waitForInstall`、`cancelInstall` 等 Remote 方法（运行时目录）。**宿主工具侧权限**：每个工具动作都要求 `danger-full-access` 或本次 call 的审批；在较低 sandbox 模式下 `ask` 需审批通过；`never`/拒绝/取消/无 answerer 则阻止执行；审批不改变 session 的 permission mode（`$PKG/dsh-plugin-manager/README.md:31`）。**当前委派会话的 approval 是 disabled、sandbox 为 workspace-write**（系统上下文）——因此我未调用其写操作；对 dsh-rsi 来说，“自动安装/启用”需要 Full access 或人工审批，不能假设后台自动批准。
- 工具动作结果与 profile 影响：profile 变更跨 session 持久化；安装的 Host 代码**在进程内运行，绕过 workspace 沙箱**；依赖 build scripts 的批准是另一个独立流程（`$PKG/dsh-plugin-manager/README.md:31,74`）。
- 安装语义：`install_bundle(spec, ...)` 走 launcher 提供的包管理器（`pnpm`）；先做 version compatibility 检查；失败时恢复 profile 的 `package.json` 与 `pnpm-lock.yaml`（安装失败不保证清掉已下载文件）；成功后默认启用新 bundle；`application` 是 live 与否的权威（`$PKG/dsh-plugin-manager/README.md:56,70,79,206-213`；`$PKG/dsh-agent-preset/skills/dsh-doc/references/plugin-development.md:18-20`；`$PKG/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md:75-77`）。**安装成功 ≠ 生效**：`dsh-doc` 要求以 `application` 与 `warnings` 判断，并在后验中实际调用/探测能力（`plugin-development.md:20`）。
- 热安装/升级：有 HMR 时安装新 bundle 会立即激活（dsh-doc `host-plugin.md:77`）；无 HMR 的 profile 返回 `restart-required`（plugin-manager README:14,31；hmr README:27）。
- 不能做：manager 不能禁用 management 组件、不能改另一个 profile、不能编辑 agent preset composition（`$PKG/dsh-plugin-manager/README.md:194`）；agent-preset rows 对 UI read-only（`:31`）。
- 服务方法 `updateBundle(name, version, ...)` **只接受更新版本，旧版本被拒绝**（README:60）——**没有“降级/回滚”专用 API**。Event 目录的 `plugin-manager/update-state` 说明更新失败时会重装被移除的版本（README:60 也描述该流程）。对 RSI 而言，回滚是“独立操作”，不是 `updateBundle` 的内建保证。

### 5.3 HMR 与“本地链接目录改文件后如何生效”

- HMR 行由 base bundle 在 `profileContext` 存在时启用（base patch `:27-32`）；**默认 `config.root: []`**：只监听 profile 配置（profile manifest / 两处用户 patch / --patch overlay）等显式配置监视，**不监听源码目录**（`$PKG/dsh-hmr/README.md:27-36,59-63`；base patch 注释 `:27`）。
- **源码模块监听**要显式把 `hmr` 的 `config.root` 设为如 `["."]`（HMR README:27-36）。当前 profile patch 未见 `hmr` 覆盖（本机只读观察），所以按默认不能期待“改 `.js` 后立即自动重载”。
- **但 profile recomposition 也会替换文件已变的插件**：HMR README 说由 HMR profile watches 或 Plugin Manager 驱动的 recomposition 会替换加载文件在 profile 目录下（包括 linked package target）已改变的插件；不需要 `root` source watching（`$PKG/dsh-hmr/README.md:49`）。dsh-doc 给出官方操作：**本地 link 目录 changed 后，再次调用 `set_plugin` 对该 row `enabled: true`（即使它已启用）会触发 recomposition**；`install_bundle` 对已安装 spec 返回 `already-installed` 且**不会 reload**（`$PKG/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md:77`）。所以真实生效路径是：**改文件 →（若需 client 重新构建）→ 调 `plugin_manager set_plugin(enabled:true)` 触发 recomposition → 实测变化**；或重启 Host。
- 替换机制：HMR 记录 profile 目录和 linked targets 的 module files（inode/size/mtime）；recomposition 时遍历 ESM links 与 CJS parent children，evict 变动的 modules 与 importers，停掉受影响 Loader entries，再由 app-boot 一次 `recomposeProfile()` 启动（`$PKG/dsh-hmr/README.md:65-71`）。HMR 不自己 import 新代码；所有 import 都走 Loader。
- **失败语义（关键）**：如果替换在“任何 stop 之前”失败，所有插件继续运行；但一旦已经 evict/stop，replacement import 或 start 失败就是激活失败，**previous code 不再运行**（不会恢复旧版本）；之后修复文件/依赖后会再次 import（`$PKG/dsh-hmr/README.md:69,113`）。后续操作会重试失败的 entry，直到修好。**因此热改 dsh-rsi 自身代码可能导致 dsh-rsi 消失且无自动回滚。**
- HMR 的限制：只跟踪静态 imports；动态 `import()` 的 stale module 下次调用才会评估新文件；`package.json`-only 改动不被检测（HMR README:109-110）；符号链接会增加比较范围，若 link 了 host 入口依赖（dsh-app-boot、Cordis、Loader）可能令 host module 进入 scope 并报 `restart-required`（`:111`）；replacement failure 后旧版不恢复（`:113`）；兼容性检查只在 DSH 组 rows 时做，**preset row / `ctx.loader.create()` 的 entry 在 HMR 替换时不查 compatibility**（`:114`）。
- 并发：`ctx.hmr.runExclusive` 串行化配置/模块变更，拒绝 nested transaction（`$PKG/dsh-hmr/README.md:59`）；HMR 不拿 package writer lock；Plugin Manager 的 package 操作在 HMR 队列之外；安装：pnpm 成功后才选 bundle；卸载：先 deselect/unload 再 pnpm（`$PKG/dsh-plugin-manager/README.md:126`）。

### 5.4 Config、ConfigEditor 与事件

- `ctx.config.resolveConfigByPackage(packageName)` 是只读 access 其他包的 synced Config；插件自己的 config 通过 `apply(ctx, config)` 收到（运行时目录 `config` 描述）。`cordis_inspect Config.listConfigs` 是 live Loader entries 的 projected schema（不是写 API）。
- `ctx.configEditor`：`entries()`、`configuration()`、`edit(entry, change)`、`editRow(entry, change)`、`insert({id,name,config})`、`remove(entry)`（运行时目录）；README 要求 Loader + profileContext；保存完整 raw config + profile rows，走正常 Loader path；home patch 覆盖时写入 home patch；`insert/remove` 只针对 profile patch；`remove` 只接受 profile patch 自己 insert 的行；写后该 row 必须 active（除非 switched off），否则 reject 并恢复先前文件；失败时恢复 previous document 并 reload previous patches（`$PKG/dsh-config-editor/README.md:26-37,45-47,71-77`）；不能保存 home-patch/CLI-overlay 添加的 entries；每次 edit 是整份 config override；只能编辑 profile root Include 唯一寻址的 entries（`:71-77`）。
- `configEditor` 是**真正的配置自修改通道**（无需依赖 `plugin_manager`）：一个 Host 插件若 inject 了它，就能改 profile/home patch 并让 Loader 重新应用。它是否经过审批？README 没有给 approval 要求；审批门只在 `plugin_manager` 工具层（§5.2）。**dsh-rsi 如果持有 configEditor，必须自己加审批/审计，不能靠 DSH 的 plugin_manager 工具门。**（推断/需 PoC）
- 与自修改相关的运行事件（运行时 Event.listEvents）：`plugin-manager/changed(change: PluginChange)`（manager 操作完成后 profile 插件/bundle/composition 变化）、`plugin-manager/operation`（一次 manager 调用开始/结束，parallel 订阅者不延迟管理）、`plugin-manager/install-log`、`plugin-manager/install-state`、`plugin-manager/update-state`；`hmr/change(url)`（被监视文件无模块/配置 handler）、`hmr/reload(reloads)`（模块替换加载完成）、`app-boot/config-reload`（profile patches 调和成功）。`plugin-manager/operation` 只记录受限字段，**raw specs/error text 被排除**（`$PKG/dsh-plugin-manager/README.md:134`）；direct CLI package ops 不发 service event（`:134`）。诊断日志在 profile `.plugin-manager/logs`（README:195），进行中 run 记录在 `.plugin-manager/run.json`（README:130）。
- 对本机的一个事实：`~/.dsh/profiles/desktop/node_modules/dsh-chrome` 是指向 workspace 的 symlink（`../../../../Project/dsh-plugin-build/dsh-chrome`），说明本 profile 确有 linked 样式插件；但本次没有验证其改动是否会触发 HMR（§8）。

### 5.5 自修改的“真实路径”总结（推断/工程建议）

1. **产物在 workspace**：改 bundle 文件 / 准备候选，不手改 `~/.dsh/profiles/*/package.json` 或 patch（AGENTS.md §3；`plugin-development.md:3-5`）。
2. **安装/切换**：`plugin_manager.install_bundle`（初次；要求 Full access 或人工审批）；或 `install_bundle`/`set_bundle` 切换已有 bundle。官方要求用 `application`/`warnings` 判定是否 live（`host-plugin.md:77`）。
3. **重载**：改 link 目录后，HMR 默认不 watch 源码（root: []）；通过 `set_plugin(enabled:true)` 触发 profile recomposition（dsh-doc）或等配置变更/重启；client 代码经 Client HMR。
4. **验证**：用 runtime `Tool.listTools` / `cordis_inspect` / 新会话实际调用验证；不要以“安装成功”当“能力生效”（`plugin-development.md:20`）。
5. **失败/回滚**：HMR 替换失败不会恢复旧代码；`updateBundle` 只升不降；没有内建 rollback 服务。工程上的补法是：把代码快照放在 Git，在 failure 后恢复已登记的 commit 文件再触发 recomposition/重启，并在实验记录里标注；**这条链路未验证，必须列入 PoC**。

---

## 6. 权限、审批、审计与遥测

### 6.1 `ctx.approval`

- `ApprovalOutcome` 封闭：`allowed-once | rejected | cancelled | unavailable`；**只有 `allowed-once` 是 grant**；缺失/非 owner/抛错/不符合的 answerer 都是 `unavailable`，调用方 fail-closed（`$DSH/docs/subsystems/approval.md:9-29`）。
- per-session policy：`ask`/`never`；`never` 在 service 内、分发 answerers 之前就确定返回 `rejected`，后注册的 `prepend` answerer 也不能绕过；effective value 是 session log 最后一条 `approval/policy` event（fallback 到 config）（`$DSH/docs/subsystems/approval.md:31-49`；`$PKG/dsh-user-approval/README.md:32,47-49`）。
- `ctx.approval.request(req)` **要求请求 Session 在 open turn 内**（否则抛错、不写审计）；每次 request 追加 `approval/asked` 与匹配的 `approval/decided`（log-only，不进模型 transcript）；request 不带 tool arguments（answerer 通过 callId 绑定已展示的 tool call）；`signal` abort → `cancelled`（`$DSH/docs/subsystems/approval.md:51-88`；`$PKG/dsh-user-approval/README.md:163-167`）。
- 限制：**没有 allow-always、remembered rules、revocation、grant store**；pending approval 是进程内、不持久（checkpoint 只恢复 policy 与 turn 状态，不恢复 pending promises/一次 grant；恢复不会重发问题或重放 runtime effects）；没有内置 answerer，部署不完整时 resolve 为 `unavailable`（`$PKG/dsh-user-approval/README.md:163-167`）。
- `ctx.approval.setPolicy(agent, policy)` 可切 policy 并把变更 queued 到下一步；runtime context 会以 `user/message` 快照写入模型可见上下文（`$DSH/docs/subsystems/approval.md:49,102-112`；`$PKG/dsh-user-approval/README.md:86`）。

### 6.2 `ctx.userQuestions`

- API：`ask(request)`、`askTimed(request, callId, timeoutMs)`、`answer(agent, callId, answer)`、`attachWait`、`watchTimeout`、`holdTimeout` 等（运行时目录）；`ask()` 阻塞到答复，`askTimed()` 前台超时后可以把问题放下让 agent 继续独立工作（问题保留可答复），`userQuestions` projection 从**已记录的 tool call、PTC dispatch 与 admitted user messages** 派生（`$PKG/dsh-user-questions/README.md:12,27-42,72`）。
- **它拒绝 subagent-origin 的 session 提问**；`ask()` 会验证 exact live Agent identity；agentless programmatic request 只对 unscoped local waterfall listeners 可用（`$PKG/dsh-user-questions/README.md:35`）。错误文本明确说 human interaction unavailable while calling agent is owned by another live agent；要求把未决问题放进子代理的 final result（`:47`）。
- 问题类型受词表限制：selectable options + optional custom text；没有文件 picker/diff 确认等更丰富形状；draft 文本不是 Host question persistence 的一部分。`userQuestions` projection 不存独立问题状态（`$PKG/dsh-user-questions/README.md:57-59,72`）。
- 对 dsh-rsi：**人工批准/询问必须有一个非 subagent 的 live agent（lead）来发起**；子代理 tool 列表里即使有 `ask_user_question`，调用也会因 origin 被拒。不要依赖子代理直接问用户。

### 6.3 权限/审计相关的 Session 事件能证明什么

- `approval/asked` + `approval/decided`：它们与 tool call 通过 `callId` 关联，log-only；可证明“某个 ask 发生过、结果是什么”，但不能证明模型看到了审批 UI；模型只看到最终 tool result 的 allowed/rejected/cancelled/unavailable 与 runtime-context 的 policy 文本（`$DSH/docs/subsystems/approval.md:86-88`；`$PKG/dsh-user-approval/README.md:146`）。
- `command/run`（可选 `rawInput`）+ `command/done` 可做人类命令审计（commands.md:44-49,60-93）。
- `job/registered`/`job/settled` 是 job 生命周期的 durable 证据，但可能缺失；时间戳是 registry commit（jobs.md:25-31）。
- `workflow/start/phase/log/agent-start/agent-end/end` 是 observe-only 快照，不是执行结果的值；workflow 工具结果才是返回值的权威（workflow doc:63-96,123-133）。
- Session 查询服务没有 per-plugin ACL（§1.2）；任何有 `ctx.sessionQuery` 的 Host 插件都能读全部会话。审计数据本身也是隐私数据。

### 6.4 Session telemetry / `session-telemetry/record`

- 捕获：coordinator 把每个 canonical session event 原样作为 ledger record（含完整 `event.data`；包括 `assistant/message`/`assistant/attempt` 的完整 compact stream）；ops records 是 `agent-error`/`shutdown`。记录 attributes 最少含 `session.id`、`session.format_version`、`event.type`、`event.seq`、可选 cwd/parent 等；`body` 是完整 payload 深拷贝（`$DSH/docs/subsystems/session-telemetry.md:24-60`）。
- `session-telemetry/record` 是 waterfall 的**唯一 redaction 扩展点**：seam 自身**不带任何规则**；没有监听者时记录原样到 backend；监听者 stack 变换 `next()`；抛错会 fail-closed 只拦下该条记录；只改导出副本，**从不改写 canonical session log**（`$DSH/docs/subsystems/session-telemetry.md:142-145,185-208`）。
- OTel backend（`@deepseek-ai/dsh-session-telemetry-otel`）：默认 `FEEDBACK_ONLY`——只有**新的、显式的反馈事件**才释放尚未 handoff 的 canonical prefix（包括上下文）；之后记录等下一次反馈；`DISABLED` 不构造 exporter；`FULL` 被拒绝，不是 alias；`sharing` 只报 feedback-only/disabled；由 `ctx.sessionTelemetry.emit()` 的直接调用在**所有模式**下都是 no-op，不能绕过 feedback 授权；父级反馈不授权子 session 导出，子级需要自己的反馈；模型请求、request headers、Session 创建/恢复、插件挂载或 HMR 都不授权 capture（`$PKG/dsh-session-telemetry-otel/README.md:14,36-39,78-80`）。
- 传输是 best-effort：cursor 标记 handed-off 而非 delivered；崩溃/重载可能丢，新对象 replay 可能重复；receivers 按 `(session.id, session.format_version, event.seq)` 去重；没有 durable outbox/自动重试保证；backend 不在时 feedback 本地记录不会自动重放（`$DSH/docs/subsystems/session-telemetry.md:60`；`$PKG/dsh-session-telemetry-otel/README.md:175-180`）。
- 也就是说：**telemetry 是出站合规/观测通道，不是本地评测证据总线**，也不能当完整审计（feedback-only 决定哪些前缀可能离开本机）。`ledger` record 是完整 payload，一旦导出隐私面很大；RSI 不应把自身的评测原始数据随意挂到 telemetry 上。当前环境变量 `DSH_TELEMETRY_OTLP_URL` 与 `DSH_TELEMETRY_DISABLED` 均未设置（本机环境观察，仅存在性检查）；base bundle 的 OTel 行在 Config 目录（`session-telemetry-otel`）存在（运行时确认）——本机是否实际发送取决于 profile config/launcher，未实测。

### 6.5 哪些数据适合做评测证据，哪里会踩隐私

**可用的证据（都可从 session log/只读查询重建）**：

- turn 级结果：`turn/end.reason`（completed/aborted/error/max-tokens/interrupted/forked）（`$DSH/docs/subsystems/session.md:995-1040`）；
- step/工具调用：`tool/call`/`tool/result` 的 name/callId、`result.isError`、`result.error{name,code,reason?}`；`tool/result.meta`；`turn/end` 的 error（`$DSH/docs/subsystems/session.md:101-130`）；
- 成本/用量：`assistant/message.usage` 与 `assistant/attempt` 的 stream/usage 证据（`$DSH/docs/subsystems/session.md:76-100,809`）；
- 路由/工具 schema：`request/header`（provider/model/tool schema 快照）与 `request/context`（route/capacity）（`$DSH/docs/subsystems/session.md:132-147,180-223`）；
- 审批：`approval/asked/decided`（log-only）；命令：`command/run|done`；job 生命周期：`job/registered|settled`；workflow：`workflow/*`（observe-only）。
- **不应当当作可靠证据**：`agent/status`、`agent/inbox/*`、`agent/assistant-stream` chunk（process-local transient）、`domain/changed`（进程内）、session projection 缓存（派生/可被 checkpoint 版本失效）、telemetry（feedback-only/可能丢重）、job 进程内状态（非持久）。`agent/error` 是 live 事件，但错误也可从 durable `turn/end`/`assistant/attempt` 得到（`$DSH/docs/agent-lifecycle.md:84-90`）。

**隐私风险（按严重度）**：

1. session log 含完整 prompt、assistant stream（可能含 reasoning）、tool arguments（原始 JSON 字符串）、tool results（可能包含文件内容/命令输出/网络响应）、cwd/parent/agentPreset 等。原始 log 是**高敏数据**，不可整段贴到 GitHub issue 或 Git。
2. `sessionQuery.listSessions/readSession` 可读所有本机 Session（无 per-plugin ACL）；`projectionCache`/`workspace`/`schedule`/`rsi` domains 都可能含标识符和业务数据。
3. telemetry ledger record 的 body 是完整 event.data，`session-telemetry/record` 默认无 redaction 规则；OTel 导出由 feedback 授权完整前缀（可包括 feedback 之前的上下文）（`$PKG/dsh-session-telemetry-otel/README.md:14,139`；`$DSH/docs/subsystems/session-telemetry.md:60,142-145`）。
4. `plugin_manager/operation` 特意排除 raw specs/error text（README:134），但 package 安装日志与 `.plugin-manager/logs` 仍可能存在本机；`session-log-deepseek` 的 upload exclusion 只对 DeepSeek session-log contribution 生效（`$DSH/docs/subsystems/session.md:1115-1136`），不等同于 OTel 或不等于你的 RSI 存储。
5. 落盘到 Git 的评测证据应当用**引用 + 派生指标 + 脱敏摘录**（sessionId、seq、turn/step/callId、tool name、error code、hash），不要把完整 tool/result 内容或用户提示词原样写进 Git；如确需摘录，另做脱敏与最小化。

---

## 7. 对 dsh-rsi 最重要的 10 条硬约束 / 可用原语

1. **模型可见即已记录；Session log 是会话事实源。** 任何会被模型看见的 RSI 上下文/结果都必须经已记录路径（工具结果或 `user/message`）进入 log；只塞进内存/局部 prompt 会破坏可重建性。（`$DSH/docs/architecture.md:124-132`；`$DSH/docs/subsystems/session.md:5`）
2. **外部插件不要新增 Session 事件类型，也不要调用 `appendPluginRecord`。** 前者被工作区规则明令禁止且会改 on-disk format；后者只属于仓库内 `packages/experimental/`，记录不可进模型表面（`/Users/suriel/Project/dsh-plugin-build/AGENTS.md` §3；`$PKG/dsh-session-store/README.md:139-145`；`$DSH/docs/subsystems/session.md:1058-1107`）。RSI 的跨会话记录应放自己的 domain 或 Git，并以坐标引用 session。
3. **外键靠 `(sessionId, seq [, turn, step, callId])` 自建，没有内置关联字段。** 用 `ctx.sessionQuery.readEvent/readSession/traceSession` 回验；在宣称“已持久引用”前 `ctx.sessions.flush(session)`；SessionHeader 无任意 metadata 字段可用。（`$DSH/docs/subsystems/session-query.md:377-512`；`$DSH/docs/subsystems/persistence.md:137-197`；`$PKG/dsh-session-store/README.md:159-161`）
4. **全文会话搜索默认关闭。** 当前 base/web 配置 `session-query-sqlite` 为 `openAt: never`/`:memory:`，`searchSessions/searchEvents` 会 `SESSION_QUERY_SEARCH_DISABLED`；精确读/`filterEvents` 可用，RSI 需自建可重建索引或显式请用户改配置。（`$PKG/dsh-base/cordis.patch.yml:158-170`；`$PKG/dsh-web-app/cordis.patch.yml:22-30`；`$DSH/docs/subsystems/session-query.md:341-365`）
5. **`storageDomain` 是合法的宿主长期状态原语，但不是 Git 替代品。** zod schema + version + 串行 write-chain + 持久化后 `domain/changed`，适合索引/游标/短期状态；JSON backend 无跨进程锁、无跨表事务/二级索引、无迁移 runner、`domain/changed` 仅进程内；`$DSH_HOME/storages` 不在 Git 历史里。**建议：Git 做权威 RSI 工件与评审，domain 做可重建索引，session log 做会话事实。**（`$DSH/docs/subsystems/storage.md:5-170`；`$PKG/dsh-storage-json/README.md:142-145`；`$PKG/dsh-storage-domain/README.md:147-148`）
6. **工具扩展用 `ctx.tools.register(defineTool({...}))`；审批/guard 是单向收紧。** `pre-execute` 不能重写参数；`ask` 仅 `allowed-once` 放行，缺 answerer fail-closed；guard 只能 deny；post 只能改 content 或 value（或 block）；`tools/result` 只读。**不要用 content 替换来“保密” canonical value**——要 block 或替换 value。（`$DSH/docs/subsystems/tools.md:628-659,835-977,1113-1128`；`$PKG/dsh-tools/README.md:34-62`）
7. **外键到 agent 作用域用 `agent.ctx`/setup 的 `agentCtx`，生命周期自动 unwind；`agent/created` 是 serial await，不能 await `whenIdle()` 或自身 disposal。** `agent/turn-stopping` 是 serial 无 next 的 turn 结束前检查点，不是持久化事务边界；每步 durable 证据仍以 `turn/end`、`step/*`、`tool/*`、`assistant/*` 为准。（`$DSH/docs/subsystems/core.md:22-41,66-67,869-912`；`$DSH/docs/agent-lifecycle.md:68-90`）
8. **Goals 是“同一会话内的单目标自动续轮”，不是跨会话调度器，也不是 evaluator。** Durable state 只来自 session log；自动继续由 `dsh-goal-round-driver` 在 whole-agent idle 且后代 settle 后驱动；activation 是进程内、resume/fork 后 disarm、要 human-authorized resume；完成/阻塞由调用者声明，无独立 evaluator certification；默认 round cap 256，不是 token/费用预算。用 goal 驱动 RSI 循环时必须由自己的 eval 记录判定成败。（`$PKG/dsh-goal/README.md:12,70-72,97-109,157-161`；`$PKG/dsh-goal-round-driver/README.md:12,49-57,71,128`）
9. **Schedule 是 Host 级持久原语，真实包是 `dsh-schedule`，没有独立 `reminders` 服务；它证明的是 inbox 持久化，不是 task 成功。** Targets `session/new_once/new`；到点作为 `user/message`（producer `schedule`）进目标 Session；Host 必须运行、最小 60s/任务间隔、错过的 occurrence 只补最新一次；jobs 则是进程内，重启后不保留。用 schedule 做周期评测/巡检，用 `tool/result`+log 判结果。（`$DSH/docs/subsystems/schedule.md:5,33-45,84-142`；`$PKG/dsh-schedule/README.md:79-82,272-298`；`$DSH/docs/subsystems/jobs.md:25-31`；`$PKG/dsh-jobs/README.md:126-128`）
10. **委派不扩权；子代理不能向人提问/审批。** 子代理运行时上下文固定权限，要求 approval 的操作自动拒绝；`ctx.userQuestions.ask` 明确拒绝 `origin: subagent`；需要人类决策/审批时只能由 lead（或其它非 subagent 的 live agent）发起，子代理把未决问题放进最终结果。**自修改（plugin_manager/configEditor/HMR）是宿主级特权，必须由人类批准并在 dsh-rsi 内再设自己的门。**（`$PKG/dsh-subagent/README.md:239-245`；`$PKG/dsh-user-questions/README.md:35,47`；`$PKG/dsh-plugin-manager/README.md:31`）

> **自修改保命条款（不计入上面 10 条）**：安装/重载/回滚没有银弹——`dsh.bundle.patch` + profile bundles；HMR 默认 `root: []` 不监听源码，本地 link 改文件后要靠下次 profile recomposition（官方建议 `set_plugin(enabled:true)`）或重启；替换失败不恢复旧代码；`install_bundle` 对已安装 spec 不 reload；`updateBundle` 拒绝旧版本；没有内建 rollback 服务。**改动前必须留可恢复的 Git commit，并在改后实测能力。**（`$PKG/dsh-hmr/README.md:27-49,65-77,109-114`；`$PKG/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md:75-77`；`$PKG/dsh-plugin-manager/README.md:60,194`）

---

## 8. 仍需 PoC 验证的清单

> 以下都是在当前会话**没有实际执行写操作 / 没有做能力端到端调用**的项目；每项写明验证方法。按对 dsh-rsi 的优先级排序。

| # | 待验证问题 | 建议 PoC | 成功判据 / 记录 |
|---|---|---|---|
| 1 | `sessionQuery.searchSessions/searchEvents` 在本 profile 是否真的抛 `SESSION_QUERY_SEARCH_DISABLED`；精确读在冷 session 上是否可用 | 对一份冷 session 调 `listSessions`、`readSession`、`filterEvents`、`readEvent`；尝试一次 search 并捕获错误码 | 确认搜索错误码；在验收记录里写明“检索需自建索引” |
| 2 | `storageDomain` 在真实 Host 插件里 open/write/read/close；路径、版本、重启恢复、并发 | 用临时插件（或单元态 Context）`defineDomain` 后 `ctx.storageDomain.open`，写到 `~/.dsh/storages/<domain>.json`；重启后读；另起进程同时写同一 unit | 记录实际文件名/schema；验证 `already-open`/`invalid-record`/`version-mismatch` 行为与无跨进程锁的后果；不写真实用户数据 |
| 3 | 工具 `output.presentationMeta` 是否原样进 `tool/result.meta`，以及 PTC root 下的行为 | 一个最小 `defineTool`，返回 `{evalRunId}` 并输出 `presentationMeta`；调用后 `sessionQuery.readEvent` 找该 `tool/result` | 确认 meta 持久化可回查、不进模型 token；PTC 下子调用有 `tool/ptc-dispatch` 记录 |
| 4 | `tools/pre-execute`/guard/`ctx.approval` 的真实串联（`ask`、`never`、无 answerer、`allowed-once`、cancel）及错误码 | 注册一个只读试验工具 + 不同 policy 的测试 agent；记录 `approval/asked|decided` | 确认 `APPROVAL_REJECTED`/`UNAVAILABLE`/`CANCELLED` 与 fail-closed；确认 pre 不能改参数 |
| 5 | 子代理内 `ask_user_question`/`ctx.userQuestions.ask`/需要 approval 的 tool 的精确错误；`origin` 检查 | 在测试子代理里分别调用；读其 runtime context 和 parent/child headers | 记录错误文本/错误码；验证只能由 parent 发起审批/提问；确认 `parentSession`/`origin`/`delegationDepth` 可查 |
| 6 | `agent/ctx` 生命周期下注册的清理顺序（`agent/created`、turn-stopping、disposed） | 测试插件在 `agent.ctx.tools.register`、`ctx.effect`、`agent/created`、`agent/turn-stopping` 各打点；创建/销毁一次 agent | 确认“agent 局部注册在 disposal 前 unwind、创建 listener await 期间 queue 不启动、turn-stopping 后 turn/end 顺序” |
| 7 | Goals 自动续轮真实行为 + resume/fork disarm + round cap + 成本 | 测试会话 create_goal→等 driver→手动 resume/pause；读 `<goal_round>` user/message 与 turn 次数 | 确认只有 whole-agent idle（且 descendants settle）才开轮；确认无 evaluator；记录 token usage |
| 8 | Schedule 的 target 类型、delivery 消息与 `history` 回执 | 在测试 profile 用 `ctx.schedule.create`（new_once / this_session）及 `schedule_*` 工具；检查 `schedule.json`、目标 session 的 user/message source、history | 确认 target 限制（subagent child 不能作 session target）、due 合并、receipt 语义（inbox 持久化 ≠ 成功） |
| 9 | 本地 link bundle 的 HMR/重载真实路径与失败语义 | 在非生产测试 bundle 里：改一个工具描述/返回值 → `plugin_manager set_plugin(enabled:true)` → `Tool.listTools`/实际调用；再故意 import 失败 | 确认需 recomposition、`root: []` 不监听源码、失败后旧版不恢复；确定“恢复 Git 版本→recompose”的可行命令与窗口 |
| 10 | `configEditor.edit`/`editRow`/`insert`/`remove` 的真实效果与写入位置；失败恢复 | 在测试 profile 对无害配置做 edit → 验证 home/profile patch；再制造一次 invalid config | 确认只 root Include 唯一 entry 可改、写后必须 active、失败会恢复 prior doc 并 reload；**确认它没有审批门** |
| 11 | 直接调用 `ctx.pluginManager.installBundle/removeBundle` 是否绕过工具层审批；目录写入锁与并发 | 测试 Host 插件里直接调用 manager（只对测试 profile）并观察权限/锁；同时从 UI 操作 | 确认 `plugin_manager` 工具的审批是否也约束直接 service 调用（预期不约束）；若否，dsh-rsi 必须在自身上游设门 |
| 12 | HMR 失败/半更新对工具契约和正在运行的 turn 的影响 | 试验：先有一个进行中的 tool call，再替换插件；观察旧/新工具与 Session 事件 | 确认 HMR 会 stop 受影响 entries、失败后不恢复旧代码；评估 RSI 是否只能在 idle 边界发布 |
| 13 | Session 遥测真实配置/redaction 与 `session-telemetry/record` 行为 | 在测试环境挂一个 redaction listener；触发 feedback 模式；检查 record 与是否导出；`ctx.sessionTelemetry.emit` 直接调用 | 确认 record 是否被转出、默认无 redaction、emit no-op、best-effort 丢重；不要用真实用户反馈做测试 |
| 14 | `sessionQuery`/`sessionProjections` 的读取权限边界与跨 profile 数据范围 | 检查运行时 `sessionQuery.listSessions` 是否能看见其他 workspace/profile 的会话；projection keys 是否全局注册 | 确认“同进程插件可读所有本机会话”；决定 RSI 的隐私最小化策略与 retention |
| 15 | Worktree 的实际写入/提交权限与未提交文件行为 | 在测试仓库用 `enter_worktree`：先留有未提交改动再创建、进入后 `git add/commit`、`exit_worktree`、archive 清理 | 验证 uncommitted 不复制、linked-worktree grant 下提交是否可行、archive cleanup 只删干净 checkout |
| 16 | 自建 RSI link 记录的端到端回验（eval/issue ↔ session） | 用 `tool/result.meta` 或 domain 记录关联一次测试 run；再 `sessionQuery.readEvent` 逐条验证；模拟 log 缺失/seq 失效 | 确认引用可校验、可重建、不会因 session 被重写/迁移失效；明确 retention 与失败策略 |

### 8.1 仍未验证 / 存疑点

- **“本机 profile 没有启用 session-query 搜索”** 是从 `dsh-base`/`dsh-web-app` patch 与 profile patch 人工核对得到，没有调用搜索接口证实错误码。
- **HMR 在本机 Desktop profile 的实际生效范围**（root 默认空 + 配置 watch 是否开启、`set_plugin(enabled:true)` 是否立刻重载 linked 目录）未实调；`dsh-chrome` 的 link 只是观察。
- **`ctx.configEditor`/`ctx.pluginManager` 的直接服务调用是否绕过工具层审批**没有实测，但从 API/README 找不到审批门；应视为不可依赖。
- **`tool/result.meta` 是否能由普通 `defineTool` 通过 `output.presentationMeta` 写入**，文档分别描述了 `presentationMeta`（tools.md:15-22）与 tool/result.meta（session.md:111-130），未做实测串通。
- **`ctx.sessionQuery` 对不在本机/不可读 persistence 的 Session 的错误**、以及 `sessionQuery` 对跨 profile 会话的实际可见范围，未实测。
- **`agent/turn-stopping` 与 job/后台任务完成时序**、`job/settled` 晚于 `turn/end` 的常见程度，未用真实 session 统计。
- **Session telemetry 是否在本机实际导出/是否开启 feedback-only**：环境变量看未设置，base 行在 Config 目录；但未触发 feedback、未查看 exporter 目标，本文不作“正在发/未发”的断言。
- **`sessionId`/`seq` 跨 Session 格式迁移是否保持**：`SessionSeq` 在逻辑 log 内稳定，但格式迁移会生成新 generation（`$DSH/docs/architecture.md:128`）；RSI 的引用应绑定迁移后逻辑 seq 并记录 format version（PoC 16）。
- **Agent Teams、Plugin Market、Auto-review 等配置行存在/不存在是否等于“模型可见”**：不要从 Config 行或安装目录推断；以 `Tool.listTools`、`Service.listService` 与实测为准（本次 team_* 工具就不在当前 scope 的工具列表里）。

---

## 9. 复核命令与来源索引（摘要）

- 版本：`cordis_inspect` → `{platform:"host", provider:"Runtime", method:"getVersion"}` → `{"version":"0.3.0-rc.5"}`。
- 运行时服务：`{platform:"host", provider:"Service", method:"listService"}`（无参 directory）；事件：`{provider:"Event", method:"listEvents"}`；Config：`{provider:"Config", method:"listConfigs", input:{limit:100, offset:*}}`；本 agent 可见工具：`{provider:"Tool", method:"listTools"}`。
- 安装版文档/包（本文引用最多的）：
  - `$DSH/docs/architecture.md`、`$DSH/docs/agent-lifecycle.md`、`$DSH/docs/tool-execution-pipeline.md`
  - `$DSH/docs/subsystems/session.md`、`session-projection.md`、`session-query.md`、`storage.md`、`tools.md`、`system-prompt.md`、`goal.md`、`schedule.md`、`workflow.md`、`jobs.md`、`commands.md`、`skills.md`、`session-telemetry.md`、`approval.md`、`persistence.md`、`core.md`
  - `$PKG/dsh-session-store/README.md`、`dsh-session-projection/README.md`、`dsh-storage-domain/README.md`、`dsh-storage-json/README.md`、`dsh-app-boot/README.md`、`dsh-tools/README.md`、`dsh-hmr/README.md`、`dsh-plugin-manager/README.md`、`dsh-config-editor/README.md`、`dsh-user-approval/README.md`、`dsh-user-questions/README.md`、`dsh-subagent/README.md`、`dsh-goal/README.md`、`dsh-goal-round-driver/README.md`、`dsh-schedule/README.md`、`dsh-jobs/README.md`、`dsh-workflow/README.md`、`dsh-tool-workflow/README.md`、`dsh-experimental-worktree/README.md`、`dsh-experimental-tool-worktree/README.md`、`dsh-session-telemetry-otel/README.md`
  - Bundle patches：`$PKG/dsh-base/cordis.patch.yml`、`$PKG/dsh-web-app/cordis.patch.yml`、`$PKG/dsh-web-app/presets/standard.patch.yml`
  - 安装版 dsh-doc 参考（属于 0.3.0-rc.5 安装）：`$PKG/dsh-agent-preset/skills/dsh-doc/references/plugin-development.md`、`host-plugin.md`、`composition-reference.md`

> 备注：本文的运行时观察是 2026-12-26 的快照；安装版路径行号以 DSH 0.3.0-rc.5 为准。升级 DSH 后应重新跑 §9 的探针并更新行号，尤其是 `Config`/`Tool` 目录、preset 挂载与 HMR 规则。
