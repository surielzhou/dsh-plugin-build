# DSH 原生协作能力基线

Type: research
Status: resolved
Blocked by:

## Question

DSH 0.3.0-rc.5 已有哪些可复用的协作原语、扩展点和硬边界？至少核对：

- Agent Teams、subagent 消息/等待/中断、跨普通 Session 消息各自的范围、持久性、并发与回复语义；
- LiveShare（试验）、远程连接、远程访问、Device Hub 的身份与权限边界，以及依赖的外部服务是否存在；
- Forge、Webhook、IM、ACP/SDK、插件间 Cordis 服务/事件与 Typert Remote 的职责与限制；
- 多用户、多 Host、多进程、文件并发与 session log/存储的唯一事实边界。

把可复核的文件/服务/行号与推断写进 `dsh-team/docs/research/01-dsh-native-collaboration-baseline.md`。

## Answer

DSH 0.3.0-rc.5 原生只覆盖单 Host 的 subagent 树（Agent Teams/消息）与单 Host 的 Session 共享（Remote owner 配对、试验性 LiveShare）。Agent Teams 的持久任务板有依赖与 CAS，但仅限单进程/单树，不释放 owner、不锁文件、无 worktree/merge；跨 Session 消息只保证入箱，默认关闭且无速率/跳数限制；QR/配对是 owner 权限而非成员角色，Device Hub 不是用户目录；LiveShare 未启用、外部 Relay 不随包交付，且 `run_code` 可越出 share 沙箱。Forge 仅轮询且计时器/快照进程内，Webhook 是 fire-and-forget，IM 只是聊天桥。Cordis 服务/事件/Storage Domain 均进程内，Typert Remote 是 Client↔Host，WebServer 是入站边缘，MCP client/ACP/SDK 都不是跨 Host 团队总线。结论：跨人、跨进程的团队事实需要外部权威服务，DSH 侧做已认证适配器。详见 [DSH 原生协作能力基线](../../../docs/research/01-dsh-native-collaboration-baseline.md)。
