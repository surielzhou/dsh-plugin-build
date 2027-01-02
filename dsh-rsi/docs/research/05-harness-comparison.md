# 05 其它 Agent harness 的自我改进原语对照

> 调研日期：**2026-12-26**（Asia/Shanghai）。外部事实只取官方文档、官方仓库或官方博客，URL 见文末「来源」。DSH 列已与同日 [`01-dsh-mechanisms.md`](01-dsh-mechanisms.md) 的已核事实对齐（安装版 `@deepseek-ai/dsh@0.3.0-rc.5` 的随安装文档、包 README/源码、bundle patch 与 `cordis_inspect` 只读探针；文件位于 `.../app.asar/dsh/node_modules/@deepseek-ai/`）。本笔记是文档对照，未对外部 harness 做本地实机验证；推断均标明。

## 结论速览

Claude Code 与 Codex 都把「持久指令、可选自动记忆、可复用技能、生命周期钩子、插件」做成产品原语 [CC-1][CX-4]。最大差异在验证：Claude Code 有内建的 `claude plugin eval`，用 with/without 两臂测插件增量；Codex 官方给出的是以 `codex exec --json` 自建评测的食谱 [CC-7][CX-7]。OpenHands 把自写记忆、实验性 Critic、基准评测脚本与插件打包都放进官方文档；LangGraph 只提供持久化、`interrupt()` 与评测接入点，把记忆写入和评审策略留给应用 [OH-1][LG-2]。四者都没有证明「自动改记忆/技能 → 自动验证 → 自动发布」可绕过人工信任边界；文档承诺的是原语与流程，改进是否有效仍由使用方验证。

## 机制对照表

| 机制 | Claude Code | OpenAI Codex | 开源框架：OpenHands / LangGraph | DSH 0.3.0-rc.5 |
|---|---|---|---|---|
| 持久指令 / 记忆 | `CLAUDE.md`/`AGENTS.md` 分层加载，`/memory` 可查看编辑；Claude 自写 auto memory：每仓库 memory 目录，`MEMORY.md` 前 200 行或 25KB 注入，本地会话默认开、可关可删 [CC-1] | `AGENTS.md` 按「全局→项目」拼接（默认 32 KiB）；本地 memories 默认关，开启后由 Codex 后台生成记忆文件，文档称其为生成状态 [CX-1][CX-4] | **OpenHands**：`AGENTS.md` + 可选两层 `MEMORY.md`，agent 自维护；注入包在 `<UNTRUSTED_CONTENT>`，约 6,000 字符上限 [OH-1][OH-2]。**LangGraph**：checkpointer 存线程状态，Store 存跨线程 namespace，写入逻辑由应用代码决定 [LG-1][LG-2] | `dsh-agent-instructions` 把用户全局与项目 `AGENTS.md`/`CLAUDE.md` 作为可重放 `user/message` 加载；无内建自动记忆，官方仅有第三方 memory MCP 的默认关闭参考配置 [DSH-INSTR][DSH-MEM] |
| 可复用技能 | `SKILL.md`，正文按需加载，支持个人/项目/插件作用域、`context: fork` 隔离子 Agent 执行、`allowed-tools`；有 skill-creator 评测环路 [CC-2] | `SKILL.md` 目录（脚本、references、assets），`.agents/skills` 或用户/管理员/系统位置；渐进披露，支持 `$skill` 显式触发 [CX-2] | **OpenHands**：`.agents/skills/SKILL.md`（Agent Skills 规范）+ `triggers`/`paths`；旧 `.openhands/microagents/` 仍兼容 [OH-2]。**LangGraph**：未见内建技能加载器；程序性记忆可由 Store/prompt 自行实现 [LG-2] | `ctx.skills` 分层注册表：`.dsh/skills`、`.agents/skills` 等按 rank 合并，正文按需读取、`skills/change` 使目录缓存失效；standard preset 挂载 `dsh-tool-skill`/`skill-filesystem`，模型侧才出现 `skill({name})` 与目录提示 [DSH-SKILLS][DSH-01] |
| 事件钩子 | `PreToolUse`/`PostToolUse`/`Stop`/`SessionStart` 等；command/HTTP/MCP/prompt/agent 处理器，可阻断或补上下文；插件可带 hooks [CC-3] | `hooks.json` 或 `config.toml`：`PreToolUse`、`PermissionRequest`、`Stop`、`SessionStart` 等；command 与 MCP 工具处理器；非托管 hooks 须人工审阅并信任当前哈希 [CX-3] | **OpenHands**：`.openhands/hooks.json` 六个事件，兼容 Claude Code 格式，exit 2 阻断；插件可带 hooks 并注入 `PLUGIN_ROOT` [OH-3]。**LangGraph**：未见产品级 hooks 清单；扩展在节点/中间件，`interrupt()` 可暂停 [LG-3] | Cordis 类型化事件：`agent/pre-step`、`tools/pre-execute`、`tools/post-execute`、`llm/stream` 等 waterfall（`agent/request` 已 deprecated）；pre-execute 只能 allow/deny/cancel/ask、不能改参数；注册随插件卸载或 agent disposal 自动 unwind [DSH-ARCH][DSH-01] |
| 隔离评审 | 子 Agent 独立上下文，可限工具/模型/权限；`isolation: worktree`；插件子 Agent 不能带 `hooks`/`mcpServers`/`permissionMode` 等 [CC-4] | 内置 `default`/`worker`/`explorer` 与自定义 TOML agent；子 Agent 继承父级 sandbox 与审批，自定义文件不能另设只读沙箱 [CX-5] | **OpenHands**：实验性 Critic 给 0–1 分并可自动追加反馈迭代；Docker 等沙箱后端 [OH-6][OH-9]。**LangGraph**：`interrupt()` 暂停图，checkpointer 保存状态，由外部调用方恢复 [LG-3] | `ctx.subagents` 子会话与 workflow 可派生多个子 Agent；`spawn` 可独立选 preset（`fork` 继承父组合），但权限自启动时固定、不可扩权，需审批的操作自动拒绝；子 Agent 不能向人提问（`userQuestions` 拒绝 subagent origin），人类批准须由 lead 发起；无内建「评审员」角色 [DSH-01][DSH-SUBAGENT][DSH-WORKFLOW] |
| 评测 / 观测 | `claude plugin eval`：隔离会话、每臂默认 3 次、grader、with/without 的 Δ、CI 阈值；OTel 指标/事件，成本与工具结果归因 [CC-7][CC-8] | `codex exec --json` 输出 JSONL trace；官方博客示例：确定性检查 + `--output-schema` 的结构化 rubric 评审；OTel 默认关 [CX-7][CX-8] | **OpenHands**：Critic、OTel/Laminar 技能监控指南（如建议采纳率）、仓库 `evaluation/` 的 benchmark harness [OH-6][OH-7][OH-8]。**LangGraph**：LangSmith 离线/在线评测：dataset、evaluator、experiment、trace [LG-4] | 未见内建插件评测门禁；session log 是会话事实源，`sessionQuery` 精确读/`filterEvents` 可用，但 **FTS 全文搜索默认关闭**（`session-query-sqlite` 为 `openAt: never`；需自建索引或显式开启）；`sessionTelemetry`/OTel 是出站观测（OTel backend 默认 feedback-only，redaction 规则需自挂），不是本地评测证据总线；goals 无独立 evaluator [DSH-01][DSH-TELEMETRY] |
| 插件分发 / 版本 | 插件目录（`plugin.json` 可含 version）由 marketplace 的 `.claude-plugin/marketplace.json` 分发、安装；官方/社区/第三方分层；缓存路径含版本 [CC-5][CC-6] | 插件含 skills/MCP/hooks，Universal plugin directory 与 CLI `/plugins`；marketplace 分源；打包与提交有官方指南 [CX-6][CX-2] | **OpenHands**：`.plugin`/`.claude-plugin` 的 `plugin.json`（含 version）；本地、GitHub ref/tag、官方 `OpenHands/extensions`；社区 registry [OH-4]。**LangGraph**：按普通库/包分发，未见制品市场 | `Custom plugin indexes`（实验性）：索引逐版本列 semver、发布时间、npm 或 git commit 来源、`engines.dsh`；安装前确认；`plugin_manager` 管理安装/移除，但 `updateBundle` 只升不降、无专用回滚 API，HMR 替换失败不恢复旧代码 [DSH-MARKET][DSH-PM][DSH-01] |
| 审批 / 权限 | 权限规则与沙箱管模型工具调用，**不覆盖**插件 hooks/monitors/MCP 进程（以用户权限在沙箱外跑）；`allowManagedHooksOnly` 等管理员控制 [CC-3][CC-6] | sandbox（read-only/workspace-write/danger-full-access）+ approval policy；子 Agent 继承父设置；`.git`、`.agents`、`.codex`、`.aws` 等写保护 [CX-5][CX-8] | **OpenHands**：AlwaysConfirm/NeverConfirm/ConfirmRisky + SecurityAnalyzer 风险分级；`execute_tool()` 绕过分析与确认 [OH-5]。**LangGraph**：HITL 由 `interrupt()`/`Command(resume=...)` 自建，无默认沙箱 [LG-3] | sandbox 与 approval 两个独立旋钮，由 permission preset 组合；审批 fail-closed，仅 `allowed-once`，无 allow-always/remembered rules/grant store，`approval/asked/decided` 入日志但不入模型上下文；**安装的 Host 插件在进程内、workspace 沙箱外运行**；`plugin_manager` 工具动作需 danger-full-access 或逐次审批（直接 service/`configEditor` 调用未见门，未验证）[DSH-APPROVAL][DSH-PM][DSH-01] |

## 「改进闭环」能否成立

**Claude Code**：写记忆有两条官方路径——人写 `CLAUDE.md`，Claude 写 auto memory（`MEMORY.md` 加主题文件，`/memory` 可审阅、编辑、删除）；但官方明确二者是上下文不是强制配置，强制约束要用 hooks [CC-1]。改动权在人、Claude 与插件作者，组织可用 managed settings 管控；第三方 marketplace 的插件内容 Anthropic 不验证 [CC-6]。验证是四者中最产品化的：`claude plugin eval` 自动建 with/without 对照、隔离环境、输出 Δ 并按阈值给 CI 退出码；skill-creator 与 plugin eval 的用例格式互不通用 [CC-7][CC-2]。回滚：memory 可直接删改，指令在 Git，插件可禁用/卸载；本次**未查到一键回滚插件版本的官方承诺**，而 auto-update 开启时已审阅的插件文件会在后台更新 [CC-6]。

**OpenAI Codex**：经验写入靠人写 `AGENTS.md`/技能，或开启 memories 后由 Codex 后台生成；必须长期遵守的规则官方建议放 `AGENTS.md`/仓库文档 [CX-4]。改动权分人、管理员与插件作者；非托管 hook 按定义哈希审阅信任，插件更新改了脚本要重审 [CX-3]。验证是官方博客给出的工程路径（`codex exec --json` trace → 确定性检查 → rubric），不是内建门禁；本次**未查到**与 `claude plugin eval` 对等的内建插件评测命令或 with/without 对照 [CX-7][CX-9]。回滚主要靠官方建议的 Git 分支/提交/补丁流程；memories 是生成状态，未见版本化回滚 [CX-8]。

**OpenHands**：开启 persistent memory 后 agent 自写两层 `MEMORY.md`，注入时被标为不可信提示；可人工改删或提交仓库 [OH-1]。技能、插件、hooks 由作者/仓库维护，extension registry 是社区共享 [OH-2][OH-4]。验证可拼成闭环：Critic（实验性）低分自动重试；监控指南给出日志→指标→看板→反馈聚合；仓库有 SWE-Bench 等评测 harness [OH-6][OH-7][OH-8]；但本次**未查到**「评测通过即自动晋级技能/插件版本」的内建机制。回滚靠 Markdown/Git 与 GitHub ref/tag 固定，未见内建自动回滚。

**LangGraph**：它不提供“harness 自改”产品，只给构件：checkpointer 存线程状态，Store 存跨线程 JSON 记忆，写入由应用决定；官方 memory 指南把“hot path/后台写记忆”“用反馈改写 instructions”列为设计模式，不是内建自改 [LG-2]。验证依赖 LangSmith（独立产品）：dataset + evaluator（人工/规则/LLM judge/对比）+ experiment + trace，支持离线与在线评测 [LG-4]。回滚可用 checkpointer 的 time travel，代码与数据另行版本管理；未见技能市场、hooks 目录或发布门禁 [LG-1]。

**DSH 0.3.0-rc.5（已按 01 对齐）**：指令、技能由人/插件写；模型可见工具由各 session 的 agent preset 挂载（host 根的 `tool-*` 多为 `inactive`，判断可用性看实际 `Tool.listTools`，不能只看 Config/安装目录）[DSH-01]。session log 是会话/模型事实源；按 01 建议，RSI 跨会话工件放 Git、`storageDomain` 只做可重建索引：`sessionQuery` 精确读与 `filterEvents` 可用，但 FTS `searchSessions/searchEvents` 默认关闭（`SESSION_QUERY_SEARCH_DISABLED`），需要自建索引或显式征得用户改配置 [DSH-01]；storage 是带域格式版本声明的 KV，无值迁移执行器 [DSH-STORAGE]；OTel telemetry backend 默认 feedback-only，是出站观测，不是本地评测证据总线 [DSH-01][DSH-TELEMETRY]。**goals 无独立 evaluator**，complete/block 由调用者声明，激活仅在进程内且 resume/fork 后 disarm，只能当同会话续轮容器，成败必须由 dsh-rsi 自己的 eval 记录判定 [DSH-01]。**subagent 权限在启动时固定不可扩权**，审批类操作自动拒绝、不能向人提问，人工批准只能由 lead/parent 发起 [DSH-01]。**安装的 Host 插件在进程内、workspace 沙箱外运行**；rc.5 的 `dsh-tool-cordis` 只注册只读 `cordis_inspect`（不能调用 Service、改配置或动态挂载），不是自修改通道；真正的安装/切换入口是 `plugin_manager`（工具层需 danger-full-access 或审批）；`configEditor`/直接 service 调用是否受同一审批门约束尚未验证，dsh-rsi 必须自设门 [DSH-01][DSH-PM]。无内建「评测→晋级→发布」链路，闭环须由 `dsh-rsi` 自己补齐。

**官方承诺 vs 第三方做法**：以上机制除标明推断外均有官方文档；官方承诺的是机制存在与行为边界，不是「记忆一定被采纳」或「自动变好」。第三方成分包括：社区 marketplace/extension registry 的技能与插件、第三方 memory MCP、社区自写 grader/benchmark、博客里的自改 prompt 经验；本笔记未把二手教程当作官方能力，也没有引用二手博客。

## 对 dsh-rsi 的启示

1. **把技能、指令、评测用例与评分器都当版本化工件**：采纳一项改进 = 候选版本 + 基线 + 测试集版本 + grader 版本 + 变更说明 + 回滚点；召回证据与提案走 Git，可像 DSH 插件索引那样固定精确 semver 或 git commit 并声明 `engines.dsh` [DSH-MARKET]；给模型新增工具须经 agent preset 挂载（skill 能力也依赖 preset 内的 `tool-skill`/`skill-filesystem`），并以实际 `Tool.listTools` 验证 [DSH-01]。不照搬 Claude/OpenHands 的自动写记忆后直接生效；`MEMORY.md`/skill 只作为待评审候选，默认不自动改。
2. **用 DSH 生命周期钩子做「证据采集」，不要用它悄悄改状态**：用只读观察点（`tools/result`、`session/event` post-commit、`turn/end`/`assistant/attempt` 等 durable 事件）记录工具结果、失败与成本，注册随插件卸载或 agent disposal 自动 unwind [DSH-01]；`tools/pre-execute` 只能 allow/deny/cancel/ask、不能改参数，guard 只能再收紧，`ask` 仅 `allowed-once` 放行，不绕过 `ctx.approval`；`agent/turn-stopping` 不是持久化事务边界 [DSH-01]。第三方 hook 的信任设计可借鉴 Codex 的按哈希重审、Claude 的 `allowManagedHooksOnly` 与 HTTP allowlist [CX-3][CC-3]；绝不静默加载第三方 hook。
3. **照 Claude `plugin eval` 的形状做评测门禁**：同一任务集有/无改进两臂、每臂多次重复以抵消非确定性、确定性 grader 与 LLM rubric 分开、隔离会话、报告 Δ、用阈值门禁 CI [CC-7]；参考 Codex 的 JSONL trace 确定性检查与结构化 rubric [CX-7]，证据落 DSH session log。DSH 无内建评测门禁：FTS 全文搜索默认关闭（用精确读/`filterEvents` 自建可重建索引），telemetry 是出站观测而非本地证据总线，goals 无 evaluator、其 complete 不能自证 [DSH-01]。不要让被评对象给自己打分，也不要只凭「模型说成功」。
4. **版本通道与回滚必须显式**：不改已发布版本，每次发布带精确版本、来源、兼容范围与摘要；默认不自动晋升，保留上一稳定版本与回退命令；安装前展示来源与组件清单（DSH 索引允许任意第三方内容，格式检查不等于信任 [DSH-MARKET]）。OpenHands 的 GitHub ref/tag 与 DSH 逐版本索引可作为最小形态 [OH-4][DSH-MARKET]。DSH 的 `updateBundle` 只升不降、无专用回滚 API，HMR 替换失败不恢复旧代码——回滚必须做成独立的 Git 恢复/重装流程并实测 [DSH-01]。
5. **按「插件自身代码 ≠ 模型工具调用」划安全边界**：Claude 明确沙箱/权限规则不覆盖以用户权限运行的插件 hooks/MCP 进程；DSH 也写明安装的 Host 代码在工作区沙箱外的进程内执行 [CC-6][DSH-PM]。rc.5 的 `dsh-tool-cordis` 只注册只读 `cordis_inspect`（不能调用 Service、改配置或动态挂载），不是自修改通道；且 `configEditor`/直接 service 调用未见工具层审批门 [DSH-01]。因此 dsh-rsi 的评测器、审批者、自动提案器要各自固定版本并受审批保护，改动需人工批准；自动提案可以默认开，自动合入/发布默认关。不要照搬：自动记忆无审阅、hooks 静默生效、grader 自改阈值、把 marketplace 名称当可信度。

## 事实核查限制

- **固定访问日期 2026-12-26**；官方文档是滚动 latest，未逐页保存快照或固定文档 commit。部分功能有版本门槛（如 Claude `plugin eval` 要求 v2.1.269+ [CC-7]，Codex CLI 0.176.0 起默认省略技能描述 [CX-2]），结论只对应访问时页面。
- Codex 文档在 `developers.openai.com/codex/...` 已 302 到 `learn.chatgpt.com/docs/...`，本文引后者（官方同源）；hooks 页面中 `prompt`/`agent` 处理器“解析但跳过”等限制按该页原文记录。
- OpenHands 现行文档用 **Skills / Plugins / Persistent Memory** 命名，`.openhands/microagents/` 仅作为兼容路径被提及；`evaluation/README.md` 在仓库 `1.0.1-cli` tag 可读，`main` 路径访问时 404，故 benchmark 清单以其版本为准。
- **未核实**：Claude/Codex/OpenHands 的「插件版本回滚」是否有专门命令；Codex 是否有内建插件评测门禁或 with/without 基线；OpenHands 是否有评测后自动晋级与回滚；LangGraph 是否有独立技能/hooks 市场（已查官方页面未见）；DSH 随安装文档中是否有未发现的内建评测命令（搜过 `evaluate/benchmark` 类字串未见）；DSH 的 `configEditor` 与直接 `pluginManager` 服务调用是否绕过工具层审批尚未实测。这些均不能当作已有能力。
- DSH 列已与同日 `01-dsh-mechanisms.md` 对齐（安装版 0.3.0-rc.5 的文档、包 README/源码、bundle patch 与 `cordis_inspect`；运行时快照 2026-12-26）。01 未做写操作或端到端 PoC，其 §8 待验证项（如 HMR 实际重载路径、`tool/result.meta` 串通）不作为已证事实。没有外部产品实测，也未评估任何第三方插件的实际质量。

## 来源（均于 2026-12-26 访问）

**Claude Code 官方文档**

[CC-1]: https://code.claude.com/docs/en/memory
[CC-2]: https://code.claude.com/docs/en/skills
[CC-3]: https://code.claude.com/docs/en/hooks
[CC-4]: https://code.claude.com/docs/en/sub-agents
[CC-5]: https://code.claude.com/docs/en/plugins/overview
[CC-6]: https://code.claude.com/docs/en/plugins/security
[CC-7]: https://code.claude.com/docs/en/plugin-evals
[CC-8]: https://code.claude.com/docs/en/monitoring-usage

**OpenAI Codex 官方文档与官方博客**

[CX-1]: https://learn.chatgpt.com/docs/agent-configuration/agents-md
[CX-2]: https://learn.chatgpt.com/docs/build-skills
[CX-3]: https://learn.chatgpt.com/docs/hooks
[CX-4]: https://learn.chatgpt.com/docs/customization/memories
[CX-5]: https://learn.chatgpt.com/docs/agent-configuration/subagents
[CX-6]: https://learn.chatgpt.com/docs/plugins
[CX-7]: https://developers.openai.com/blog/eval-skills
[CX-8]: https://learn.chatgpt.com/docs/agent-approvals-security
[CX-9]: https://learn.chatgpt.com/docs/non-interactive-mode

**OpenHands / LangGraph 官方文档与官方仓库**

[OH-1]: https://docs.openhands.dev/sdk/guides/persistent-memory
[OH-2]: https://docs.openhands.dev/overview/skills
[OH-3]: https://docs.openhands.dev/openhands/usage/customization/hooks
[OH-4]: https://docs.openhands.dev/overview/plugins
[OH-5]: https://docs.openhands.dev/sdk/guides/security
[OH-6]: https://docs.openhands.dev/sdk/guides/critic
[OH-7]: https://docs.openhands.dev/overview/skills/monitoring
[OH-8]: https://raw.githubusercontent.com/OpenHands/OpenHands/1.0.1-cli/evaluation/README.md
[OH-9]: https://docs.openhands.dev/sdk/guides/agent-server/docker-sandbox

[LG-1]: https://docs.langchain.com/oss/python/langgraph/persistence
[LG-2]: https://docs.langchain.com/oss/python/concepts/memory
[LG-3]: https://docs.langchain.com/oss/python/langgraph/interrupts
[LG-4]: https://docs.langchain.com/langsmith/evaluation

**DSH 本机安装版 0.3.0-rc.5（`.../app.asar/dsh/node_modules/@deepseek-ai/...`）**

[DSH-ARCH]: dsh/docs/architecture.md（`@deepseek-ai/dsh` 包内）
[DSH-01]: 01-dsh-mechanisms.md（同日已核；DSH 列对齐基准）
[DSH-INSTR]: dsh-agent-instructions/README.md
[DSH-SKILLS]: dsh/docs/subsystems/skills.md
[DSH-APPROVAL]: dsh/docs/subsystems/approval.md
[DSH-TELEMETRY]: dsh/docs/subsystems/session-telemetry.md
[DSH-SUBAGENT]: dsh/docs/subsystems/subagent.md
[DSH-WORKFLOW]: dsh/docs/subsystems/workflow.md
[DSH-MARKET]: dsh/docs/user/guide/plugin-market.md
[DSH-PM]: dsh-plugin-manager/README.md
[DSH-MEM]: dsh/docs/user/guide/mcp-memory.md
[DSH-STORAGE]: dsh/docs/subsystems/storage.md
