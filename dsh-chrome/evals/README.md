# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/`：评估案例（schema 待 [评估案例集与数据格式](../.scratch/dsh-chrome-evaluation/issues/03-case-catalog-schema.md) 决定）
- 原始 DSH session trace / 截图：仅本地保存，不入库
- 指标与报告：待 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md) 与 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md) 决定

已确定：案例以本地 deterministic fixture 为主 + 少量真实站点（3–5 个）；success 使用每 case 的确定性 assertion；成本先记 token 数；baseline 先行，之后据 baseline 定优化目标。
