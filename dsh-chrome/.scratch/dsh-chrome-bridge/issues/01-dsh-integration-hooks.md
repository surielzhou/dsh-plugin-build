# DSH 接入与审批钩子调研

Type: research
Status: resolved
Blocked by:
Research branch: `research/dsh-integration-hooks` (findings: `dsh-chrome/docs/research/dsh-integration-hooks.md`)

## Question

我们要为 DSH 0.3.0-rc.5（desktop profile，macOS）自研的 Chrome 扩展 + 本机桥做一份可开工规格。请从当前安装版的官方文档、包源码、运行时（`cordis_inspect`）以及 deepseek-harness 仓库的对应版本，查清：

1. **接入形态**：自研桥/扩展接入 DSH 有哪些可行形态——直接 Host 插件用 `ctx.tools.register` 注册原生 `chrome_*` 工具 / 走 `ctx.browserUse` 注册每 Session 独占的 provider / 作为 MCP server 用 `dsh-mcp-client` 挂载？各自如何拿到 per-Agent 生命周期、工具作用域隔离（子 Agent 不能调用父级工具等）、系统提示词注入、取消与清理？最少改造且符合 DSH 插件机制的是哪种？
2. **强制审批钩子**：在模型发出工具调用之后、真正执行之前，宿主插件有哪些强制拦截/审批机制可用（如 `tools/pre-execute`、`tools/guard`、`ctx.approval.request`、`ctx.userQuestions`）？这些钩子能拿到哪些上下文（Agent/Session、工具名、参数、会话 id）？`tools/pre-execute` 返回 `ask` 是什么语义？是否自带可用的确认 UI，能否提供 Allow once / Allow for this site / Allow for all sites / Decline 这类选项？若不够，需不需要 Client 插件？
3. **审计与状态**：DSH 是否允许插件记录自定义审批决定/审计而不用新增 Session 事件类型（已有 storage、credentials、projection 等服务怎么用）？
4. **建议**：给定“本机自用 + Codex 式站点/动作审批 + 全能力（含 history、upload/download、JS eval、完整 CDP）”约束，给出最省改造、风险最低且符合 DSH 插件机制的接入形态建议，并列出必须写进 spec 的接口/契约要点与已知限制。

只写调研结论与证据（官方文档/源码路径、版本），不要改 DSH profile，也不要写产品实现代码。把发现写成 `dsh-chrome/docs/research/dsh-integration-hooks.md`，提交并 push 到一次性分支 `research/dsh-integration-hooks`；不要开 PR、不要合并。

## Answer

调研完成，全文见 [dsh-integration-hooks.md](../../../docs/research/dsh-integration-hooks.md)（一次性分支 `research/dsh-integration-hooks`，commit `09b168b`；全文已收回 main）。

- **接入形态（推荐）**：一个 **Host-only bundle**，用 `defineTool` + `ctx.tools.register` 注册原生 `chrome_*` 工具，工具执行时调本机桥。**不要**为 `ctx.browserUse` 包 provider（它只是独占名字槽，per-Session 机制在实验 runtime 且面向 MCP）；也**不要**以 `dsh-mcp-client` 为主路径（默认全局共享、`tools/call` 不带 agent/session、仍要另写策略插件）。
- **审批钩子**：唯一 choke point 是 `tools/pre-execute` waterfall（只看 `chrome_*`，origin/动作必须取桥的权威状态，不信模型参数）；硬拒绝用同步单调的 `ctx.tools.guard`。`ctx.approval.request` 只有 Allow once / Decline 两选项（`approval/*` 自动审计），**四选项**（Allow once / Allow for this site / Allow for all sites / Decline）走 `ctx.userQuestions.ask` 通用问答卡即可，**无需 Client 插件**；高风险类（history、JS eval、完整 CDP、上传/下载）每次 `return {kind:'ask'}` 走 `ctx.approval` 两选项。
- **子 Agent**：委派子 Session 的 approval policy 固定 `never`，`userQuestions.ask` 对 subagent 抛 `DELEGATED_CALLER`；v1 应 **不把 chrome 工具暴露给 subagent**（per-agent scope 或 `restrict` + 在 pre-execute 再检查 `origin==='subagent'`）。
- **生命周期**：`agent/created`（串行、awaited）里建每 Agent 状态；key 用确切 `Agent` 对象（非 SessionId，resume 会造新实例）；清理挂 `agent.ctx.effect`；插件激活时遍历 `ctx.agents.list()` 补已有 Agent；不声明 `isConcurrencySafe`（同 Session 串行）；工具须观察 `exec.signal`。
- **状态/审计**：profile 级 grant 与审计用 `ctx.storageDomain`（`defineDomain` + zod，带锁）；单次调用明细（origin/action/decision）放 `ToolExecutionSuccess.meta`（随 `tool/result` 落盘）。不要新增 Session 事件类型；`appendPluginRecord` 仅仓库内 experimental 包可用（外部插件禁用）；`sessionProjections` 只是读模型。
- **必须明确的产品决定**（留给 03/06 等票）：是否允许 subagent（建议 v1 不允许）、`Allow for this session` 是否随 fork 共享、站点 grant 的维度/作用域/过期/撤销、是否遵守 `approval: never`（`userQuestions` 路径不自动遵守）等。
