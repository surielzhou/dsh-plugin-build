# dsh-team — Status

- Last updated: 2027-01-02
- Stage: `Research`
- One-liner: 已完成三款 DSH 竞品的源码与架构对照。建议以已有 PR 验证接收人独立复测、识别过期报告和接管。部署方式未定，尚无实现。
- Iteration owner: Codex，2027-01-02
- Wayfinder map: [dsh-team/.scratch/dsh-team-research/map.md](.scratch/dsh-team-research/map.md)

## Current

## Done

- [x] 2027-01-02 完成[调研票 11](.scratch/dsh-team-research/issues/11-competitor-architecture.md)。对照 [dsh-team-hub 的共享网关](docs/research/11-dsh-team-hub-source.md)、[GatherThread 的跨机执行与代码交付](docs/research/12-gatherthread-source.md)、[Relay 的 Issue 交接及可选 Runner](docs/research/13-relay-source.md)，写明[差异化场景、代价与对照实验](docs/research/14-architecture-comparison.md)。票 05–08 仍开放。

- [x] 2027-01-02 完成[调研票 10](.scratch/dsh-team-research/issues/10-evidence-review.md)。[总览](docs/research/10-team-reference-index.md)收录 [23 篇论文](docs/research/07-team-papers.md)、[18 条社区讨论](docs/research/08-team-community.md)、[24 个高星开源项目和 7 个专项对照](docs/research/09-team-projects.md)。比较了分工、交接、授权、合并验收和断线接管。主拓扑仍待票 05 确定。

- [x] 2026-12-26：建立 `dsh-team/` 目录、README、STATUS；登记根 [PLUGINS.md](../PLUGINS.md) 索引；建立研究地图与票据。
- [x] 2026-12-26：完成 [DSH 原生协作能力基线](docs/research/01-dsh-native-collaboration-baseline.md)，核对运行版 0.3.0-rc.5 的 Agent Teams、subagent/跨 Session 消息、LiveShare、Remote/Device Hub、Forge/Webhook/IM 与插件通信面。
- [x] 2026-12-26：完成 [Agent 互操作协议](docs/research/02-agent-interop-protocols.md)、[多 Agent 协作先例](docs/research/03-agent-orchestration-prior-art.md)、[人类与分布式协作先例](docs/research/04-distributed-collaboration-prior-art.md)、[安全与治理](docs/research/06-security-and-governance.md) 四条外部调研线（一手来源，访问日期 2026-12-26）。
- [x] 2026-12-26：产出 [可行性综合与候选架构](docs/research/05-feasibility-and-architecture.md)：有条件可行；比较单 Host、LiveShare、Team Hub + 本机 DSH、Git/Issue 联邦；推荐 Team Hub + 本机薄插件，给出三层事实域、协议分层、状态机、安全门与验证假设 H1–H6。
- [x] 2026-12-26：回写 Wayfinder：01–04、09 五张 research 票 resolved；05 主拓扑、06 v0 场景、07 事实源/协议、08 最小验证实验保持 open，并写清建议默认值。

## Next

1. 结合[竞品源码对照](docs/research/14-architecture-comparison.md)与[外部证据](docs/research/10-team-reference-index.md)讨论[票 05 主拓扑与信任边界](.scratch/dsh-team-research/issues/05-topology-and-trust.md)。先明确哪些检查需要接收人自己的环境、是否接受人工裁决、何时必须自动接管。
2. 回答 [票 06 v0 场景与验收](.scratch/dsh-team-research/issues/06-v0-scenario-and-acceptance.md) 与 [票 07 事实源与通信协议](.scratch/dsh-team-research/issues/07-truth-and-protocol.md)。
3. 完成 [票 08 最小验证实验](.scratch/dsh-team-research/issues/08-poc-spike-plan.md) 的设计与执行；通过后写 `docs/specs/dsh-team.md`，再进入 `Spec` → `Building`。
4. 进入 `Building` 前按 AGENTS §8 建立 baseline 与同口径评测；首个待评审版本安排非主 owner 的 Agent 评审并按规范提 review issue。

## Blockers / Decisions needed

- **票 05（先决）**　A 共享执行环境、B 各机 DSH 加独立 Hub、C 复用 Git 与 Issue 平台均待选择。尚无本团队的冲突率、人工恢复耗时或服务维护成本数据。
- **票 06/07**：v0 场景、角色、非目标；团队事实源与协议传输/幂等/接管/唤醒策略（建议已写入地图，但仍需用户确认）。
- **票 08**：先做哪个最小原型以及通过门槛；在决定和实验前不写 bundle、不改 profile。

## Verification

### 2027-01-02 三款竞品源码

- 用 `gh api graphql` 确认默认分支的完整提交。按提交读取上游源码快照，分别为 dsh-team-hub `64e40ad`、GatherThread `404d14e` 和 Relay `6072a84`。用 `gh api` 读取各提交的 Git 文件树，按 Git blob 标识逐份比对笔记 11–14 引用的 68 个文件（16、24、28）。214 处文件引用均匹配提交且位于有效行范围。3 个固定仓库目录及 4 个 GitHub 文档链接用 `curl -L` 去片段检查，均返回 200。
- 复核本机 DSH `0.4.0-rc.2` 随包的 Agent Teams、Session Control 和插件开发指引。仅静态阅读竞品源码和上游测试断言，未运行第三方代码、安装插件、连接真实协作账号或修改 profile。未取得实时 `cordis_inspect` 结果。未验证兼容性、两机并发、交接收益或成本。
- 用 Python 检查本插件 29 份 Markdown 和根索引中指向本插件的链接，共 170 条相对链接和锚点，缺失 0。07–14 表格列数、07–09 条目编号及票据状态核对通过。7 张调研票已解决，另 4 张开放。

### 2027-01-02 扩展调研

- 按 `dsh-doc` 只读核对本机 Desktop 安装包中 `@deepseek-ai/dsh/package.json` 为 `0.4.0-rc.2`，以及 `dsh-agent-team/README.zh.md` 和 `src/task-board.ts`。原生团队板仍限单进程的子 Agent 树。本轮没有 `cordis_inspect` 实时挂载结果。
- 通过 `gh api graphql` 核对 31 个仓库的星数、归档状态、默认分支提交与 73 个固定版本文件（含 31 份 LICENSE），检查引用行号在文件范围内。24 个主表项目均达到 1,000 星。另 4 个按 DSH 相关性收录，3 个因自定义或附加许可单列。
- 07–10 的其他 67 个外部地址去片段、去重后用 `curl -L` 检查，全部最终返回 HTTP 200。地址可达仅说明页面可访问。论文数据与社区经历均未在 DSH 复现，未安装外部项目或修改 profile。
- 用 Python 检查本插件 24 份 Markdown 与根索引中指向本插件的 127 条相对链接和文内锚点，缺失 0。07–10 的条目编号与表格列数检查通过。

### 2026-12-26 首轮调研

- 运行版：`cordis_inspect` Host `Runtime.getVersion` 返回 `0.3.0-rc.5`（2026-12-26）。
- live 核对：`Config.listConfigs` 显示 `agent-team`/`tool-agent-team` 为 `schema`，`tool-session-control` 为 `inactive`，LiveShare/Webhook/IM 无 live 条目；Forge 相关 live 条目存在；`Service.listService` 只是静态 API 目录，未当挂载证据。详见 [笔记 01 §1–§4](docs/research/01-dsh-native-collaboration-baseline.md)。
- 来源：本机 DSH 随安装版 `docs/`、相关包 `README.md` 与关键 `package.json`（已读）；外部官方来源链接见各笔记，均标访问日期 2026-12-26；A2A v1.0、MCP 2026-07-28、ACP v2 Preview（2026-11-20）和 OWASP Agentic 2026 页面已由 lead 复核访问。
- 文档检查（2026-12-26）：脚本检查 19 个 Markdown 文件内的 72 条内部相对链接，`missing=0`；`git diff --check -- PLUGINS.md dsh-team` 退出码 0；对 81 个唯一外部 Markdown 链接目标发 HTTP 检查，80 个返回 2xx、1 个返回 308 重定向（`modelcontextprotocol.io/.../security_best_practices`，浏览器会跟随）。
- 未验证：没有实现/安装任何 `dsh-team` 插件；没有执行故障注入、渗透、真实多机或多用户演练、成本测量；未验证真实 LiveShare Relay、DSH MCP client 对 2026-07-28/Tasks 的兼容性；外部链接可用性不等于其内容被逐条实测。
