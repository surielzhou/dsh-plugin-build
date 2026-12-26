# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- `casesets/v1.json`：case 集快照（id + 内容 sha256）；改内容就升版本。
- `reports/`：可入库的 baseline/候选摘要报告。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标

已确定（见 [评估案例集与数据格式](../.scratch/dsh-chrome-evaluation/issues/03-case-catalog-schema.md)）：pilot 约 20 条（8 L1 script + 8 L2/L3 agent + 4 负样本）；结构化 JSON assertion 为主，`assert.mjs` 备用；真实站点 infra 错误与功能失败分开；成本先记 token 数，baseline 先行。

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
