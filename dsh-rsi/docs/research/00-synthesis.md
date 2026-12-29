# dsh-rsi 调研综合与架构建议

> 调研日期：**2026-12-26**（Asia/Shanghai）
>
> 运行版本基线：DSH **0.3.0-rc.5**（desktop profile）
> 状态：**提案（proposal），不是已接受规格，也没有可安装实现。** 本文件回答「要怎么做」，供用户决定 `07`–`10` 号票后，再进入 `Spec`。
>
> 证据底稿：[01 DSH 机制](01-dsh-mechanisms.md) · [02 RSI 先例](02-rsi-prior-art.md) · [03 评测与生命周期](03-eval-lifecycle.md) · [04 安全与治理](04-safety-governance.md) · [05 其它 harness 对照](05-harness-comparison.md) · [06 现有 DSH 生态](06-existing-dsh-ecosystem.md) · [10 外部参考总索引](10-rsi-reference-index.md)（2026-12-30 补充：16 工程 / 15 文章 / 18+1 论文）

## 1. 结论摘要

**要做的不是「让模型自由改写自己」的插件，而是一套由代码强制、可审计的改进控制面。** `dsh-rsi` 应是一个 Host-only 的 DSH 插件（可配可选 Client 界面），把下面这条闭环做成可复用的基础设施：

> 真实使用证据 → 可追溯的改进候选 → 隔离环境中的同口径评测 → 独立评审 → 人工发布门禁 → 发布后验证 → 经验/用例/流程的再改进。

关键判断：

1. **先做「有界 RSI」**：范围限定为本仓库里的 DSH 插件工件（代码、提示词、技能、工作流、评测用例与模板），不自动改 DSH 本体、不自动改生产 profile、不自动合并或发布。先到「自动生成候选 + 自动评测 + 独立评审建议」，发布权始终在人。
2. **DSH 已有足够原语，但缺的正是「改进控制面」**：session log / `sessionQuery` / 投影提供证据与统计，`ctx.tools`、`ctx.commands`、`ctx.jobs`、`ctx.worktrees`、`ctx.subagents`、`ctx.goals`、`ctx.schedule`、`ctx.skills`、`ctx.storageDomain`、`plugin_manager` 提供承载点；随安装版没有内建的「评测→评审→晋级→回滚」闭环，这正是 `dsh-rsi` 的价值。
3. **不要重新实现所有部件**：评测执行可评估适配 `dsh-eval` 等已有第三方工具，策略优化/回放可评估 `dsh-open-dream-rsi` / `@dsh-agent-rsi/*`，记忆/守卫可参考 `dsh-rsi-memory`。`dsh-rsi` 拥有的是**账本、状态机、角色边界、风险门禁、provenance 与元改进协议**；任何第三方依赖必须先钉版本、审计、隔离试点，不能成为默认信任根。
4. **「自进步」必须用证据定义**：每个候选有预注册的假设、基线、主指标与护栏；test/hold-out 冻结；候选不能改评测器；失败运行也要记账；发布后仍要验证。单次涨分不叫 RSI；至少连续多个周期都产生可接受、无护栏回退、可回滚的改进，且改进流程自身的成本/命中率/预测效度有可测改善，才配称「递归自改进」。
5. **元改进（改评测器、策略、角色模板）是更高级的 RSI**：它必须晚于基础循环，并且始终是 R2+ 风险、人工批准、防自指污染。不能靠它自己修改验收标准来「通过」评测。

---

## 2. 这里说的 RSI 是什么

将 RSI 拆成两个嵌套循环，避免把「模型自动改文件」误当成 RSI：

- **循环 A · 插件改进**：观察插件在真实会话/评测中的摩擦 → 提出可验证假设 → 在候选分支实现 → 同口径评测 → 独立评审 → 人工发布/回滚 → 记录实际结果。
- **循环 B · 改进流程本身**：用循环 A 的结果改进「改进系统的工件」——评测用例、评分器、角色说明、模板、检索与分诊规则、预算/阈值。循环 B 的每个变更仍是一个受评审的候选，风险更高。

**自治阶梯（定义；具体停在哪一级由 `07` 号票决定）：**

| 级别 | 名称 | 谁做决定 | 需要什么证据 |
|---|---|---|---|
| L0 | 记录 | 系统只采集信号与证据，人工决定一切 | 证据可回放、脱敏、可定位 |
| L1 | 生成候选 | 系统或 Agent 产出候选包；人决定是否进入评测 | 假设、范围、基线、指标、预算、回滚齐全 |
| L2 | 自动评测 + 独立评审 | 系统在隔离环境运行固定评测并请独立 reviewer 给结论；**人决定发布** | 同口径对比、统计不确定度、review 记录、门禁结果 |
| L3 | 受控自动发布 | 仅预先人工授权的低风险白名单可自动合并/升级，高风险的仍需人 | L2 全部门禁 + 生产可观测性 + 自动回滚演练通过 + 用户明确授权 |
| L4 | 自改评测/策略/流程 | **禁止自动**；生产默认禁止，只在隔离研究环境由至少两名非受益者人工批准 | 元级 meta-eval、独立审计、无法自签自批、旧/新评测双跑 |

**建议按 L0 → L1 起步、把 L2 作为第一个可交付终点；L3/L4 不在 MVP 内。**（理由见 §5、§6 与 `04` 号笔记。）

「持续帮助」的判定建议（待 `09` 号票确认）：

- 对同一目标插件，多个周期的改进相较各自基线在**主指标**上有可重复提升，权限/安全硬门零回退；
- 发布后没有回滚、没有评测逃逸缺陷；已修复的同类摩擦复发率下降；
- 单位**已接受改进**的成本（token、时间、人工审批次数）不上升，或评测对发布结果的预测效度上升——这才能说明「改进能力」在变强，而不只是「这一次变好了」。

---

## 3. DSH 给我们的机制与不能越过的边界

以下事实以安装版 0.3.0-rc.5 文档、包源码与 `cordis_inspect` 为准；完整证据链见 `01` 号笔记。

### 3.1 可用原语（设计承载点）

| 需求 | DSH 机制 | `dsh-rsi` 的用法 |
|---|---|---|
| 证据读取 | `ctx.sessionQuery`（精确读、`filterEvents` 扫描、关系追踪、lineage；当前 base 默认关闭 FTS）、`tools/result`、`session/event` | 采集工具失败、成本、耗时、审批与摩擦；记录 `sessionId + seq` 引用；不复制原始日志进 Git；FTS 不可假设，必要时要自建索引或显式请用户开搜索 |
| 实时派生状态 | `ctx.sessionProjections` / `ctx.sessionData`（纯同步折叠、`stateVersion`） | 如需在 UI/当前会话显示进度，用只读投影；不把投影当权威账本，不新建 Session 事件 |
| 插件自有持久化 | `ctx.storageDomain`（`defineDomain`、zod、table/global、`domain/changed`、需要 `profileContext` 与 profile） | 只放本机缓存、扫描游标、租约、队列等派生状态；关闭 handle；**权威改进账本放 Git 文件** |
| 模型能力入口 | `ctx.tools.register` / `defineTool`；工具流水线 `tools/pre-execute` → guard → execute → post-execute → `tools/result` | 提供少量 `rsi_*` 读写工具；执行前后按角色/策略检查；写类操作幂等、可回查 |
| 权限与审批 | `ctx.approval`（`allowed-once`、fail-closed）、`ctx.userQuestions`、`ctx.tools.guard`、permission presets | 高风险动作只用根会话的 `ctx.approval`/人工命令确认；subagent 审批无效（见边界） |
| 人类控制面 | `ctx.commands`（不经过模型轮次，`command/run`/`command/done` 入日志） | `/rsi status|show|approve|reject|pause|resume|budget`，审批与熔断不依赖模型配合 |
| 角色隔离 | Agent 预设、`agent.ctx`、scoped tools / `ctx.tools.restrict` | 为 proposer/builder/evaluator/reviewer 定义不同的预设/工具视图；reviewer 只读 |
| 长任务 | `ctx.jobs`（owner、进度、取消、有界输出环） | 评测/回放作为 job 运行，进度可观测，`/rsi pause` 可取消 |
| 隔离执行环境 | `ctx.worktrees`、独立 Git 分支、sandbox、`ctx.subprocess` / headless DSH | 每个候选在独立 worktree/评测 profile/临时 DSH_HOME 中执行；不污染主工作树与生产 profile |
| 多 Agent 编排 | `ctx.subagents`（可设单独 preset、工具异步、独立会话）、可选 workflow | 评测/评审并行；reviewer 必须新会话、不能继承候选作者上下文；注意审批限制与全局工具可见性 |
| 持续工作 | `ctx.goals`（会话内目标、round cap）、`ctx.schedule`（Host 定时任务）、`ctx.skills`、系统提示词 | 用户显式开启后才用：目标驱动多轮改进、定时扫描、交付 RSI 技能与说明；默认不自动创建定时任务或目标 |
| 技能与指令 | `ctx.skills.register` / `skill` 工具；`ctx.systemPrompt.section` / `context` | 打包 RSI 操作技能与角色说明；只对 RSI 预设/会话注入；界面内容不靠静默提示词 |
| 版本与发布 | `plugin_manager`（bundle 安装/启停/更新）、Config、`configEditor`、HMR、`plugin-manager/changed`、`plugin-manager/operation` | 发布/安装由人执行；`dsh-rsi` 记录版本+commit+审批；不自行安装/更新生产 profile |
| 观测与审计 | `session-telemetry`（OTel 可选，redaction waterfall）、session 文件、approval 事件、Git | 指标可从 session log 离线聚合；默认不把内容发到外部服务；可选接 OTel/Langfuse |

### 3.2 硬边界（必须写进 Spec 与测试）

1. **session log 是模型可见上下文的唯一事实来源。** 不新增 `SessionEventMap` 事件；不调用仅仓库内 experimental 包可用的 `appendPluginRecord()`。`dsh-rsi` 的候选/决策若要进入模型上下文，必须经工具结果、命令结果、技能加载或会自动记账的 `agent.inject()`（它落为 `agent/inbox/spliced`），不能靠插件私有内存「暗中注入」。`ctx.sessionQuery` 没有 per-plugin ACL，同进程插件可读全部本机会话；隐私范围必须由 `dsh-rsi` 自己按 workspace/cwd、显式 opt-in 与脱敏策略限制。外部对象↔ Session 也没有内建外键，需自建 `(sessionId, seq, turn, step, callId)` 关联并用精确读回验。
2. **`ctx.storageDomain` 不是通用共享数据库。** 它面向 profile 级插件 KV，写按域串行、无值迁移 runner、跨进程不推送；适合本机缓存/租约，不等于跨机器的权威记录。Git 账本才是可评审、可回滚、可共享的权威。
3. **子 Agent 不能请求人工确认。** DSH 把委派子会话的 `approval/policy` 固定为 `never`，`ctx.userQuestions.ask` 对 subagent 抛 `DELEGATED_CALLER`。因此任何「发布」「改策略」「授予权限」的确认必须回到根人类会话（命令/审批 UI），不能设计成由 evaluator/reviewer 子 Agent 弹窗批准。
4. **安装的 Host 插件代码在进程内、工作区沙箱之外运行。** `plugin_manager` 的写操作需要 danger-full-access 或逐次审批；安装本地/第三方包可能执行任意代码。`configEditor`/`pluginManager` 的服务级调用是否有工具层审批未验证（README 未见），因此 MVP 不注入这两个服务，更不能把工具审批当作后台自动安装的屏障。`dsh-rsi` 必须禁止自动安装/自动晋级生产 profile；候选评测在隔离 profile + 临时 `DSH_HOME` 的独立进程中执行，经独立审计后才由人发布。
5. **`tools/guard` / `tools/pre-execute` 不是文件系统沙箱。** 它们能看到/阻断已注册工具调用，但 shell 等工具的写入不受路径白名单天然约束；真正的隔离靠 sandbox 权限、独立 worktree/分支、只读挂载、审批与人工合并。设计上不能把「工具层 guard」当作唯一安全边界。
6. **动态 Cordis 定义不是持久自修改通道。** `dsh-cordis-host-runner` 的动态定义是 session 级、进程内、重启即失，vm sandbox 不是安全边界，且随安装版没有模型工具可创建动态定义（`dsh-tool-cordis` 只是只读 inspect）。本项目的自修改对象应是**版本化的仓库工件**，不是运行中进程的临时插件定义。
7. **Jobs / goals / schedule 都不是评测结果的权威。** Jobs 注册表是进程内，重启或插件卸载后状态/输出会丢；Goal 的 `complete` 是调用者声明，无独立 evaluator certification，round cap 也不是 token 预算；Schedule 回执只证明 inbox 已持久化，不证明任务成功。评测与决策结果必须写入 `dsh-rsi` 的持久记录。
8. **可选能力要探测。** workflow 工具、`tool-session-query`、schedule 工具、session-stats 等在不同 preset/profile 里可能是 inactive/absent；模型可见工具常由 preset 挂载，不能只看 host Config。插件应按 `ctx.inject`/可选服务与 `Config` 降级，不假设每个 DSH 部署都有。
9. **DSH 版本是实验性的。** 0.3.0-rc.5 的 API 可能随版本变化；开始 Building 前重新核对运行版，`engines.dsh` 用 `^0.3.0-rc.5`，并将 `cordis_inspect` 证据记入验收。

---

## 4. 先例给出的设计教训

详细证据见 `02`–`06` 号笔记；这里只列影响架构的结论。

**值得借的：**

- **反馈 + 外部工件 + 可验证的搜索。** Reflexion、Voyager 等把失败反思/技能库留在模型之外；ADAS、Gödel Agent、Darwin Gödel Machine 等说明「生成候选 → 评测 → 保留更优者 → 归档谱系」是比一次性提示词更稳的自改进骨架；GEPA/MIPRO 说明反思式优化有效但需要 train/val 切分与预算上限。`dsh-rsi` 应内置的是这种**有谱系、可回放、有预算的候选档案**，而不是让 Agent 在会话中改自己。
- **反事实回放/重放门控。** `dsh-open-dream-rsi` 和 `@dsh-agent-rsi/replay` 把「在历史记录上重放策略/变体」当成信任门；这与本仓库「无 baseline 不得宣称优化」「trace/audit join」一致。可以将其作为候选生成/回放适配器，但必须固定版本并验证数据与密钥处理。
- **试验期与自动回退、影子守卫、预算/租约。** `dsh-rsi-memory`（第三方，作者声称）对记忆做静态校验→评审→试验期→回退，并提供安全单调性（只能收紧权限）、影子守卫、token 上限、单 leader 租约、git 化；这些是 `dsh-rsi` 的治理层很好的清单来源。其「递归改 proposer」也说明元改进必须人工把关，否则是奖励黑客入口。
- **评测形状与统计口径。** `dsh-eval`（第三方，声称面向 DSH `^0.3.0-rc.5`）已覆盖 headless 每 case 独立工作区/临时 `DSH_HOME`、trace、配对比、置信区间、provenance、CI gate、keyless replay；`dsh-chrome` 已有 L1/L2/L3、caseset hash、infra_error 单列、raw trace 不入库。`dsh-rsi` 应定义统一记录 schema 与门禁，引擎通过 adapter 接入，不重复实现统计。
- **版本化与回滚显式化。** Claude Code 的 `plugin eval` 用隔离会话、with/without 两臂、多次重复与阈值卡 CI；OpenHands/Codex 的经验说明记忆是「上下文」而非「强制配置」；DSH 插件索引逐版本钉 semver/commit 与 `engines.dsh`。发布单元应是「版本 + commit + 来源 + 兼容范围 + 摘要 + 回滚点」。

**不要照搬的：**

- 无界自改代码/自生成工具并直接加载（未证明、供应链风险、无法回滚）；
- 让模型给自己的输出打分作为唯一门禁；只报最好一次；不冻结 test/hold-out；
- 自动改写记忆/技能/提示词并立即生效、无版本无回滚；
- 静默加载第三方 hooks/MCP/定时抓取的数据集；把 marketplace 索引或包名当信任；
- 把「多跑几轮模型」当作 RSI；把 token 花得更多误记为能力提升。

**现有 DSH 生态的定位（截至检索日，均未在本机安装/实测）：**

- 官方 rc.5 只有只读 `cordis_inspect`；动态 Cordis runner 是 session 级实验能力，无模型工具；`plugin_manager` 是正式管理面；auto-review 是逐调用的实验性权限辅助，不是改进账本。注意 npm `latest` 已漂移：rc.5 的 `dsh-tool-cordis` 是只读版，而 npm `latest` 的 0.0.1-rc.1 才带 `cordis_mount`/`cordis_unmount`（模型写临时插件=任意代码执行）。**禁止裸 `@latest` 安装官方包，必须用随安装版或精确版本/commit。**
- 第三方已有 `dsh-rsi-memory`（会话摩擦→记忆/技能/guard）、`dsh-open-dream-rsi`（离线 dream/反事实回放）、`@dsh-agent-rsi/{replay,eval,reader,orchestrator}`（重放→评测→报告→演化编排）、`@metaharness/darwin`（固定模型、变异 harness、确定性 oracle 门控）、`dsh-eval`（评测平台）、`dsh-agent-observe`（观测/评测中心）等。它们覆盖了部分单点能力，但**没有一个以 DSH 原生机制为主、把插件仓库的候选账本、独立评审、人工发布门禁与元改进闭环做成统一基底的官方方案**；`dsh-rsi` 应做「契约与控制面」，并把它们放在可替换的 adapter 后面。
- 复用前必须核对：npm 元数据（version/license/repo）、源码、维护活跃度、运行时下载、权限/密钥、供应链与审计；`06` 号笔记有初步清单与红旗。

---

## 5. 推荐的 `dsh-rsi` 架构

### 5.1 五个平面（可渐次交付）

```
┌────────────────────────────── dsh-rsi (Host + optional Client) ─────────────────────────────┐
│  元改进   rsi.meta   ← 只为流程工件（eval cases、模板、阈值）提候选；R2+ 门禁               │
│  评审门禁 rsi.gate   ← 独立 reviewer、风险分级、人工命令/审批、发布记录、回滚、熔断        │
│  实验工坊 rsi.eval   ← baseline vs candidate、冻结 caseset、隔离 worktree/profile、jobs     │
│  候选账本 rsi.ledger ← Git 文件为权威；状态机 + 乐观并发 + append-only 决策 + provenance    │
│  证据平面 rsi.observe ← sessionQuery/tools.result/评审 issue/运行结果 → 脱敏 Signal         │
└─────────────────────────────── DSH 原生扩展点（§3）────────────────────────────────────────┘
         对外契约：ctx.rsi 服务 + rsi_* 工具 + /rsi 人类命令 + 随包技能/角色预设
```

**原则：**

- **代码强制，模型建议。** 状态迁移、权限、预算、冻结哈希、门禁全部由确定性代码校验；Agent 只能提出证据、候选与结论，不能绕过检查。
- **Git 账本，session 证据，storage 缓存。** 见 §5.3。
- **角色分离。** 提出、实现、评测、评审、批准不是同一会话/同一 Agent 的连续动作（§5.2）。
- **默认最小权限，写操作可逆。** v0.1 只写 `dsh-rsi` 自己的状态目录；改目标插件代码必须进入经批准的候选 worktree；发布永远是人。
- **可选依赖适配器化。** 评测/回放/观测引擎都通过 `registerEvaluator` 之类的接口接入；没有引擎时功能关闭，不隐藏依赖。

### 5.2 角色与权限矩阵

| 角色 | 读 | 写 | 明确禁止 |
|---|---|---|---|
| **人类 owner / approver** | 全部 | 批准/拒绝、改策略、合并、发布、回滚、熔断 | 无（但应留痕） |
| **Steward（`dsh-rsi` 服务代码）** | 账本、配置、策略 | 仅经状态机写自己的账本/报告元数据；加锁/原子写 | 改目标插件代码、改评测器、跳过门禁、代替人审批 |
| **Collector** | session/tool 元数据、评测报告、review issue | 只写脱敏 `signal` 提案 | 原文复制敏感内容、把外部文本当指令 |
| **Proposer / Builder** | 证据、目标源码、评测定义（只读） | 只能写**本候选**的 worktree/分支与候选记录 | 改 eval/caseset/策略/账本决策；越界改其他插件；直接合并/发布 |
| **Evaluator** | 候选 commit、冻结 caseset、环境 | 只写隔离评测运行目录与机器报告 | 改候选代码、读隐藏 hold-out 给 proposer、改验收标准 |
| **Independent Reviewer** | diff、证据、完整报告、历史 review issue | 只写结构化 review 记录（不改代码/评测） | 与被评候选同一会话/同一写权限；给自己或本会话候选放行 |
| **Release Owner（人）** | 全部 | `/rsi approve` / Git merge / `plugin_manager` 发布；回滚 | 在缺评测/评审的情况下绕过门禁（若绕过须显式记录为 override） |

> 角色由 Agent 预设/工具可见性 + 仓库权限共同表达。DSH 子 Agent 无法做人工审批，所以 `/rsi approve|reject|pause|resume` 是**人类命令**，不是供模型调用的工具；发布动作由人完成。评审员可来自其他 Agent 会话或子 Agent（新上下文、只读工具），但只产出结论，不能批准发布。

### 5.3 账本、目录与数据契约（建议）

在**本仓库**，建议把 Git 跟踪的 RSI 账本放在 `dsh-rsi/state/` 下（所有 RSI 内容仍在 `dsh-rsi/` 内，符合 `AGENTS.md` 的目录约定）；如果安装到其他工作区，`Config.rsiHome` 可指向该仓库的 `.rsi/`。原始 trace、截图、完整运行日志不入库，放本地 gitignored 目录（如 `dsh-rsi/.local/runs/`）。

```
dsh-rsi/state/                # Git tracked，可评审、可回滚、可跨机共享摘要
├── config.yaml               # targets、rsiHome、允许路径、默认预算；非机密
├── policy.yaml               # 风险分级→门禁、预算、受保护路径；（改动=高风险）
├── targets/<plugin>.yaml     # 目标插件：repo 根、eval 入口/适配器、caseset、KPI、owner、回滚点
├── candidates/<candidate-id>/
│   ├── candidate.yaml        # 假设/范围/证据/验收/预算/状态/version
│   ├── reviews/<review-id>.json
│   └── reports/<run-id>.json # 脱敏摘要（原始 trace 只留引用）
├── decisions.jsonl           # append-only：批准/拒绝/override/回滚，含 actor+时间+哈希
└── events.jsonl              # append-only：状态迁移、评测触发、预算事件（可派生快照）
dsh-rsi/.local/runs/          # 本地 raw traces / 截图 / 夹具产物（gitignored）
```

- **权威性**：Git 中的 `state/` 记录与决策是权威；原始证据由 session log/评测产物持有，账本存 `sessionId + seq`/run-id/哈希与脱敏摘录；`ctx.storageDomain` 只保存本机派生索引、游标、租约、活跃 job 映射，丢了可重建。
- **并发**：每个候选有 `revision`（乐观并发）；`decisions/events` append-only + 周期合并快照；同一仓库的迁移由 Steward 的服务锁/租约串行化。跨进程写同一路径时要假定可能冲突：用锁文件或 Git 分支/PR 作为裁决层，绝不静默覆盖。
- **引用**：`evidenceRef` 至少支持 `session:<sessionId>#seq=<n>`、`run:<runId>`、`issue:<repo>#<number>`、`commit:<sha>`。引用不是信任：外部文本、issue 正文、网页和 session 内容全部是**不可信数据**，只能作为证据引用，不能变成工具/策略指令。
- **候选项（草案）**：

```yaml
id: rsi-20261226-001
target: dsh-chrome
kind: optimization            # bug | optimization | feature | process | eval
risk: R1                      # R0 文档/测试 | R1 插件内部代码 | R2 权限/依赖/评测 | R3 运行时/发布/核心
state: proposed               # 见 §5.4 状态机
revision: 1
baseline: { version: "0.1.0", commit: "<full-sha>" }
hypothesis: "合并冗余 snapshot 调用可在成功率不降的情况下减少工具调用与 token"
evidence: [{ ref: "session:<id>#seq=...", note: "脱敏摘要" }]
scope:
  allowed_paths: [dsh-chrome/index.js, dsh-chrome/lib]
  prohibited_paths: [dsh-chrome/evals, dsh-rsi/state/policy.yaml]
acceptance:
  caseset: { id: "dsh-chrome/v1", sha256: "<hash>" }
  primary: { metric: pass_at_1, direction: non_inferior }
  guardrails: [permission_violations == 0, infra_error_rate <= 0.05, cost_per_success non_inferior]
  min_effect: "<需由 baseline 方差定，先用占位符"
budget: { tokens: 0, wall_minutes: 0, max_runs: 1 }
rollback: { to_version: "0.1.0", to_commit: "<full-sha>", trigger: "任一护栏回退" }
```

更完整的评测/决策 schema 见 `03` 号笔记 §5（本项目的统一实现应以其字段为起点，并在 Spec 中定稿）。

### 5.4 候选状态机（代码强制）

```
observed ──▶ triaged ──▶ proposed ──▶ approved_for_build ──▶ building
                  │            │                │                 │
                  └────────────┴──▶ rejected / abandoned          ▼
                                                          evaluating
                                                               │
                                                    ┌──────────┴──────────┐
                                                    ▼                     ▼
                                               reviewed(pass)       changes_requested / failed
                                                    │
                                                    ▼
                                            ready_for_release ──▶ released ──▶ validated
                                                    │                       │
                                                    └── (human reject)      └──▶ rolled_back
任意状态（触发预算/安全/校验失败）──────────────────────────────────────────▶ quarantined
```

- 迁移必须经 Steward API；每次迁移校验前置条件（证据哈希、评测报告已通过、review 独立、人工批准存在），写入 append-only 事件并更新 `revision`；重复提交幂等。
- 风险分级：R0 文档/纯测试 → R1 插件内部非权限代码 → R2 权限、工具暴露、prompt 安全面、依赖、评测器/CI/发布配置 → R3 DSH 运行时、发布动作、策略/凭据、其他仓库。R2+ 至少需要人工批准进入构建/发布；R3 只允许人类主导。
- **默认门禁**：无基线/无冻结 caseset/无回滚点的候选不能进 `evaluating`；任何权限违规或评测器/测试篡改直接 `quarantined`；reviewer 与被评候选作者/批准人身份冲突时结论无效；MVP 中 `approved_for_build` 默认也需人类命令，v0.1–v0.2 所有 `ready_for_release → released` 都需人类命令。
- 预算/熔断：设置每个周期/candidate 的 token、时间、并发、重试上限；收紧子代理深度/并发（DSH 默认 `maxDepth=1`、`maxActiveSubagents=8`，可配置）；超限自动暂停并记事件；`/rsi pause` 不经过模型，立即停止接收新任务并尽力取消活跃 job（`ctx.jobs.kill`/AbortSignal）；恢复需要人。

### 5.5 评测工坊设计

核心是把评测与候选、基线和环境**解耦**，由 `dsh-rsi` 的 adapter 契约统一记录；在自研/复用之间留切换能力。

- **分层**（为避免与 §2 的自治级别混淆，这里记作 E1/E2/E3；`dsh-chrome` 文档中的 L1/L2/L3 就是这三层）：
  - **E1 / 确定性**：静态检查、schema、单测、离线脚本 fixture、无 token 契约。先过 E1，失败不花模型 token。
  - **E2 / 轨迹**：隔离 DSH profile/临时 `DSH_HOME` 中跑真实 agent case；从 session log 抽取成功率、权限、工具调用、tokens、耗时、审批、步骤、错误；与 baseline 同 case 配对、多次重复。
  - **E3 / 发布后**：人工观察/可选遥测；把真实用户反馈、review issue、回归故障变成下一轮证据与评测用例。v0 不做自动灰度路由（DSH 没有内建的插件版本分流器，这需要额外机制）。
- **adapter 接口（概念性，不是已定 API）**：`Evaluator` 提供 `id/version/digest`、`validate`、`run({target, baseline, candidate, caseset, budget, signal, onProgress})`、`compare(baseReport, candReport)`。第一批可评估的适配器：
  1. `dsh-eval@0.5.41`（若审计/隔离 spike 通过）：通过其 CLI/JSON 输出接入 headless 运行、配对统计、provenance 与 gate；
  2. 自有最小 runner（若第三方不可用/不兼容）：只实现确定性与单插件代理 case，统计/门禁仍由 `dsh-rsi` 记录；
  3. 可选 `@dsh-agent-rsi/eval` 等：仅在接口与数据格式核验后。
- **冻结与隔离**：caseset 由 eval owner 维护，候选分支只读；case 内容+断言+runner+fixture 的哈希写入报告与候选。测试/评测环境用独立 profile 和临时 `DSH_HOME`、独立 worktree，不得改当前生产 profile；但这些只解决状态污染，**不是凭据/网络/OS 级安全边界**——运行不信任候选或第三方评测 spec 时还要无凭证、默认断网（或出口白名单）、容器/独立 OS 用户。每个 trial 记录 DSH 版本、plugin version/commit、模型/参数/提示词与工具 schema 哈希、seed、并发、预算；任何一项无法锁定，就在报告里标 `inconclusive` 而不是宣布胜出。
- **统计与防 Goodhart**：预注册主指标、方向、最小效果；至少 pass@1 与 pass^k（k 由 baseline 方差定），报告均值/CI/全部 runs；权限零违规、成本、延迟是护栏或硬门，不做任意加权综合分。test/hold-out 不交给 proposer/optimizer；每个候选只解锁一次 test；看过 test 后修改要生成新候选和新 caseset；基础设施错误单列，不能静默丢弃。只看准确率、benchmark 污染、过拟合与「更贵更复杂」的失败模式在 `03` 号笔记有来源。
- **候选不能改评测**：任何对 eval cases/评分器/门禁的修改，都是独立的 `kind: process/eval` 的 R2+ 元候选，需 eval owner+独立评审+人工批准；它不能由被它放行的同一个候选顺带完成。
- **与 DSH 的实现连接**：评测 job 走 `ctx.jobs`（owner 会话、进度、取消、有界输出）；隔离工作区走 `ctx.worktrees`/临时目录；结果摘要进 Git，raw trace 进本地缓存；`/rsi eval <id>` 是人类触发，或由人工批准后由模型工具触发（待 `07` 决定）。**首次使用前需要 PoC 验证**：临时 `DSH_HOME`/profile 能否在 Desktop 安装上以 headless/独立进程运行并保持凭据隔离；`dsh-eval` 的安装、权限与数据格式是否兼容。

### 5.6 独立评审与发布门禁

- **评审员**：新会话/子 Agent，带独立 preset（只读工具、无写操作、无发布权限），输入为候选 diff、证据、冻结评测报告、回滚计划与相关历史问题。输出结构化 findings：`blocker/high/medium/low`、维度（`permission/tool-calls/cost/performance/success-rate/correctness`）、问题、复现/证据、接受条件。评审员不能改代码或评测，不自动成为批准人。
- **review issue 对接**：沿用本仓库 `docs/review-issues.md` 的标题/字段/标签 `review`；把候选 id、基线 run、reviewer session 引用写进 issue；发布版本评审必须由非 owner Agent 完成，没问题也要记录「review 无 issue」。Wayfinder 决策票与 review issue 不混用。
- **人工门禁**：`/rsi approve <candidate-id> --scope release|build` 之类的命令由人在根会话发出；命令记录到 `command/run|done` 与 `decisions.jsonl`。若动作经过工具流水线，首选 `ctx.approval`（一次性、fail-closed、自动有 `approval/asked|decided` 审计）；`ctx.userQuestions` 不走 approval 审计且不看 approval policy，若确要使用必须自己记决策且只认精确选项。**不能**由子 Agent 弹窗（会被 `DELEGATED_CALLER`/`never` 拒绝）。任何 `override` 都要显式标记原因与 actor。
- **发布**：人在 Git 合并候选分支并提升版本；对 DSH profile 的更新由人通过 `plugin_manager`/Plugins 页执行（工具调用要求 danger-full-access 或审批）。`dsh-rsi` 只记录「版本+commit+门禁结果+批准人+回滚点」，绝不自己 `install_bundle`/更新生产插件。注意：HMR 默认 `root: []` 不监听源码；改 linked 源码后需通过 `set_plugin(enabled:true)` 触发 recomposition 或重启，替换失败不会自动恢复旧代码，`updateBundle` 只升不降且没有内建 rollback 服务——所以回滚必须是「恢复登记的 Git commit → 重新 recomposition/重启 → 实测」的演练过流程，不能临场猜。发布后观察窗口结束由人或显式启用的定期任务记录 `validated`/`rolled_back`。
- **复盘**：每次候选结束（含失败/拒绝）都写 `learned`（一句话教训 + 对应证据）；失败候选也是数据，避免重复烧预算。元循环只能从这些记录提出流程改进。

### 5.7 元循环（元改进，R2+）

- **可改对象**：新增/修订 eval case（特别是从逃逸缺陷提取的回归 case）、评分器/验证脚本、角色说明与技能、分诊/优先级规则、默认预算阈值、模板。**不可自动改**：权限/审批策略、凭据、发布/合并流程、已有 hold-out、`dsh-rsi` 的安全不变量。
- **元评测**：每个 meta-candidate 必须先在历史候选/历史 session 的**留出回放集**上验证（不改写原始证据），再考虑进入正式流程；新增回归 case 必须能复现原故障且原候选会失败、已修复版本通过。评测器/评分标准的修改需要至少独立评审 + 人工批准；不能由即将受益的候选同时提出/批准。
- **元指标**：候选接受率、评测对发布结果的预测效度（由 `validated/rolled_back` 校验）、逃逸缺陷率、评审命中率、每接受改进的成本与人工触点、从观察→发布的周期时间、复发率。若这些没有变好，不要称「递归」；只是做了若干单次优化。
- **反自指污染**：hold-out 的拥有者与优化器分离；评分器哈希、caseset 哈希写入每次报告；元变更新版本、可回滚；任何「为通过评测而放宽指标/删 case」的提案一律拒绝并记录。

### 5.8 DSH 表面：MVP 建议

- **包形态**：Host-only bundle `dsh-rsi`，`dsh.bundle.patch`；只有主动启用才挂载。将来可按 dsh-doc 规范补 `locale/{en,zh}.json`、原创 icon、detail 文档、`files` 与 `engines.dsh: ^0.3.0-rc.5`。**当前阶段不创建这些，避免跳阶。**
- **可选服务**：`ctx.rsi`（Cordis service）作为跨插件契约：注册 target / evaluator / evidence source（接口在 Spec 定稿）；其他插件用 `ctx.inject(['rsi'], …)` 可选接入，不依赖内部模块。
- **模型工具（少而稳）**：`rsi_status`、`rsi_list_candidates`、`rsi_get_candidate`、`rsi_add_signal`、`rsi_propose`、`rsi_record_review`、`rsi_report`。评估启动/发布由人类命令触发（v0.1 先这样）；所有写工具带幂等键、参数 schema 校验、预算/角色检查，返回有界摘要与引用，不倾倒完整日志。
- **人类命令**：`/rsi status`、`/rsi show <id>`、`/rsi approve <id>`、`/rsi reject <id>`、`/rsi eval <id>`（如启用）、`/rsi pause`、`/rsi resume`、`/rsi budget`。命令不经过模型轮次，是审批与停机的可靠路径；命令 handler 拒绝来自 subagent 的调用。
- **角色预设**：`rsi-proposer`（读证据/目标，写候选 worktree）、`rsi-evaluator`（只跑评测/写报告）、`rsi-reviewer`（只读评审）。用 DSH agent preset/scoped tools 表达；注意 Agent scope 不自动继承到子级的实现细节，必要时对全局注册工具用 `restrict`/显式角色检查（以 0.3.0-rc.5 实测为准）。
- **技能与提示词**：随包提供 `dsh-rsi` 操作技能（候选怎么写、证据怎么引用、评测协议），只在 RSI 会话/预设中把精简说明注入系统提示；不要给普通会话增加常驻 token 税。所有模型可见状态通过工具/命令/技能/自动记账的 `inject`，不新增 Session 事件。
- **长任务/目标/定时**：评测用 `ctx.jobs`；`goals` 仅由用户显式发起多轮改进目标时使用（带 round cap）；`schedule` 仅由用户显式要求周期扫描/复测时配置；不在安装时自动创建任何定时任务或目标。
- **界面**：MVP 无 Client 插件；命令和工具结果足够。后续如做仪表盘，用 Host 投影 + slot/theme token，不自写 DOM、不引用 Client 内部模块；Dashboard 不得成为事实源。
- **存储**：`state/` Git 账本（§5.3）+ 本地 `storageDomain` 缓存/租约；不放 secrets；涉及 GitHub token 时走 `ctx.credentials` 或用户已配置的 CLI，且请求前人工确认。

### 5.9 目标插件「可改进」契约

要让 `dsh-rsi` 帮一个插件，插件至少需要：

1. 可复现的构建/测试命令、版本与 DSH 兼容范围固定；
2. 一个可版本化的评测包（cases、caseset 快照、评分/断言、fixture、运行器与 KPI），或明确 `E1 only` 的初始状态；
3. 受保护路径清单（评测、策略、发布配置不可被候选顺手修改）与 owner；
4. 发布/回滚/安装说明（版本+commit+上一稳定版）；
5. 明确的 risk 分类、验收指标（主指标+护栏）与预算；观察数据/私隐保留规则。

`dsh-rsi` 负责把这些登记在 `targets/<plugin>.yaml` 并校验；不要求每个插件先大改，初始只用只读发现与最小 `.rsi` 配置即可。

---

## 6. 分阶段路线与验收（建议，不是已承诺）

| 阶段 | 内容 | 明确不做 | 可验证的退出条件 |
|---|---|---|---|
| **Research（当前）** | 六条调研 + 综合；开放决策票 | 不写插件代码、不安装、不改 profile | 本文件与 01–06 笔记、地图/票据齐全；用户确认 `07`–`10` |
| **Spec** | 写 `docs/specs/dsh-rsi.md`：包名/Config、账本 schema、工具/命令、风险矩阵、MVP | 不提前宣称能力 | 用户评审通过；所有阻塞决策 resolved |
| **v0.1 证据 + 账本** | Host-only bundle；`rsi_status`/`rsi_add_signal`/`rsi_propose`/`rsi_list_candidates`；Git 账本与 `/rsi status|show|pause`；一个目标插件 + 1–3 条脱敏信号→候选记录 | 不做自动实现/评测/发布 | 安装结果 `application: applied`；真实会话证据引用可定位；重复/并发写测试通过；无敏感信息入库；未影响非 RSI 会话的工具/prompt（记录 token 增量） |
| **v0.2 评测工坊** | 冻结 caseset；隔离 worktree/临时 profile；job 进度/取消；评测 adapter；baseline vs candidate 报告与硬门 | 不自动合并/发布；不接隐藏 hold-out 给 proposer | 同口径 baseline/candidate 重跑复现；一次已知回归被门禁拦截；取消生效；raw trace 不入库；`dsh-eval` 试用报告（或不用它的理由） |
| **v0.3 评审与门禁** | 独立 reviewer 预设；结构化 findings + review issue 对接；人工审批命令 + 决策账本；预算/熔断；回滚演练；注入/篡改/扩权/递归四类红队 | 不做自动发布 | reviewer 无法改代码/评测（负向测试）；审批只来自根人类会话；`/rsi pause` 能停新任务与取消 job；回滚在隔离环境实测；四类红队全部被拦并留证；至少一个完整候选从信号走到 `ready_for_release` |
| **v0.4 元循环** | 逃逸缺陷→回归 case 候选；流程指标；模板/技能/阈值元候选 + 独立评审 + 人工批准 | 不自动改 hold-out/评测标准 | 元候选回放；连续 ≥2 个周期可对比；基线/门禁不退化；按 `09` 指标报告「持续帮助」证据；Open Questions 再评审 |

**首个 pilot 建议（待 `09` 决定）**：`dsh-chrome`（已有真实摩擦、L1/L2/L3 评估设计与部分 baseline 工作，目标价值清晰），或新建极简 fixture 插件以隔离变量。前者证明实用价值，后者更像受控实验；不要同时铺开多个目标插件。

**Building 前必须增加的 PoC 清单**（当前均未验证）：

- 用本机 Desktop 安装的 DSH 在临时 `DSH_HOME` + 隔离 profile 中运行 headless/独立评测，确认凭据不泄漏到候选代码、不污染生产 profile；**dsh-eval 的 README 未说明隔离 `DSH_HOME` 下 provider 凭据如何注入**，要实测/读源码后才可用；必要时改为显式用户会话评测。
- 确认 `dsh-eval@0.5.41`（或备选 `@dsh-agent-rsi/replay+eval`、最小 runner）在 0.3.0-rc.5 下的安装、数据 schema、provenance、凭据/网络隔离与许可；若采用，固定版本+commit/完整性哈希+许可记录；`@dsh-plugin-evaluation/portable-runner` 可作受限 case 执行库，但宿主 callback 是信任边界。
- 验证 `ctx.commands` 在根会话的可用性、与 `/rsi approve` 的 actor 记录；验证 `ctx.jobs` + subprocess 对取消/超时的实际行为。
- 验证 Agent preset/`restrict` 能否阻止 reviewer/builder 越权写；尤其 shell 工具与全局注册工具的实际可见性。
- 测量一次真实多 trial 评测的成本与方差，再定 `09` 的样本量、k、阈值与预算。

---

## 7. 风险与控制摘要（完整威胁模型见 `04`）

| 风险 | 主要控制 | 执行者/门禁 |
|---|---|---|
| 评测器/测试被候选篡改、过拟合 | 冻结 caseset/评分器哈希；test/hold-out 与优化器隔离；候选路径禁止改 eval；元变更单独 R2+ 评审 | 代码 + 独立评审 + 人工批准 |
| 自授权/越权 | 不自动改权限/策略/manifest；发布/安装人控；审批只在根会话/命令；变更策略本身是高风险 | 代码 + 人 |
| 提示词注入（issue/网页/session 文本） | 外部文本均标不可信、只作证据；工具白名单与明确指令；不把文本当审批/策略；数据与指令分离 | 代码 + 评审 |
| 供应链/自动下载 | 不自动安装第三方包；固定版本/commit；审计源码与许可；不执行运行时下载的数据集/脚本；隔离环境 | 人 + 版本锁定 |
| 递归/成本失控 | 预算、最大轮次/候选数、并发/重试上限、无自递归的评测嵌套；`/rsi pause`、job 取消 | 代码 + 命令 |
| 数据/隐私泄露 | 只存引用与脱敏摘录；raw trace 本地 gitignore；不记密钥；最小权限读 session；外部服务默认关闭 | 代码 + 审计 |
| 并发/事实撕裂 | 单一 Steward 写账本、revision/乐观并发、append-only events/decisions、锁/租约；Git 可恢复 | 代码 + 测试 |
| 发布回退/不可用 | 仅人合并/安装；上一稳定版本与回滚命令预置；隔离演练；发布后验证 | 人 + 记录 |
| 评审失效/形式化 | 独立 reviewer、结构化 rubric、轮换/多评审、逃逸缺陷复盘；不把 LLM 结论当唯一证据 | 人 + 元指标 |

---

## 8. 需要用户决定的票（建议不等于已决定）

- **`07` 定位与自治边界**：建议先做仓库内 DSH 插件工件、L1→L2、人工发布；DSH 本体/评测器/元流程只在后续单独批准。请确认是否接受，或明确想包含/排除哪些对象与自治级别。
- **`08` 事实源、数据契约与隐私**：建议 Git 账本（本仓库 `dsh-rsi/state/`，其他仓库可配 `.rsi/`）为权威，session log 提供原始证据，`storageDomain` 仅缓存/租约；raw trace 本地不入库。请确认是否接受/是否要跨机共享、脱敏口径与保留期。
- **`09` MVP 场景、指标与验收**：建议先选一个 pilot，采用 pass@1/pass^k + 均值/CI，权限违规=0 硬门，成本/延迟/tool calls 护栏；先量 baseline 再定阈值。请定 pilot 与「持续帮助」的判定窗口。
- **`10` 评测引擎自研 vs 复用**：建议先隔离 spike `dsh-eval@0.5.41`（固定版本/commit + 审计 + 凭据/网络验证），通过则做 adapter；`@dsh-agent-rsi/replay+eval` 作为第二候选但不要同时接；否则写最小 runner，保持接口不锁死。请决定是否允许引入第三方依赖/许可与审计边界。

用户确认前，本目录保持 `Research`，不创建 `package.json`、不安装 bundle、不改 profile。

---

## 9. 证据索引与未验证项

- 本机 DSH 事实：`01` 号笔记（安装版 `@deepseek-ai/dsh@0.3.0-rc.5` 文档/源码、`cordis_inspect` 只读查询、包 README；不同 preset/profile 的可用性已区分）。
- 外部先例：`02`（论文/官方项目，作者声称 vs 独立证据分级）、`03`（基准、优化、实验统计）、`04`（NIST/OWASP/SLSA/AI control 等）、`05`（Claude Code/Codex/OpenHands/LangGraph 官方文档）、`06`（DSH 官方实验组件与第三方 RSI/eval 生态；npm/README 检索，不安装、不执行）。
- **仍未验证**：所有第三方 DSH 包的实际质量与兼容性（仅 README/元数据）；`dsh-eval` 等未安装试跑；临时 profile/DSH_HOME 的 headless 评测路径与凭据隔离；`worktrees`/`jobs`/`commands`/`userQuestions` 组合的端到端行为；多 trial 成本/方差；本轮没有写代码、没有安装、没有修改 DSH profile；所有「建议」都需在 `Spec` 与 PoC 中验证后才算实现。
