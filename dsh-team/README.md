# dsh-team

> `Research` · [三款 DSH 竞品对比](docs/research/14-architecture-comparison.md) · [扩展调研总览](docs/research/10-team-reference-index.md) · [进度与证据](STATUS.md) · [待定的部署方式](.scratch/dsh-team-research/issues/05-topology-and-trust.md)

## 这是什么

`dsh-team` 是规划中的 DSH 团队开发插件项目：让多名开发者使用 DSH 共同开发、推进任务，并给插件间与 Agent 间的协作定义明确、可授权的通信机制。

**当前没有可安装的插件或可用功能。** 这个目录目前只有调研笔记、可行性综合判断和 Wayfinder 决策票；不要在 DSH 里寻找或安装 `dsh-team` 包。

## 确认架构前先看什么（2027-01-02）

[源码对比](docs/research/14-architecture-comparison.md)沿同一次交接，分别追踪了共享宿主、跨机授权执行、基于 Issue 的交接与可选 Runner。**建议先验证“在我的 DSH 复测”。** 同事打开已有 PR，核对自己拿到的代码、实际测试的版本和剩余验收项。更新提交时保留旧报告，转交修复责任时另行确认。尚未确定是否作为首个功能。

[调研总览](docs/research/10-team-reference-index.md)对照了 [23 篇论文](docs/research/07-team-papers.md)、[18 条社区讨论](docs/research/08-team-community.md)、[24 个高星开源项目和 7 个专项样本](docs/research/09-team-projects.md)。建议先测现有 Git 平台上的人工交接，再比较独立 Team Hub 能否减少重复认领、断线改派和人工恢复的成本。共享一个 Host 另需核实每人的实际权限。部署方式尚未选定。

本机 DSH 安装包 `0.4.0-rc.2` 中的 Agent Teams 仍为单进程任务板。此次复核限于随包文档和源码，未做多机实验。

## 首轮调研结论（2026-12-26）

**有条件可行。** 推荐形态不是「只写一个 DSH bundle」，而是：

> **每人本机 DSH 薄插件 + 显式团队协议 + 外部 Team Hub，代码仍以 Git 为事实。**

- DSH `0.3.0-rc.5` 已有 Agent Teams、subagent/跨 Session 消息、试验性 LiveShare、Remote 配对、Forge、Webhook 等积木，但 Agent Teams 只限单进程/单子 Agent 树；Remote 配对得到的是同一 Host 的 `owner` 权限；LiveShare 依赖未随包交付的 Relay 且安全/权限边界尚不适合作为团队底座。跨人、跨 DSH 进程的团队事实需要外部权威服务。
- MCP、A2A、ACP、AG-UI 各解决一层（工具接入、跨 Agent 委派、宿主驱动 Agent、界面事件），都不是团队协作总线；建议 Team API 掌握状态机、幂等、租约与审计，协议只做边界适配。
- 现有多 Agent 编排系统可借任务账本、显式交接、checkpoint、审批门禁、工作区隔离与预算控制，但它们没有开箱的团队身份与租户治理，不能把「人」简单当作 Agent。
- 建议 v0（待确认）：两人、两机、同一 Git 仓库；Team Hub 只存成员、工作项、租约、消息、审批、审计与产物引用；代码/模型密钥/原始 Session 日志留在各自本机；代码合并仍走 Git 平台的评审与检查门禁，v0 不自动合并。

完整论证、候选拓扑、通信契约与验证实验见 [可行性综合](docs/research/05-feasibility-and-architecture.md)。

## 怎么用（当前）

现在没有运行入口，不能安装。可按以下顺序审阅与推进：

1. 先读[交接场景与竞品源码对比](docs/research/14-architecture-comparison.md)和[扩展调研总览](docs/research/10-team-reference-index.md)，再对照[首轮可行性综合](docs/research/05-feasibility-and-architecture.md)的 §4 拓扑比较与 §5 验证计划。
2. 读 [研究地图](.scratch/dsh-team-research/map.md) 的 `Decisions so far`、`Not yet specified` 与四张 open 票（05–08）。
3. 对票 05（主拓扑与信任边界）先作决定；之后才是票 06/07，再写最小验证实验与规格。
4. 进入 `Spec` 后才创建包、安装 bundle 和改 DSH profile；当前调研没有改过它们。

## 首轮候选架构 B

```text
开发者 A 的 DSH（Agent / Session / 本地代码与密钥）
开发者 B 的 DSH（Agent / Session / 本地代码与密钥）
        │ 仅出站 HTTPS：命令 + 事件流/游标
        ▼
   Team Hub：成员/角色 · 工作项 DAG + CAS · 租约/fencing
             消息/收件箱 · 审批/审计 · 产物引用
        │ 引用/门禁快照（不复制代码）
        ▼
   Git 平台：branch / commit / PR / checks / review / merge queue
```

三个事实域各只有一个写入方：**代码与评审归 Git 平台；单 Agent 执行归各自本机 Session log；团队协作归 Team Hub**。DSH 侧建议提供 Host 服务、Agent 工具、Client 任务板和插件参与契约；内部插件走类型化 Team 服务，跨进程走 HTTP 命令 + 可重放事件流（传输选型待票 07），消息/任务正文一律按不可信数据处理。细节与约束映射见 [可行性综合 §3](docs/research/05-feasibility-and-architecture.md)。

## 调研材料

| 文档 | 回答的问题 |
|---|---|
| [01 · DSH 原生协作能力基线](docs/research/01-dsh-native-collaboration-baseline.md) | 0.3.0-rc.5 原生能做什么、边界在哪、当前 profile 实际挂载了什么 |
| [02 · Agent 互操作协议](docs/research/02-agent-interop-protocols.md) | MCP / A2A / ACP / AG-UI 各自负责哪一层，版本与边界是什么 |
| [03 · 多 Agent 协作与编排先例](docs/research/03-agent-orchestration-prior-art.md) | Claude Code Agent Teams、OpenAI Agents SDK、Microsoft Agent Framework、LangGraph、CrewAI 有什么可借/不可借 |
| [04 · 人类团队与分布式协作先例](docs/research/04-distributed-collaboration-prior-art.md) | Git/评审门禁、CRDT、NATS JetStream、Temporal、身份与租户治理 |
| [05 · 可行性综合与候选架构](docs/research/05-feasibility-and-architecture.md) | 能不能做、推荐拓扑、三个事实域、协议分层、状态机与验证实验 |
| [06 · 安全与治理](docs/research/06-security-and-governance.md) | 威胁表、v0 安全门与残余风险 |
| [07–10 · 论文、社区讨论、开源项目及总览](docs/research/10-team-reference-index.md) | 什么情况需要独立 Hub，哪些工作可先用 Git 平台完成 |
| [11 · dsh-team-hub](docs/research/11-dsh-team-hub-source.md) | 网关如何分配对同一个 DSH Web 的访问和审批权限 |
| [12 · GatherThread](docs/research/12-gatherthread-source.md) | 跨设备消息、借用 Agent、掉线恢复与四条代码交付路径如何工作 |
| [13 · Relay](docs/research/13-relay-source.md) | Issue 交接、本机投递、PR 与可选 Runner 各自能确认什么 |
| [14 · 竞品对比与差异化建议](docs/research/14-architecture-comparison.md) | 接收人如何独立复测，何时才值得自动接管 |
| [研究地图与决策票](.scratch/dsh-team-research/map.md) | 共 11 张票，7 张 research 已解决，05–08 仍开放 |
| [STATUS.md](STATUS.md) | 当前进度、Done/Next/Blockers 与验证证据 |

01–06 记录首轮调研时的版本与来源。07–10 记录论文、原帖及固定提交。11–14 记录固定版本的源码与测试断言，未运行第三方项目或做兼容性验收。

## 明确不做（本轮与 v0 建议）

- 不修改 DSH 核心、不新增 Session 事件类型、不手改用户 profile。
- 不把 LiveShare 或共享 owner 登录当作多用户权限系统。
- 不让 Hub 接收本机模型密钥、Launch token 或默认上传完整 Session transcript/代码。
- 不自动合并代码、不把 Hub 任务 `done` 当作代码已合并。
- 不在 v0 做通用工作流平台、CRDT 文档编辑、多团队/跨组织联邦、第三方插件市场。

