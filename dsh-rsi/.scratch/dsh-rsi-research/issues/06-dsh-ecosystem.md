# 现有 DSH 自改进 / RSI / 评测生态

Type: research
Status: resolved
Blocked by:

## Question

本机 DSH 0.3.0-rc.5 的官方实验组件（如 `dsh-tool-cordis`、auto-review、worktree）以及第三方 DSH 生态中与 RSI、自进化、记忆/技能沉淀、评测与观测相关的包（`dsh-rsi-memory`、`dsh-open-dream-rsi`、`@dsh-agent-rsi/*`、`@metaharness/darwin`、`dsh-eval`、`dsh-agent-observe` 等）各自做了什么、声称什么、许可/版本/来源如何？哪些可复用、哪些是竞争/风险源、哪些必须自研？

输出：`dsh-rsi/docs/research/06-existing-dsh-ecosystem.md`；第三方 README 只算作者声明，必须与已核验事实分开，不安装、不执行、不改 profile。

## Answer

已完成：[06-existing-dsh-ecosystem.md](../../../docs/research/06-existing-dsh-ecosystem.md)。关键结论（第三方均为 README/npm 元数据观察，未安装实测）：

- 随安装版 rc.5 的 `dsh-tool-cordis` 是只读 `cordis_inspect`；npm `latest` 0.0.1-rc.1 才带 mount/unmount（模型写临时插件），契约不同且不是安全边界。**严禁裸 `@latest` 安装官方包**；官方 0.3.0-rc.5 在 `next`。
- 现有第三方 RSI 项目各有侧重：`dsh-rsi-memory` 做记忆/护栏/提示词（含试验期回退、预算/租约、安全单调性，但自动注入/模型评审是风险）；`dsh-open-dream-rsi` 做冻结 LLM 的任务策略反事实回放（不是插件版本改进，沙箱不是容器）；`@dsh-agent-rsi/*` 做 replay/评测/campaign 归档（CLI 优先，command 评测器可执行任意命令）；`@metaharness/darwin` 非 DSH 插件。
- 评测侧：`dsh-eval@0.5.41` 声明兼容 `^0.3.0-rc.5`，统计/provenance/CI gate 最完整，是首选 adapter 候选，但需审计并核实隔离 `DSH_HOME` 下凭据注入；`@dsh-agent-rsi/replay+eval` 可作第二候选（不要同时接）；`@dsh-plugin-evaluation/portable-runner` 可作受限 case 执行库（host callback 是信任边界）；`dsh-agent-observe` 运行时拉 `main`/可移动 tag 的数据集、许可缺失，需规避。
- **没有现成项目**把「候选账本 + 独立评审 + 人工发布门 + 回滚 + 元改进」做成 DSH 原生统一基座；`dsh-rsi` 应自研契约/账本/门禁，把评测/观测/回放放 adapter 后。
- 风险：官方 npm 版本漂移、运行时下载、许可缺失、自动注入/外发、沙箱错觉、Host 代码 profile 级爆炸半径、统计/复现陷阱；PoC 前不进默认路径。
