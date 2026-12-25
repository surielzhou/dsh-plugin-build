# dsh-team — Status

- Last updated: 2026-12-26
- Stage: `Research`
- One-liner: 调研轮完成——有条件可行；推荐「本机 DSH 薄插件 + 显式团队协议 + 外部 Team Hub」，尚无实现，待用户决定主拓扑。
- Iteration owner: 本会话（lead），2026-12-26
- Wayfinder map: [dsh-team/.scratch/dsh-team-research/map.md](.scratch/dsh-team-research/map.md)

## Current

无（调研增量已完成；等待用户回答票 05，不在未决定前进入规格或实现）。

## Done

- [x] 2026-12-26：建立 `dsh-team/` 目录、README、STATUS；登记根 [PLUGINS.md](../PLUGINS.md) 索引；建立研究地图与票据。
- [x] 2026-12-26：完成 [DSH 原生协作能力基线](docs/research/01-dsh-native-collaboration-baseline.md)，核对运行版 0.3.0-rc.5 的 Agent Teams、subagent/跨 Session 消息、LiveShare、Remote/Device Hub、Forge/Webhook/IM 与插件通信面。
- [x] 2026-12-26：完成 [Agent 互操作协议](docs/research/02-agent-interop-protocols.md)、[多 Agent 协作先例](docs/research/03-agent-orchestration-prior-art.md)、[人类与分布式协作先例](docs/research/04-distributed-collaboration-prior-art.md)、[安全与治理](docs/research/06-security-and-governance.md) 四条外部调研线（一手来源，访问日期 2026-12-26）。
- [x] 2026-12-26：产出 [可行性综合与候选架构](docs/research/05-feasibility-and-architecture.md)：有条件可行；比较单 Host、LiveShare、Team Hub + 本机 DSH、Git/Issue 联邦；推荐 Team Hub + 本机薄插件，给出三层事实域、协议分层、状态机、安全门与验证假设 H1–H6。
- [x] 2026-12-26：回写 Wayfinder：01–04、09 五张 research 票 resolved；05 主拓扑、06 v0 场景、07 事实源/协议、08 最小验证实验保持 open，并写清建议默认值。

## Next

1. 由用户先回答 [票 05 主拓扑与信任边界](.scratch/dsh-team-research/issues/05-topology-and-trust.md)；建议采纳 B（本机 DSH + Team Hub）。
2. 回答 [票 06 v0 场景与验收](.scratch/dsh-team-research/issues/06-v0-scenario-and-acceptance.md) 与 [票 07 事实源与通信协议](.scratch/dsh-team-research/issues/07-truth-and-protocol.md)。
3. 完成 [票 08 最小验证实验](.scratch/dsh-team-research/issues/08-poc-spike-plan.md) 的设计与执行；通过后写 `docs/specs/dsh-team.md`，再进入 `Spec` → `Building`。
4. 进入 `Building` 前按 AGENTS §8 建立 baseline 与同口径评测；首个待评审版本安排非主 owner 的 Agent 评审并按规范提 review issue。

## Blockers / Decisions needed

- **票 05（先决）**：是否以「本机 DSH 薄插件 + 外部 Team Hub」起步？若不，是否接受单 Host 共享 owner 的信任边界，或改用 Git/Issue 联邦？
- **票 06/07**：v0 场景、角色、非目标；团队事实源与协议传输/幂等/接管/唤醒策略（建议已写入地图，但仍需用户确认）。
- **票 08**：先做哪个最小原型以及通过门槛；在决定和实验前不写 bundle、不改 profile。

## Verification

- 运行版：`cordis_inspect` Host `Runtime.getVersion` 返回 `0.3.0-rc.5`（2026-12-26）。
- live 核对：`Config.listConfigs` 显示 `agent-team`/`tool-agent-team` 为 `schema`，`tool-session-control` 为 `inactive`，LiveShare/Webhook/IM 无 live 条目；Forge 相关 live 条目存在；`Service.listService` 只是静态 API 目录，未当挂载证据。详见 [笔记 01 §1–§4](docs/research/01-dsh-native-collaboration-baseline.md)。
- 来源：本机 DSH 随安装版 `docs/`、相关包 `README.md` 与关键 `package.json`（已读）；外部官方来源链接见各笔记，均标访问日期 2026-12-26；A2A v1.0、MCP 2026-07-28、ACP v2 Preview（2026-11-20）和 OWASP Agentic 2026 页面已由 lead 复核访问。
- 文档检查（2026-12-26）：脚本检查 19 个 Markdown 文件内的 72 条内部相对链接，`missing=0`；`git diff --check -- PLUGINS.md dsh-team` 退出码 0；对 81 个唯一外部 Markdown 链接目标发 HTTP 检查，80 个返回 2xx、1 个返回 308 重定向（`modelcontextprotocol.io/.../security_best_practices`，浏览器会跟随）。
- 未验证：没有实现/安装任何 `dsh-team` 插件；没有执行故障注入、渗透、真实多机或多用户演练、成本测量；未验证真实 LiveShare Relay、DSH MCP client 对 2026-07-28/Tasks 的兼容性；外部链接可用性不等于其内容被逐条实测。
