# DSH 接入与审批钩子调研

Type: research
Status: claimed
Blocked by:
Research branch: `research/dsh-integration-hooks` (findings: `dsh-chrome/docs/research/dsh-integration-hooks.md`)

## Question

我们要为 DSH 0.3.0-rc.5（desktop profile，macOS）自研的 Chrome 扩展 + 本机桥做一份可开工规格。请从当前安装版的官方文档、包源码、运行时（`cordis_inspect`）以及 deepseek-harness 仓库的对应版本，查清：

1. **接入形态**：自研桥/扩展接入 DSH 有哪些可行形态——直接 Host 插件用 `ctx.tools.register` 注册原生 `chrome_*` 工具 / 走 `ctx.browserUse` 注册每 Session 独占的 provider / 作为 MCP server 用 `dsh-mcp-client` 挂载？各自如何拿到 per-Agent 生命周期、工具作用域隔离（子 Agent 不能调用父级工具等）、系统提示词注入、取消与清理？最少改造且符合 DSH 插件机制的是哪种？
2. **强制审批钩子**：在模型发出工具调用之后、真正执行之前，宿主插件有哪些强制拦截/审批机制可用（如 `tools/pre-execute`、`tools/guard`、`ctx.approval.request`、`ctx.userQuestions`）？这些钩子能拿到哪些上下文（Agent/Session、工具名、参数、会话 id）？`tools/pre-execute` 返回 `ask` 是什么语义？是否自带可用的确认 UI，能否提供 Allow once / Allow for this site / Allow for all sites / Decline 这类选项？若不够，需不需要 Client 插件？
3. **审计与状态**：DSH 是否允许插件记录自定义审批决定/审计而不用新增 Session 事件类型（已有 storage、credentials、projection 等服务怎么用）？
4. **建议**：给定“本机自用 + Codex 式站点/动作审批 + 全能力（含 history、upload/download、JS eval、完整 CDP）”约束，给出最省改造、风险最低且符合 DSH 插件机制的接入形态建议，并列出必须写进 spec 的接口/契约要点与已知限制。

只写调研结论与证据（官方文档/源码路径、版本），不要改 DSH profile，也不要写产品实现代码。把发现写成 `dsh-chrome/docs/research/dsh-integration-hooks.md`，提交并 push 到一次性分支 `research/dsh-integration-hooks`；不要开 PR、不要合并。
