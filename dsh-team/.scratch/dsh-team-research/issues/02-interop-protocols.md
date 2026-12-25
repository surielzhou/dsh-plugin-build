# 外部 Agent 互操作协议

Type: research
Status: resolved
Blocked by:

## Question

比较 MCP、A2A、ACP、AG-UI（以及调研中发现且确有必要的补充协议）各自解决哪一层通信：发现、消息、任务生命周期、流式事件、传输、身份与安全。各自最新稳定/草案版本是什么、哪些语义由协议定义、哪些留给实现？对「DSH 团队开发插件」的外部扩展点、边界与采用成本给出判断。

产出：`dsh-team/docs/research/02-agent-interop-protocols.md`，每条关键断言链接一手规格或官方仓库（带访问日期）。

## Answer

四类协议各守一段，不能直接当团队协作总线：MCP `2026-07-28` 是 Host→能力服务器的工具/上下文接入（无状态化，Tasks 为 Beta 扩展）；A2A v1.0（2026-03-12）是跨 Agent 的任务委派（Agent Card、Task 状态机、Message/Artifact、可选流式/推送），但 Task 是单次远端工作而非多人团队记录；ACP v1 稳定、v2 为 Preview（2026-11-20），是 Client 用 stdio JSON-RPC 驱动编码 Agent 的会话；AG-UI 1.0 是面向用户侧的有序运行事件流，不定义认证/任务所有权。建议 Team API 做唯一团队状态机、幂等与授权；MCP 适配「把受限团队能力给 Agent 调用」，A2A 适配外部 Agent 委派，ACP 仅接编辑器/宿主，AG-UI 仅做前端投影。详见 [Agent 互操作协议调研](../../../docs/research/02-agent-interop-protocols.md)。
