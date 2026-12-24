# DSH 接入形态与工具生命周期

Type: grilling
Status: resolved
Blocked by: 01

## Question

基于 [DSH 接入与审批钩子调研](01-dsh-integration-hooks.md) 的结论，与用户一起拍板自研浏览器桥在 DSH 里的接入形态（Host 插件 + `ctx.tools` / `browserUse` provider / MCP client 等）以及随之而来的生命周期契约：

- 工具按什么范围注册与可见：整个进程、当前 Session、每个 Agent 还是手动启用？子 Agent 能否/应否继承？
- 桥连接何时建立、断开、重连？每个 Session 是否独占一个 Chrome profile/标签组？多个 Session 同时用 Chrome 时是排队、互斥还是各自独立？
- 切换 provider/配置、重启 DSH、恢复旧 Session 时会发生什么；要不要“新 Session 才生效”？
- 审批决定/授权站点以什么为作用域（Session / workspace / 全局 profile）；DSH 已有服务里存在哪里？

给出明确推荐方案与必须写进 spec 的状态机/接口，并请用户确认。

## Answer

基于 [DSH 接入与审批钩子调研](01-dsh-integration-hooks.md) 与用户确认，定下：

1. **工具可见性**：所有**主 Session（顶层普通 Agent）**自动可见 `chrome_*` 工具；**子 Agent 不可见**（v1）。实现方式：per-agent scope 注册，或全局注册后对 subagent 用 `agent.ctx.tools.restrict({deny:[...]})`，并在 `tools/pre-execute` 再检查 `exec.agent?.session.header.origin === 'subagent'`。不提供手动启用/preset 白名单（首版）。
2. **多 Session 与标签归属**：**共享一个 bridge**，同一 Chrome profile 可以被多个 Session 同时使用；每个 Session 拥有自己的 tab（任务 tab 可放独立 tab group）。一个 tab 同一时刻只属于一个 Session；跨 Session 操作拒绝。同一 tab 上的写/输入操作串行执行（不声明 `isConcurrencySafe`），不同 tab 可以并行。**不**要求每 Session 独占 Chrome profile。
3. **重启、恢复与生效时机：fail-closed**
   - DSH 重启或恢复旧 Session 后，旧的 tab/debugger 绑定全部作废；由模型重新 list open tabs / claim，不自动按旧 tabId/URL 恢复。
   - 插件激活时用 `ctx.agents.list()` 给已经存在的 live Agent 补 per-Agent 状态（`agent/created` 管后来者）。
   - 安装/启停/配置变更当步生效，不强制新开 Session；未完成/已断开的旧请求不重放。
4. **站点授权作用域**：**DSH profile 级持久化**（`ctx.storageDomain`）。`Allow for this site` / `Allow for all sites` / blocklist 跨 Session、跨 DSH 重启保留，直到用户撤销；`Allow once` 仅当次调用、不落盘。不存在 workspace 级共享。高风险类别（history、JS eval、完整 CDP、上传/下载）仍按 06 的矩阵走每次确认、不进站点 grant（由 06 定稿细化）。

**必须写进 spec 的状态机/接口**：插件激活 → 启动 bridge/UDS、注册全局 `chrome_*` 工具、遍历 live Agents 补状态；`agent/created` → 建 per-Agent 状态（key=确切 Agent 对象），`agent.ctx.effect` 清理；`agent/disposed` → detach 该 Session 的 debugger、释放 tab 归属，**不关闭用户原有 tab**；`tools/pre-execute` → 读桥的权威 origin/动作 → 查 session/profile grant → allow / deny / ask；连接断开 → 工具返回稳定错误，不假成功、不重放写。具体工具名/参数归 07，审批矩阵归 06。
