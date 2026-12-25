# DSH 机制基线与硬边界

Type: research
Status: resolved
Blocked by:

## Question

DSH 0.3.0-rc.5 到底提供哪些可用于“持续自改进”的机制，哪些边界不能越过？至少核对：

- session log / session projections / session query、事件模型与“模型可见即已记录”的约束；
- storageDomain / storage / domain、profile 目录与跨会话持久化，插件自有数据的合法载体；
- `ctx.tools` 注册与执行流水线、`tools/pre-execute` / guard / result、权限与审批；
- `agent/*` 事件、Agent 预设、系统提示词、skills、commands、goals、schedules、subagents / workflow、jobs、worktrees；
- 插件管理、bundle、Config / configEditor、HMR 与安装/重载路径；
- 遥测、审计、session 查询与外部 GitHub review issue 闭环的衔接点。

输出：`dsh-rsi/docs/research/01-dsh-mechanisms.md`，给出可复核的安装版路径/行号、运行时 inspect 结论、失效条件与仍未验证项。

## Answer

已完成：[01-dsh-mechanisms.md](../../../docs/research/01-dsh-mechanisms.md)。关键结论：

- session log 是会话事实源，模型可见即已记录；外部插件不新增 Session 事件、不调用 `appendPluginRecord`；外部评测/issue 与 session 的关联需自建 `(sessionId, seq, turn, step, callId)` 并用 `sessionQuery` 回验；`ctx.sessionQuery` 无 per-plugin ACL，FTS 默认关闭。
- `storageDomain` 是合法的 Host 侧持久 KV，但只适合可重建索引/游标/缓存；权威改进账本应使用 Git 文件。`ctx.profileContext` 不是存储。
- 工具审批/guard 只能单向收紧；子 Agent 的审批被固定为不可扩权、不能向人提问（`DELEGATED_CALLER`）；人工批准/提问必须由 lead 发起。Host 插件代码在工作区沙箱外进程内运行。
- Goals 无独立 evaluator、activation 在 resume/fork 后 disarm；Schedule 回执只证明 inbox 持久化；Jobs 为进程内、重启/HMR 后可能丢失；Worktree 不复制未提交改动。
- 自修改真实路径：HMR 默认不监听源码，link 目录改文件后需 recomposition 或重启；替换失败不恢复旧代码；`updateBundle` 只升不降、无内建 rollback；`configEditor`/`ctx.pluginManager` 服务级调用是否有审批门未验证，MVP 不应注入或依赖自动安装。
- 本文的 16 项 PoC 与未验证清单是进入 Building 前的前置验证输入。
