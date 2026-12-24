# DSH 接入形态与工具生命周期

Type: grilling
Status: claimed
Blocked by: 01

## Question

基于 [DSH 接入与审批钩子调研](01-dsh-integration-hooks.md) 的结论，与用户一起拍板自研浏览器桥在 DSH 里的接入形态（Host 插件 + `ctx.tools` / `browserUse` provider / MCP client 等）以及随之而来的生命周期契约：

- 工具按什么范围注册与可见：整个进程、当前 Session、每个 Agent 还是手动启用？子 Agent 能否/应否继承？
- 桥连接何时建立、断开、重连？每个 Session 是否独占一个 Chrome profile/标签组？多个 Session 同时用 Chrome 时是排队、互斥还是各自独立？
- 切换 provider/配置、重启 DSH、恢复旧 Session 时会发生什么；要不要“新 Session 才生效”？
- 审批决定/授权站点以什么为作用域（Session / workspace / 全局 profile）；DSH 已有服务里存在哪里？

给出明确推荐方案与必须写进 spec 的状态机/接口，并请用户确认。
