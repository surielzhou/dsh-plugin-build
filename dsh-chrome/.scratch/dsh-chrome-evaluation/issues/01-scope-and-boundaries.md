# 范围、目标口径与目录命名

Type: grilling
Status: resolved
Blocked by: —

## Question

用户发起下一阶段 /wayfinder，要求：

1. 从 main 新建分支做 dsh-chrome 优化，并定一个优化目标；
2. 在 dsh-chrome 内新建目录存评估案例；
3. 建立结合 DSH session trace 的插件评估指标，覆盖权限、工具调用、成本、性能、成功率。

需要确认本轮 destination、优化目标的决策口径、评估案例来源、指标证据源和命名。

## Answer

用户 2026-12-26 在 /wayfinder 首轮确认：

- 本轮 wayfinder 只到「可开工的评估与优化规格」，实现另起阶段。
- 优化目标采用 **baseline 先行**：先定义指标并测 v1 baseline，再基于 baseline 定优化目标；硬约束为成功率不降、权限零违规。
- 评估案例混合：**本地 deterministic fixture 为主 + 少量真实站点**（3–5 个，如小红书搜索、GitHub、普通搜索）；cases 存 `dsh-chrome/evals/`，raw DSH trace / 截图不入库（本地 gitignored）。
- 指标以 **DSH session trace + chrome bridge audit 离线 join** 为主；`assistant/message.data.usage` 的 token、`tool/call`→`tool/result` 时间、`approval/asked`→`decided`；success 用每 case 的确定性 assertion；成本先记 token 数，不依赖价格表。
- 分支最初 `feat/dsh-chrome-evaluation` 从 main `4de0d52`；2026-12-26 review #7 后改用干净分支 `feat/dsh-chrome-evaluation-2`（从 main `06b9de9`）；tracker 目录 `dsh-chrome/.scratch/dsh-chrome-evaluation/`。
