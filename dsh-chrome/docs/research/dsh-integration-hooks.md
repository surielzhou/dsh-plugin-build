# DSH 接入形态与审批钩子

> 调研日期：2026-12-24（Asia/Shanghai）
> 目标版本：DSH **0.3.0-rc.5**，desktop profile，macOS。
> 安装版：`/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/`（manifest `@deepseek-ai/dsh@0.3.0-rc.5`；`cordis_inspect` 的 `Runtime.getVersion` 也报 `0.3.0-rc.5`）。
> 源码基线：deepseek-harness 标签 `dsh-v0.3.0-rc.5`，commit `42235f1263a2e7bd2e07617d27f498dcbb77a261`。安装版文档/源码与此一致；`ctx.browserUse` 相关实验包**不在**本机 app.asar 中，该部分用同 tag 源码与 npm `0.3.0-rc.5` tarball 核对。npm 的 `alpha` 已是 0.4.0-alpha.1，不能拿 master / alpha 当这个版本的事实。

本文路径写法：`docs/...` 指安装版 `…/@deepseek-ai/dsh/docs/...`；`dsh-tools/...`、`dsh-user-approval/...`、`dsh-cua/...` 指安装版 `…/@deepseek-ai/<包>/...`；`browser-use-runtime/...` 指 GitHub 同 tag 的 `packages/experimental/browser-use-runtime/...`。

---

## TL;DR

1. **最省改造的接入形态是一个 Host 插件（bundle）**：用 `ctx.tools.register(defineTool(...))` 注册原生 `chrome_*` 工具，工具执行时调本机桥。**不要**为 `ctx.browserUse` 再包一层 provider，也不要以 MCP 为主路径：两者都不省事，且 `ctx.browserUse` 本身只提供一个独占名字槽，不提供 per-Session 能力。
2. 强制拦截的 choke point 是 **`tools/pre-execute` waterfall**：只看 `chrome_*`，不信任模型自报的 origin（要拿桥的权威上下文）→ `allow` / `deny` / 走确认。硬拒绝另用 **`ctx.tools.guard`**（同步、只能拒绝、不可被后面的 listener 翻盘）。
3. 内置的 `ctx.approval` 确认 UI **只有 Allow once / Decline 两选**（文案由 `reason` / `displayReason` 提供），没有站点级选项；`ApprovalOutcome` 是闭合的 `allowed-once | rejected | cancelled | unavailable`。它的 `approval/asked` + `approval/decided` 是现成的、log-only 的持久审计事件。
4. 要实现 **Allow once / Allow for this site / Allow for all sites / Decline**，走 **`ctx.userQuestions.ask`**：任意单选项列表、通用提问卡即可返回用户选中的 label。**不需要写 Client 插件**（用的是已安装的 `dsh-client-ui-user-questions` 通用提问 UI）。但：它不对应 `approval/*` 审计事件；且对 subagent 直接抛 `DELEGATED_CALLER`。
5. 带「记住我的选择」复选框、风险 warning 的固定审批卡（`conversation.approval.card`）是**共享 UI 工厂**，但当前唯一消费者 `dsh-cua` 的 Client 只认自己的两个 question id（`cua-app-access`、`cua-system-input`）。**要 Codex 式内联卡片 / 记住勾选 / 站点管理页，才需要自己写 Client 插件；Host-only 的 v1 不需要。**
6. **子 Agent 拿不到人工确认**：委派时子 Session 的 `approval/policy` 被固定为 `never`（`ctx.approval.request` 直接 `rejected`，不弹窗），`ctx.userQuestions.ask` 对 subagent 抛 `DELEGATED_CALLER`。所以第一版应当**不把 chrome 工具暴露给 subagent**（`agent.ctx.tools.restrict({ deny: [...] })`；全局注册对子 Agent 可见，agent 作用域注册的子级并不继承）。
7. **状态/审计不改 Session 事件类型也能做**：profile 级 allowlist/deny list/审计用 `ctx.storageDomain`（`defineDomain` + `open`，CUA 的 `permission-store` 是同款先例）；单次调用的 origin/动作/决定可放进 `ToolExecutionSuccess.meta`（随 `tool/result` 落盘）；`ctx.sessionProjections` 只能从既有事件折叠出视图，不是写入路径；`appendPluginRecord` **不对外部插件开放**（只允许仓库内 `packages/experimental/` 的包）。

---

## 1. 三种接入形态速览

| 形态 | per-Agent 生命周期与作用域 | 审批/策略 | 系统提示词 | 结论 |
|---|---|---|---|---|
| **Host 插件 + `ctx.tools.register` 原生工具** | `agent/created`（串行、awaited）、`agent.ctx.effect`、`createScope(ctx, agent)`、`ctx.tools.restrict`、`AgentToolRegistry.set(agent, names)`；`exec.agent` 直接可见 | 全部走 DSH 工具流水线：`tools/pre-execute` → approval → guard → execute | `ToolDefinition.description` / `guidance`；`ctx.systemPrompt.section()` | **推荐**：一个包，改动面最小 |
| **`ctx.browserUse` provider** | 服务自己**没有** per-Session API；要自己做，或用实验库 `SessionResources` + `mountSessionMcp`（官方三个 provider 就是这样） | 同流水线 | 同流水线 | 仅当要对齐“官方 browser provider”概念时才值得；多一份实验依赖和一个独占槽 |
| **`dsh-mcp-client` 挂一个 MCP server** | 默认是一个连接全局共享；要 per-Agent 只能在 agent 作用域里自己 mount `McpClientHost` | 同流水线；但 `tools/call` 不携带 `agent`/Session，要另加 Host 策略插件 | 服务器 instructions 可进提示词（按作用域） | 备选/验证用；多进程、多协议、多一层，仍要写 Host 策略插件 |

---

## 2. 事实与证据

### 2.1 Host 插件 + 原生 `ctx.tools.register` 工具

- 一个 Host 插件 bundle 的入口：`export const name` / `export const inject = [...]` / `export const Config` / `export function apply(ctx, config)`，或默认导出 Service 类；bundle 用 `package.json` 的 `dsh.bundle.patch` 插入插件行。注册一律用 `ctx.effect` 或 `ctx.on`，卸载时回收（dsh-doc `references/host-plugin.md` 64–67 行）。
- `ctx.tools.register(tool)` 返回精确 disposer；`ToolDefinition` 需要 `name`、`description`、`parameters`、`output: { schema, render, presentationMeta? }`、`execute(args, exec)`；可选 `timeoutMs`、`guidance`、`isConcurrencySafe`、`presentCall/presentResult`。`defineTool` 负责参数/输出校验与类型推断（`dsh-tools/README.zh.md` 33–68 行；`docs/subsystems/tools.zh.md` 9–143 行）。
- **作用域**：默认（无作用域上下文）调用 `ctx.tools.register` 是全局贡献，**所有 Agent（包括子 Agent）都看得见**。按 Agent 提供工具有两条路：
  - 用 `createScope(ctx, agent)`（`@deepseek-ai/dsh-scope`）造该 Agent 的 scope，在 `scope.ctx.tools.register(...)`：只对该 Agent 可见，随 scope dispose 撤销。官方 browser runtime 就是这么按 Agent 挂 MCP 的（`browser-use-runtime/src/mcp.ts` 156–205 行）。
  - `AgentToolRegistry`（`@deepseek-ai/dsh-tools/pipeline` 导出）：`ctx.tools.include(registry)` 一次，然后 `set(agent, names)` 指定每个 Agent 看得见的工具；`set` 只影响那一个确切 Agent，不包含其后代（`dsh-tools/src/agent-tools.ts` 16–50 行；README 84–88 行）。要配合 agent 创建/恢复/预设切换/插件加载时已有 Agent 来 `set`。
  - **`ctx.tools.restrict({ allow?, deny? })`** 只作用于“继承来的工具”（全局 + 祖先 scope），本 scope 自己注册的不受影响；`allow` 必须是继承到的名字，`deny` 可以接受当下不存在的名字。限制交集组合。用它把 subagent 的 chrome 工具遮掉最省事（README 90–92 行；`docs/subsystems/tools.zh.md` 238–254 行）。
- **per-Agent 生命周期**：
  - `agent/created` 是 **serial** 事件，`listeners` 被 await 后才完成创建、放行排队输入；payload `{ agent, source, signal? }`（`cordis_inspect` Event 目录；`docs/subsystems/core.zh.md` 883–901 行）。
  - `agent/disposed`（emit）可用于观察；但注册在 `agent.ctx` 上的 disposer 在 `agent/disposed` 之前就已执行，所以最稳的清理是 `agent.ctx.effect(() => async () => …)`（`docs/core-guidelines/backend.zh.md` 68 行）。
  - 状态 key 必须用**确切的 `Agent` 对象**（`WeakMap<Agent,…>` / `Map<Agent,…>`），不要只按 `SessionId`：resume 会造一个新的 Agent 实例（`docs/subsystems/browser-use.zh.md` 19–31 行；`browser-use-runtime/src/index.ts` 的 `SessionResources` 就是按 Agent 键控）。插件激活时还要遍历 `ctx.agents.list()` 给已存在的 live Agent 补上状态（`dsh-tools/README.zh.md` 88 行）。
  - **`agent.ctx` 的注册只属于该 Agent**：scope 文档明说“通过 `agent.ctx` 注册的工具只对该 agent 可见”（`packages/core/scope/README.zh.md` 27 行）；agent loop 用 `createScope(loopCtx, this)` 建立 Agent scope，没有传 `options.parent`（`packages/core/agent-loop/src/agent.ts` 146 行）。scope 文档说的“子作用域继承祖先贡献”要 `bindScopeParent` 显式绑定；rc.5 的 Agent scope 没有这种绑定。因此 agent 作用域注册的工具不会传给 subagent，而**全局**注册会。
- **执行上下文**（`tools/pre-execute`、guard、工具体都能拿到）：`ToolExecution` 有 `name`、`arguments`（已解析、已冻结）、`callId`、`rootCallId`、`agent`、`toolStep`、`parent`（PTC 嵌套调用）、`definition`、`host`、`signal`。`ToolExecution` 没有“当前网页 / origin / 验过的动作”这类业务上下文——**这些只能由我们的桥返回，绝不能取模型参数里的 `url/origin` 当授权依据**。
- **系统提示词**：
  - 首选把用法写进 `description` 与参数描述；`guidance` 是“老工具”的可选 literal 段，只有该查看作用域能解析到这个 definition 时才渲染。文档明确**不鼓励**给新工具加 guidance（`docs/subsystems/tools.zh.md` 72–77、152–179、307 行）。
  - 需要单独一节时用 `ctx.systemPrompt.section({ name, order, text })`（scope-aware，相同 name 最近作用域胜出）；order 用 `ctx.systemPrompt.getSectionOrder('TOOL_COMPUTER_USE' | 'MCP_SERVERS' | …)` 取已有位置名，或自定义数值；支持 `replacement` / `retirement`。`ctx.systemPrompt.context()` 是另一个“动态运行时上下文”渠道（`docs/subsystems/system-prompt.zh.md` 40–120、134–170 行）。
  - `tools/change` 会通知工具可见性变化；切到 PTC 根后直接工具变成 `run_code` 程序绑定，`guidance` 跟着可见性走。
- **取消、超时与清理**：`exec.signal` 是调用方拥有的 `AbortSignal`，工具必须观察它并等自己的活停稳；注册表会重新融合调用方 signal，`tools/execute` 包装器不能移除它；**不会硬杀同进程代码**。可声明 `timeoutMs`（由 `dsh-tool-call-timeout-policy` 的 wrapper 执行）；`tools/execute` 可包超时/重试/指标。取消前未开始 → `ABORTED_BEFORE_DISPATCH`，开始后 → `ABORTED`（`docs/subsystems/tools.zh.md` 543–545、622 行；`dsh-tools/README.zh.md` 138 行）。
- **并发**：只有 `isConcurrencySafe(args)` 明确返回 `true` 才可与同级调用重叠；缺省是独占（exclusive）。浏览器动作应当**不**声明并发安全，保证同 Session 的调用按序执行（`docs/subsystems/tools.zh.md` 124、461–471 行）。

### 2.2 `ctx.browserUse`：只是“占一个名字”，不是 provider API

`@deepseek-ai/dsh-browser-use@0.3.0-rc.5` 的 Service（`packages/browser-use/browser-use/src/index.ts`）只有：

```ts
class BrowserUseRegistry {
  get providerName(): BrowserUseProviderName | undefined
  register(name: BrowserUseProviderName): () => Promise<void>   // 单槽，第二次（含同名）抛错
}
```

- 它**不包含**浏览器对象、操作接口、Session 所有权、工具注册或 provider 选择器。docs/subsystems/browser-use.zh.md 17 行也直说“共享服务只注册名称……不包含通用浏览器操作方法、浏览器资源或模型控制的选择器”。
- 真正的 per-Session 机制在**单独的实验包** `@deepseek-ai/dsh-experimental-browser-use-runtime@0.3.0-rc.5`：
  - `SessionResources<T>`：按确切 live `Agent` 懒获取、独占附加、每 Session 串行操作队列、`agent.ctx.effect` 清理；`get()` / `run()` / `dispose()`；错误码 `BROWSER_OWNER_NOT_LIVE`、`BROWSER_LOCKED`、`BROWSER_FOREIGN_SESSION` 等（`browser-use-runtime/src/index.ts` 55–211 行）。
  - `mountSessionMcp(ctx, options)`：在 `agent/created` 里 `createScope(ctx, agent)` → `McpClientHost.mount(...)` 把 MCP client 挂进 Agent scope；`tools/execute` listener 拒绝跨 Session 调用（`BROWSER_FOREIGN_SESSION`），必要时用 `ctx.tools.restrict` 遮住被占用时的继承工具，并在 `system-prompt/assemble` 里去掉 `mcp:<name>` 段（`browser-use-runtime/src/mcp.ts` 129–252 行）。
  - 官方 Playwright/Chrome DevTools provider 的 `apply` 只有：`inject = ['browserUse','agents','tools','systemPrompt','workingDirectory']` → `mountSessionMcp(ctx, { name, command, args, ... })`（`packages/experimental/browser-use-playwright-mcp/src/index.ts` 22–50 行）。
- 因此“用 `ctx.browserUse` 注册每 Session 独占的 provider”= 自己实现或复用上述整套机制 + 占一个互斥槽；如果挂了自己的 provider，官方 provider 就不能同时挂（第二次 register 报错）。**它不减少工作量，首版不建议走这条。**

### 2.3 `dsh-mcp-client` 挂 MCP server

- 在目标 Cordis 作用域配置 `@deepseek-ai/dsh-mcp-client` 行：`serverName`（`[A-Za-z0-9_-]{1,32}`，作用域内唯一）、`transport: stdio | streamable-http`、`command/args/env/cwd` 或 `url/headers` 等；工具以 `mcp__<serverName>__<rawName>` 出现。它负责发现、schema 校验、重连、超时、取消、图片附件与结果适配（`dsh-mcp-client/README.zh.md` 40–109、171–199 行）。
- 工具仍走**同一条** DSH 工具流水线（`docs/subsystems/mcp.zh.md` 摘要），所以 `tools/pre-execute` / guard / `ctx.approval` 同样能用；只要按 `exec.name.startsWith('mcp__chrome__')` 过滤。
- **关键缺口**：默认一个 MCP client 就是一个连接，所有 Agent 共用；要 per-Agent 连接/作用域，只能像 browser runtime 那样在 `agent/created` 里把 MCP client 挂进每个 Agent scope（README 173 行：“独立 agent 作用域可以复用相同 namespace，因为其工具与传输彼此隔离”）。而且 DSH 的 `client.callTool` 只发 `{ name, arguments }`（`dsh-mcp-client/src/tools.ts` 233–240 行），**没有 agent/session 身份**；外部 MCP server 自己无法知道是哪个 Session 在调用，per-Session 标签页归属就无从谈起（除非把会话 token 塞进模型能改的参数——不可作为权限依据）。
- 还要另写 Host 策略插件来加站点审批（MCP 没有“执行前确认”协议）。结论：**MCP 合适做“外部工具接入”，不适合做本插件的首选接入形态**；可拿它当 PoC 快速验证桥协议，但正式实现宜用原生工具。

### 2.4 工具执行流水线：`tools/pre-execute` 是扩展点，guard 是单调硬闸

`ctx.tools.execute()` 的入口顺序（`docs/tool-execution-pipeline.zh.md` 10–64 行；`dsh-tools/src/pipeline.ts` 305–348、568–609 行）：

```
tool/call 日志 → presentCall → tools/pre-execute waterfall
  → [ask 时] ctx.approval.request() → allowed-once 才继续
  → ctx.tools.checkGuards()（已注册的 ToolGuard，同步）
  → tools/execute waterfall（超时/重试/指标）→ 工具 execute()
  → tools/post-execute → finalizeContent → tools/result → tool/result 日志
```

- `tools/pre-execute` 是 **waterfall**：`(this: Scoped<ToolsService>, exec, next) => Promise<PreToolDecision>`；`next()` 默认 `{kind:'allow'}`。**scope-filtered**：全局 listener 能收到所有 Agent 的调用，Agent 作用域 listener 只收那一个。异步 listener 必须观察 `exec.signal`；注册表在其 settle 后会重查取消，但不会弃掉这个 promise（`dsh-tools/src/events.ts` 14–18 行）。
- `PreToolDecision` 是闭合联合：`allow` / `deny {reason, info?}` / `cancel` / **`ask {reason?, displayReason?}`**。**不能改写入参**（参数已经记账、展示，历史/审计/执行必须一致）。waterfall 的 listener 可重排，所以不要依赖自己比别的 listener 先/后；要不可撤销的拒绝用 guard（`docs/subsystems/tools.zh.md` 630–659 行）。
- **`ask` 的语义**：`ask` 只是“问 approval seam”，不是“同意”。`serviceAsk` 用 `ctx.get('approval')` 取服务；**没有 approval、或 `exec.agent` 不存在 → 直接以 `APPROVAL_UNAVAILABLE` 拒绝**；有则 `ctx.approval.request({ agent, toolName, callId, reason, displayReason, signal: exec.signal })`。只有 `allowed-once` 才继续；`rejected` → `APPROVAL_REJECTED`；`cancelled` → `APPROVAL_CANCELLED`；`unavailable` → `APPROVAL_UNAVAILABLE`；`never` 策略下服务直接返回 `rejected`，不弹任何 UI（`pipeline.ts` 568–609 行；`dsh-user-approval/src/index.ts` 243–317 行）。**没有“按站点记忆”的返回通道，也没有多选/多 outcome。**
- **`ctx.tools.guard(guard)`**：同步、只读 `ToolExecution`、返回 `string | ToolGuardDenial | undefined`；`undefined` 弃权，任何非空即拒绝，**没有 allow 返回值**，所以后面的 listener 无法把拒绝“翻回来”。它在 pre-execute 与 approval **之后**执行，不能用来发问（`dsh-tools/src/index.ts` 578–600 行；`docs/subsystems/tools.zh.md` 545–557 行）。最适合放“blocklist + 已确认的 origin 不匹配就拒绝”的兜底；如果只把它当唯一校验，就不能做交互。
- `tools/result` 是 emit 的最终观察者（拿到冻结的 `exec`, `result`，做审计最合适）；`tools/post-execute` 可以 `accept/block/替换内容或值/additionalContexts`；对 `chrome_*` 我们首版不建议改结果。

### 2.5 `ctx.approval`：只有一次性批准，有内置 UI；有审计事件

- `ApprovalOutcome = 'allowed-once' | 'rejected' | 'cancelled' | 'unavailable'`，**`allowed-once` 是唯一授权**；缺应答者 / 抛错 / 非法值统一 `unavailable`（fail-closed）。`ApprovalPolicy = 'ask' | 'never'`，`never` 在分发 answerer **之前**在 Service 内部返回 `rejected`（`dsh-user-approval/src/types.ts` 32 行；`index.ts` 302 行）。
- `ctx.approval.request(req)` 要求**当前 Session 有未结束的轮次**（`turn/start`…`turn/end`），否则 throw（`index.ts` 243–251 行）。一次 request 会向请求 Session 记一对 log-only 事件：`approval/asked { id, toolName, callId?, reason? }` 和 `approval/decided { id, outcome }`——不进模型 transcript（`types.ts` 38–58 行；`docs/subsystems/approval.zh.md` 86–89 行）。**`ApprovalRequest` 有意不带参数**（`agent`, `toolName`, `callId?`, `reason?`, `displayReason?`, `signal?`），所以“哪个站点、哪个动作”的明细必须自己另记。
- **内置 UI**：`dsh-client-ui-approval` 订阅 scoped 的 `approval/request`，用 `conversation.composer` 的 `ApprovalPanel`（默认 Enter 允许、Esc 拒绝，显示 `displayReason`/`reason`）。README 明确“**工具审批保留原来的两种选择**”；共享卡片工厂 `conversation.approval.card` 虽支持 `remember: {onAllow,onReject}` 和 `subject`、`warning`，但 `approval/request` 这条路径**没有**把 `remember` 传进来（`dsh-client-ui-approval/src/client/index.ts` 107–109 行；README.zh.md 21–23、40 行；`contract/slots.ts` 的卡片 props）。
- 结论：`ctx.approval` 给的是**标准的“允许一次 / 拒绝”确认 + 自动审计**，**开箱不能给四选项**，也没有“这个站点/所有站点”的记忆。`displayReason` 仅本地化呈现、**不写审计事件**。

### 2.6 `ctx.userQuestions`：任意选项（四选项走这里），但用它就离开 approval 审计

- `ctx.userQuestions.ask(request): Promise<AskUserQuestionAnswer>`。`questions[]` 每项有 `id`、`question`、可选 `detail`、`header`、`options`（`{label, description?}`）、`multiSelect`、`intent`。答案逐项返回 `{ id, selected: string[], custom? }`。`timeoutMs` 可选（正整数，最长 2^31-1）；不给就无限等待。`agent` 若给，必须是 **当前 live 的普通 Session 的同一个 `Agent` 实例**（`docs/subsystems/user-questions.zh.md`；`dsh-user-questions/src/index.ts` 344–438 行）。
- `intent: { kind: 'approval', approve, reject, remember?: {approve,reject}, subject?, display? }` 是给“有能力的 UI”的呈现意图：需要**恰好 1 个问题、`detail` 必须给、`multiSelect` 不行、不能带 `wait`、动作标签互异、`options.length` 精确等于标签数**（`index.ts` 374–413 行）。但**当前 shipped 的通用 `dsh-client-ui-user-questions` 只特判 `plan-review`**（`QuestionComposer.tsx` 240–247 行；README.zh.md 84 行）；**唯一**会把 `kind:'approval'` 渲染成固定审批卡 + 记住勾选的是 `dsh-cua` 的 Client（`dsh-cua/src/client/ApplicationApproval.tsx` 12–17 行），它只接受 `item.id === 'cua-app-access' || 'cua-system-input'`。**别的插件的 `intent:'approval'` 会回落到通用选项卡**。
- 所以：**Host-only 也能做四选项**——不写 `intent`，直接给 `options: [{label:'Allow once'}, {label:'Allow for this site'}, {label:'Allow for all sites'}, {label:'Decline'}]`，用通用提问卡。得到的是“选择 + 提交”的通用问答体验（支持“跳过”和“其他”自由文本，也可能返回 `custom`）。**不要**把 `intent:'approval'` 当作承诺的 UI 形状。
- 重要约束：
  - `assertLiveRoot`：`agents.get(agent.id) !== agent` → `CALLER_NOT_LIVE`；`agent.session.header.origin === 'subagent'` → `DELEGATED_CALLER`（`dsh-user-questions/src/index.ts` 157–170 行）。**委派子 Agent 不能问人。**
  - `userQuestions.ask` **不看** `approval` 的 `ask/never` 策略；`dsh-cua` README 25 行也说它的应用授权“仍独立于会话的工具审批策略”。这是一个要明确的产品决定。走它时 **没有** `approval/asked`/`approval/decided` 审计事件（`user-questions` 包没有自己写 Session 事件；它的投影是折叠已有 `tool/call` 等事件，`docs/subsystems/user-questions.zh.md` 175 行）。
  - 每次 Session 只有一个提问卡在前台；后续请求排在快照里，前一个落定后才显示（`dsh-client-ui-user-questions/README.zh.md` 124 行）。
  - 用户可能“跳过”（空 selected）或填自定义文本；**只有精确命中你允许的 label 才算授权**，其余全部当拒绝。
  - 没有应答 UI / 没有已连接 client 时是 `NO_PROVIDER`（fail-closed），要在 listener 里 catch 并转 deny。

### 2.7 子 Agent 的真实权限形态（设计必须利用/规避）

- 委派边界会在子 Session 日志里写 `approval/policy: never`（`source: 'delegation'`），无论父 Session 的审批策略是什么：“**the approval policy is pinned to `'never'` regardless of the parent's own policy**”（`packages/subagent/subagent/src/child-agent.ts` 240–270 行）。
- 因此 `tools/pre-execute` 返回 `ask` 对子 Agent 只会得到 `APPROVAL_REJECTED`，没有 UI；`ctx.userQuestions.ask` 对 subagent 直接 `DELEGATED_CALLER`（2.6）。
- 子 Agent 的 scope **不是**父 Agent scope 的子作用域（2.1），所以通过 `agent.ctx` / `createScope(ctx, agent)` 注册的每 Agent 工具不会继承给子级；**只有全局 `ctx.tools.register` 会**。因此：如果要“chrome 只给主会话”，要么作用域注册，要么对 `origin==='subagent'` 用 `agent.ctx.tools.restrict({deny: names})`；无论哪种都在 `tools/pre-execute` 里再检查 `exec.agent?.session.header.origin === 'subagent'` 作防御。
- 如果允许子 Agent 用已允许的只读/无确认动作，那是另一项产品决定（需要显式放行 allowlist 路径，并理解它们不能弹任何确认）。

### 2.8 不新增 Session 事件类型的审计 / 状态载体

| 载体 | 能做什么 | 限制 / 证据 |
|---|---|---|
| `ctx.approval.request()` 自带的 `approval/asked` / `approval/decided` | 现成、log-only、durable 的一次性审批审计；有 `id` 配对、`toolName`、`callId`、`reason`、`outcome` | 只在审批请求路径出现；**没有参数/origin**（`ApprovalRequest` 故意省略 args）；`displayReason` 不落盘（2.5）。 |
| `ctx.storageDomain` + `defineDomain`（profile 级） | 持久化站点 allow/deny、会话级 grant、自己的审计日志；zod schema、版本、可关闭 | `ctx.storageDomain.open(spec)` 返回可 `close()` 的 Domain；需要 `profileContext.dir`（有 profile 才有持久化，没有就只能是内存）。CUA 的 `permission-store.ts` 就是：`profileContext.dir` → `defineDomain(...)` → `storageDomain.open(spec)` → `domain.global.get()/set()` → `domain.close()`，并发用 `withFileLock`。它**不是** Session 事件。**这是推荐做法**（`dsh-cua/src/permission-store.ts` 117–130 行；`docs/subsystems/storage.zh.md` 145–152 行）。 |
| `ctx.sessionProjections.register(...)` | 从**既有** Session 事件（例如 `tool/result` / `approval/*`）同步折叠出 host 状态或 client view | 是读模型/视图，不是写入路径；`apply` 必须同步、纯；不会帮你造事件或新状态。可以做“当前 Session 最近站点决定”的 view（`docs/subsystems/session-projection.zh.md` 47–96 行）。 |
| `ToolExecutionSuccess.meta`（由 `output.presentationMeta` 产生；`tools/result` 只观察） | 随这条 `tool/result` 持久化结构化审计（origin、action、scope、决定） | 循环只持久化 `content` / `error` / `meta`；`value` 不落盘。适合“每次调用的明细”，不要塞秘密（`docs/tool-execution-pipeline.zh.md` 622 行）。 |
| `tools/result`（emit）观察者 | 统一采集所有 chrome 调用的冻结最终结果，写外部审计（storageDomain/日志） | 只观察，不能改结果；listener 失败会被隔离。 |
| `appendPluginRecord()` | `plugin:<...>` 仅日志记录，按设计不进 transcript | **不适用于外部插件**：源码文档写“为 `packages/experimental/` 下的包追加……本仓库之外的插件同样不得调用它”（`packages/core/session-store/README.zh.md` 135–150 行）。不要用。 |
| 自定义 `SessionEventMap` 新事件 | session 事件（可日志/可投影） | 题设明确“不改 Session 事件类型”；且新增事件要自己声明、持久化与升级兼容，不做。 |
| `ctx.credentials` | 机密/凭证的解析/记录 | 不是非秘密 allowlist/审计的载体；不要把站点决定当 credential 存。 |

---

## 3. 建议：最省改造的接入形态与审批数据流

### 3.1 组件

**一个 Host 插件 bundle**（如 `dsh-chrome`，Host-only；无 Client half）。职责：

1. 维护到本机桥的单一连接（是否本机 loopback、配对与重连归别的票据；DSH 侧只管生命周期）与 `Agent → SessionState`（当前 tab/最后已知 origin/已确认的动作范围）。
2. 用 `defineTool` + `ctx.tools.register` 提供 `chrome_*` 工具（名称和 schema 以工具面票据为准），用 `exec.signal` 传播取消，不声明 `isConcurrencySafe`（保持同 Session 串行）。
3. 在 `tools/pre-execute`（全局单 listener）集中做 chrome 审核；`ctx.tools.guard` 做兜底拒绝。
4. 用 `ctx.userQuestions.ask` 做“站点+动作”四选一；`history` / JS eval / 完整 CDP 等“每次问”的类别直接 `ask` 给 `ctx.approval`（标准两选项 UI + 审计）。
5. `ctx.storageDomain` 存 profile 级 allow/deny 与审计；`agent.ctx.effect` 清 per-session 资源；`ctx.on('agent/created')` + `ctx.agents.list()` 补齐已有 Agent。
6. 可选 `ctx.systemPrompt.section` 注入使用说明；**优先写进工具 description**，不要给新工具硬加 guidance（2.1）。

### 3.2 审批数据流

```
模型 tool-call(chrome_*)
   │  AgentLoop 记 tool/call → ctx.tools.execute()
   ▼
tools/pre-execute (dsh-chrome listener，全局；先过滤 exec.name)
   ├─ 从桥拿权威「当前 target/origin + 动作类别」；不能信模型入参
   ├─ 策略库（Session 内存 + storageDomain 持久 grant）判定：
   │     deny  → { kind:'deny', reason, info? }   （模型看到 error）
   │     allow → next() / {kind:'allow'}
   │     ask   → 该类别「不可记住」？→ return { kind:'ask', reason, displayReason }
   │             否则 → ctx.userQuestions.ask({ agent, signal,
   │                       questions: [{ id:'chrome-site-access', question, detail,
   │                         options: [Allow once, Allow for this site,
   │                                   Allow for all sites, Decline] }] })
   │                    → 精确匹配 label，更新 session/persistent grant
   │                    → allow / deny；异常/跳过/自定义文本/取消 → deny
   ▼
ctx.approval.request()（仅上面 ask 的路径）
   → 内置 Approval UI（Allow once / Reject）→ approval/asked + approval/decided
   → allowed-once 才继续；never 策略 → rejected（不弹 UI）
   ▼
ctx.tools.guard（同步）: 最终 blocklist / 不变量（不能发问、不可被翻案）
   ▼
chrome_* execute(args, exec) → 本机桥（带 exec.signal）
   ▼
tools/post-execute → tool/result（meta: origin/action/decision）
   → tools/result 观察者 →（可选）自己的审计
```

**类别分流的具体建议**（把“总是问”的类别与“可按站点记住”的分开，和 Codex 的基线一致）：

- 站点级/动作级（snapshot、读页、跨标签读、普通点击/输入等）：先查 grant；无 grant → 四选项 `userQuestions.ask`。
- history、JS eval、完整 CDP、上传/下载等高风险或“不能 always allow”的类别：每次调用 `return { kind:'ask', reason, displayReason }` → `ctx.approval` 两选项 UI（带 `approval/*` 审计）；**不走站点 grant、没有 always**。
- 用户选了 “Allow for this site / all sites”：写入我们的 grant store（session 级 vs profile 级分开）；下一条 `chrome_*` 才生效（当前调用已经过审核）。
- 用户选 Decline 或任何不确定结果：返回 `{kind:'deny'}`，不要 throw；并在 `info` 用稳定 `{name:'ChromeApproval', code:'CHROME_...'}` 让审计可检索。

### 3.3 为什么不是另外两条

- **`ctx.browserUse`**：只是名字槽；真正的 per-Session 资源管理在实验 runtime（已经写了 `SessionResources`/`mountSessionMcp`），且是为 **MCP server 工具**设计的。我们的桥是自研协议、原生工具；为了一个 `providerName` 再放一个独占槽，冲突 + 多依赖，没有收益。
- **MCP**：会多出一个 server 进程和协议层；`tools/call` 不带 agent/session，自己无法做 per-Session 归属；仍要单独 Host 策略插件；而且 `dsh-mcp-client` 的 per-Session 能力要自己用 `McpClientHost` 在 Agent scope 挂（即又写回 Host 插件）。可以作为最早 PoC 的“验证桥能调工具”，不作为产品主线。

### 3.4 什么时候才需要 Client 插件

- v1 不需要：工具、拦截、四选项（通用提问卡）、审计、storage 全部 Host 可做。
- 需要 Client 的场景：真正的 **Codex 式内联审批卡**（三个按钮 + 记住复选框 + 风险 warning + subject 图标）、`@Chrome` 提及菜单、本会话 site 权限面板/Connected 状态。实现方式是自己注册 `conversation.composer` 的 select 组件（拿 `pendingInteraction` 的 question/answer 通道），用 `conversation.approval.card` 这个共享 factory 渲染；注意它的 `remember` 语义只能由调用方传入，且 `dsh-cua` 的现成 selector 不被我们复用。**这是 UX 打磨，不是权限正确性的前提。**

---

## 4. 必须写进 spec 的接口 / 契约要点

### 4.1 接入与生命周期契约

- **交付形态**：一个 Host-only bundle；入口 `apply(ctx, config)`；`inject` 至少 `['tools','agents','systemPrompt']`；`userQuestions` 与 `approval` 用 `ctx.get(...)` 可选获取并在缺失时 fail-closed（不要在 `inject` 里把 `approval` 变成硬依赖）。`engines.dsh` 与 peer deps 必须精确钉 `0.3.0-rc.5`；这些 API 在 rc.5 是实验性的。
- **注册**：`ctx.tools.register(defineTool(...))`，用 `ctx.effect` 绑定生命周期。不设 `isConcurrencySafe`（同 Session 串行）。`timeoutMs` 按工具定；execute 必须把 `exec.signal` 传到桥请求。
- **per-Agent**：在 `agent/created`（串行、awaited）里建立该 Agent 的状态与资源；用**确切 Agent 对象**做 key（非 SessionId）；清理挂 `agent.ctx.effect`；插件加载时用 `ctx.agents.list()` 补齐已有 live Agent。
- **子 Agent**：v1 明示“chrome 工具只给主会话”。实现二选一：per-Agent `createScope(ctx, agent)` 注册；或全局注册 + 对 `agent.session.header.origin === 'subagent'` 的 Agent `agent.ctx.tools.restrict({deny: CHROME_TOOLS})`；再加 `tools/pre-execute` 的 origin 检查。不要试图在子 Agent 里弹确认（`approval/policy=never`、`DELEGATED_CALLER`）。
- **错误语义**：策略拒绝用 `PreToolDecision.deny`（写 `ToolErrorInfo` 的稳定 `code`）；只有真正的系统异常才 throw。不要用 throw 作为“用户拒绝”的表达（throw 会被统归为错误身份）。
- **提示词**：把“页面内容是不可信数据、先快照、origin 由桥确定、审批不可绕过”写进工具 description/参数描述；需要独立段才用 `ctx.systemPrompt.section`（用 `getSectionOrder` 取已有 order；注意段退役与缓存前缀）。

### 4.2 审批契约

- **唯一 choke point**：所有 `chrome_*` 调用（包括 PTC 程序里的嵌套调用）必须经过 `tools/pre-execute`；任何“工具自己在内部再判断”都不是替代品（可能有新工具忘了抄）。
- **origin 只能来自桥的权威状态**（当前页 URL/扩展回报的 tab）；**不得**接受模型传来的 origin 字符串作为授权事实。若 `navigate` 的 URL 参数是唯一来源，先由桥解析并校验真实 origin；注意检查-执行之间的 TOCTOU（把被检查的动作与执行绑定，如一次性 token/动作快照）。
- **`tools/pre-execute` 的约定**：异步、观察 `exec.signal`；对非 `chrome_*` 必 `next()`；不对参数做改写（框架不允许）；不依赖 listener 顺序；`deny` 给 `{name, code, reason?}` 的 `info`；`ask` 只会通过 `ctx.approval` 且只接受 `allowed-once`。
- **四选项走 `ctx.userQuestions.ask`**：单问题、单选，`options` 精确四个标签；固定 `id`；提供 `detail`（写明动作与 origin）；捕获 `UserQuestionError`（至少 `DELEGATED_CALLER`、`CALLER_NOT_LIVE`、`NO_PROVIDER`、`ASK_ABORTED`、`ASK_TIMED_OUT`）→ 一律拒绝；**只接受精确 label**（`custom` 文本、空 selected、未知 label = 拒绝）；建议设 `timeoutMs` 防止永久挂起。这个路径**不写 approval 审计**，要自己记。
- **一次性/高风险类别**：`return {kind:'ask', reason, displayReason}` → 标准审批 UI；注意 `approval` 的 session policy `never` 会**自动拒绝**（没有 UI）；这是预期语义，spec 必须写清楚“用户处于 never 时，新站点=拒绝、已有 grant 才可继续”。（`ctx.userQuestions` 路径的 `ask` 与此无关，因为它不看 approval policy——这是产品决定，不是 DSH 缺陷。）
- **不可翻盘**：把硬 blocklist 通过 `ctx.tools.guard` 再做一层（同步）；guard 得到的 `exec.arguments` 也必须经桥校验后才可信。guard 不能弹 UI，任何需要问的都不该放里面。

### 4.3 审计与状态契约

- **会话内审计**：凡是走 `ctx.approval` 的请求，由 DSH 自动写 `approval/asked` + `approval/decided`（`id` 配对，log-only）；不要自己重写这对事件，也别指望它带 origin/参数。
- **站点决定与明细**：存 `ctx.storageDomain`（profile 级，`defineDomain` + zod，版本化）；在每条工具结果的 `meta` 里记 `{origin, action, decision, scope, at}`（随 `tool/result` 持久）；**不**新增 `SessionEventMap`，**不**调 `appendPluginRecord`（外部插件禁）。
- **allow/deny 的粒度/生效期**必须写清：`Allow once` 只本次调用；`Allow for this site` 记 (origin, action class)（session 级 or profile 级要定）；`Allow for all sites` 记全局；撤销接口和存储上限要写；不要默认持久化宽泛允许。
- **失败关闭**：没有 Agent / 没有应答 UI / 用户跳过/取消/超时 / 未知选项 / 网络断开 / 桥不可用 → 拒绝；绝不降级为 allow。
- **存储环境**：`profileContext.dir` 存在才可持久化（desktop 有）；没有 profile 的组合退化为内存。写路径加锁（`withFileLock`）并保证 `domain.close()`（CUA 先例）。
- **投影**：若要做“当前 Session 的站点决定” view，`ctx.sessionProjections.register` 只能从既有 `tool/result`/`approval/*` 折叠；它不负责写入。

### 4.4 必须明确的产品决定

- 是否允许 subagent 用 chrome（建议 v1 不允许）；“Allow for this session”是否随 fork/子会话共享。
- 是否遵守 Session 的 `approval: never`（`ctx.approval` 路径天然遵守；`userQuestions` 路径不会，需明确）。
- 站点 grant 的维度（origin × 动作类 × 范围）、过期/撤销、默认是 deny 还是 ask。
- history/JS eval/完整 CDP 是否永远单次确认（建议是，无 always）。
- `Allow for all sites` 的风险提示与范围（Codex 视其为 elevated risk；不要静默持久化）。
- 是否在 v1 之后做 Client 插件（真正的固定审批卡/权限页/`@Chrome` 提及）。

---

## 5. 未核实项 / 最小 PoC 清单

1. **没做实机 PoC**：`tools/pre-execute` listener 内调用 `ctx.userQuestions.ask` 的时序（能否在 tool call pending 时正常在 composer 弹出、是否会被同一个 pending interaction 抢占）、`run_code` PTC 下的行为，均只由文档+源码确认；需最小插件验证。
2. 通用 user-questions 卡片对 4 个中文/长标签选项的排版（换行/分页/“其他”自由输入）是否满足体验；是否有办法禁掉“跳过”。没验证。
3. 默认 **没有** “记住我的选择”勾选；要 `conversation.approval.card` 的 `remember` 或风险 warning，需要自己写 Client 的 composer select（`dsh-cua` 的 selector 只认 cua id）；没有测试过自定义 Client 的复用。
4. 本机 `ui-approval` / `ui-user-questions` 在 desktop 下的最终装载与运行时行为（config 条目在；具体 bundle 状态未开 UI 实测）；`ApprovalPanel` 的 `displayReason` 文案、label 是否如预期显示。
5. 子 Agent 的 `approval/policy=never` 只在本地 in-process 委派源码里确认（`child-agent.ts`）；外部 subagent 后端有各自权限系统，是否同样 pin 未在本次验证。
6. `ctx.storageDomain` 在当前 desktop profile 的落盘路径、是否已有 CUA 的同名 domain、权限与锁的实测；CUA 先例只证明可行。
7. 当前 profile **没有** `browser-use` 配置行，app.asar 也**没有** `dsh-browser-use` 包；`cordis_inspect` 的 Service 目录里出现 `browserUse` 是**静态生成的目录**（`api-catalog.ts`），不代表已装载。要复现 browser-use 路线，需另装 `@deepseek-ai/dsh-browser-use@0.3.0-rc.5` + 一个 provider（npm 上存在）。
8. 上游 master 已是 0.4.0-alpha.1；本文只对 `dsh-v0.3.0-rc.5` 的文档/源码负责，升级后需重核（尤其 `tools`/`approval`/`userQuestions` 的 API）。

---

## 6. 参考

**本机（0.3.0-rc.5）**

- 安装包：`/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/package.json`（`"version": "0.3.0-rc.5"`）
- `docs/tool-execution-pipeline.zh.md` 10–64（流水线图）、622（`meta`/error 身份）
- `docs/subsystems/tools.zh.md` 72–77、152–179、307（guidance）、238–254（restriction）、545–557（guard）、630–659（PreToolDecision 语义）
- `docs/subsystems/approval.zh.md` 21–33、53–82、86–89（seam、outcome、审计）
- `docs/subsystems/user-questions.zh.md` 25–63（intent）、346–374（`ask` / 事件）
- `docs/subsystems/system-prompt.zh.md` 40–120、134–170（`section` / 拼接）
- `docs/subsystems/session-projection.zh.md` 47–96（ProjectionDefinition 是同步折叠）
- `docs/subsystems/storage.zh.md` 145–152（`ctx.storageDomain.open`）
- `dsh-tools/src/events.ts` 14–18（`tools/pre-execute` / guard 相关事件）；`dsh-tools/src/pipeline.ts` 305–348、568–609；`dsh-tools/src/index.ts` 578–600；`dsh-tools/src/agent-tools.ts` 16–50
- `dsh-user-approval/src/types.ts` 32、38–58；`dsh-user-approval/src/index.ts` 243–317
- `dsh-user-questions/src/index.ts` 157–170（subagent）、344–438（`ask` 验证）
- `dsh-client-ui-approval/src/client/index.ts` 107–109；`README.zh.md` 21–23、40
- `dsh-client-ui-user-questions/README.zh.md` 34、84（通用卡/plan-review）；`QuestionComposer.tsx` 240–247
- `dsh-cua/src/application-access.ts` 372–430（四选项 + `remember` 的真实先例）、536–545（subagent 沿用 root）；`dsh-cua/src/permission-store.ts` 117–130（storageDomain 先例）；`dsh-cua/src/client/ApplicationApproval.tsx` 12–17、39–53（CUA-only selector）

**同 tag（`dsh-v0.3.0-rc.5` / `42235f1…`）**

- [docs/subsystems/browser-use.zh.md](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/docs/subsystems/browser-use.zh.md)
- [packages/core/tools/src/events.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/tools/src/events.ts)
- [packages/core/tools/src/pipeline.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/tools/src/pipeline.ts)
- [packages/experimental/browser-use-runtime/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/experimental/browser-use-runtime/src/index.ts)
- [packages/experimental/browser-use-runtime/src/mcp.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/experimental/browser-use-runtime/src/mcp.ts)
- [packages/experimental/browser-use-playwright-mcp/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/experimental/browser-use-playwright-mcp/src/index.ts)
- [packages/subagent/subagent/src/child-agent.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/subagent/subagent/src/child-agent.ts) 240–270（`approval/policy: never`）
- [packages/core/agent-loop/src/agent.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/agent-loop/src/agent.ts) 146（`createScope(loopCtx, this)` 无 parent）
- [packages/core/scope/README.zh.md](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/scope/README.zh.md)（scope 链）
- [packages/core/session-store/README.zh.md](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/core/session-store/README.zh.md)（`appendPluginRecord` 只准 experimental 包）
- [packages/mcp/mcp-client/README.zh.md](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/mcp/mcp-client/README.zh.md)
- [packages/mcp/mcp-client/src/tools.ts](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/mcp/mcp-client/src/tools.ts) 233–240（`callTool` 只传 name/arguments）
- npm：<https://registry.npmjs.org/@deepseek-ai/dsh-browser-use/0.3.0-rc.5>（tarball：`https://registry.npmjs.org/@deepseek-ai/dsh-browser-use/-/dsh-browser-use-0.3.0-rc.5.tgz`）

**运行时核对**

- `cordis_inspect`：`Runtime.getVersion` → `0.3.0-rc.5`；`Service` 目录含 `tools`（register/include/restrict/get/getAll/setRoot/setHosts/execute/guard/checkGuards）、`approval`（request/setPolicy/overrideOf）、`userQuestions`（ask/askTimed/...）、`storageDomain.open`、`browserUse.register`；`Event` 目录含 `tools/pre-execute`（waterfall）、`agent/created`（serial）、`agent/disposed`。
- 本机 `Config.listConfigs` 的 261 行里**没有** browser-use 相关条目；`@deepseek-ai/dsh-browser-use` 不在 app.asar 的 `node_modules/@deepseek-ai` 列表。
