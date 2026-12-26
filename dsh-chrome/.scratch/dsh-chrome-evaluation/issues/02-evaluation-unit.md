# 评估对象与运行单元

Type: grilling
Status: resolved
Blocked by: —

## Question

先确定评什么，以及“一次评估运行”是什么：

- 评哪一层：A）确定性 bridge 层——脚本直接调用 `chrome_*` / fixture，验证正确性、ref、权限门禁；B）真实 DSH Agent 层——给自然语言任务，让 agent 自主用工具，统计成功率、成本、性能；C）双层（初步建议）。若是双层，哪一层作为优化主指标来源？
- run 的边界：从一条 user prompt 开始到 `turn/end`？是否允许多轮？是否由 harness 预置 grant / capability，还是也走真实 userQuestions / ctx.approval 流程？自动审批时答案如何记录？
- 环境：同一 Chrome profile（登录态）还是隔离 profile；每个 case 前后如何复位 grants / capabilities / tabs / blocklist；fixture server 与固定端口；是否允许并行跑多个 case。
- 随机性：L2 每个 case 跑几次；模型/模式是否固定（标准模式 / PTC）；一次 run 是否限制轮数或预算。
- 初步倾向：L1 做可重复回归；L2 做端到端基线与优化主指标（使用真实 session trace）；run = 单 Session 单任务；环境固定当前 Chrome profile，每次前显式复位 state。请确认或改写。

## Round 1（2026-12-26）

- **评估分层**：用户提供 Gemini 的评估概述后，按下面 Answer 采用三层。
- **run 边界**：已确认——一次 run = 新建/重置到干净的 DSH Session → case 前置（tab、grant、capability、fixture）→ 单条 user prompt → agent 自主跑到完成/失败 → `turn/end`；中途不追问，超时算失败，重试算新 run。超时/预算数字待 baseline 票。
- **环境**：已确认——当前已登录的日常 Chrome profile，每个 run 前按 case 显式复位 dsh-chrome state（grants / capabilities / blocklist / tabs），只关闭本 run 自建的 tab，fixture server 固定本地端口。
- **授权/审批**：已确认——普通 L2 case 的 site grant / capability 当 case 前置由 harness 预置；授权/拒绝/审批卡流程单列专门 case 由用户手动回答，不用 UI 子 Agent，也不用 CUA 自动点。
- 每 case 重复次数、模型/模式固定等仍待 baseline 票（05）。

## Answer

采纳 Gemini 概述的「三层评测」结构，并把先前问题里的 A/B 选项映射进去：

- **L1 契约与回放（零 token，每次变更必跑）**：现有无 DSH 依赖单测 + 真实 fixture 上脚本驱动的 `chrome_*` 契约/回归检查（生命周期、状态隔离、协议、错误形状、授权/审批门禁、ref 语义）；不用 LLM。对应旧 A。
- **L2 轨迹级评测（插件评测核心）**：真实 DSH Agent 的 session trace 上做过程断言——该用插件时是否调用、参数、顺序、重复调用/死循环、错误码、step / tool call 数、上下文税、耗时、token。含**负样本抑制**（不需要插件的常规任务不应被乱调）与插件 on/off 比较。旧 B 的过程部分。
- **L3 结果与 paired A/B**：每 case 的外部确定性断言（URL、DOM/文本、文件/下载内容等）；只有主观输出才用固定 rubric 的 LLM judge。同一模型下对比 `main` baseline 与候选，核心 case 跑 3–5 次，报告 `pass@k` 与 `pass^k` / 稳定性。旧 B 的结果部分。

**主口径**：优化目标来自 **L2+L3 的真实 DSH Agent 会话**（成本/性能/工具行为看 L2，结果质量看 L3）；L1 是每次改动的快速门禁，不用来证明优化有效。先前 Q4 已定的 run 边界、当前登录态 Chrome profile + 显式 state 复位、普通 case 预置 grant/capability、授权流程单列人工 case 继续成立。

**事实核对**：

- 本机安装有 `@deepseek-ai/dsh-headless` 0.3.0-rc.5，并有 `@deepseek-ai/dsh` CLI（`bin.js --help` 可启动）；headless 是一次性任务、可产出 session trace / `--json`。
- 其 README 说明随附 headless profile 默认不使用 GUI 保存的凭据；当前 shell 没有 `DEEPSEEK_API_KEY`，`$DSH_HOME/.env` 与 repo `.env` 不存在——若要批量 headless 驱动，认证/配置方式须在 [评估运行器与 trace 采集契约](06-eval-runner-and-trace-capture.md) 解决。
- `dsh-eval`、`dsh-agent-observe` 在 npm 搜索中可见，但本机未安装、未试跑；只作为候选，不先引入依赖，在 06 票评估。

仍未定：案例 schema（03）、精确指标（04）、runner/工具选型（06）、每 case 次数与模型固定（05）。本票只锁定评测分层与主口径。
