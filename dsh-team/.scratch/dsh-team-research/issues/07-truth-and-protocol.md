# 团队事实源与通信协议边界

Type: grilling
Status: open
Blocked by: 01, 02, 03, 04, 09

## Question

任务、消息、租约、产物引用、审批/审计分别由谁作为事实源？如何与「session log 是唯一事实来源」及不新增 Session 事件类型的约束共存？跨 DSH 实例的插件通信契约采用什么传输与信封（Team API/HTTP+SSE、WebSocket、MCP、A2A、ACP 组合），需要哪些幂等、排序、确认、重试、接管与版本化语义？内部 Cordis 服务/事件与外部协议如何分层？
