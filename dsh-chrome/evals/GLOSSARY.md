# dsh-chrome 评估术语

这个评估上下文用到的固定词。指标公式见 [METRICS.md](METRICS.md)。

**Case**:
一个可复跑的评估场景定义（`evals/cases/<id>/case.json`），含前置、任务、断言。
_Avoid_: task、测试步骤（口语中可用，文档按 Case 写）

**Caseset**:
某个版本的 Case 集合快照（`evals/casesets/v1.json`，含 id 与内容 hash）。
_Avoid_: 数据集、benchmark（口语）

**Run**:
一次 Case 执行：单干净 Session → setup → 单 prompt → `turn/end`。
_Avoid_: trial（本上下文统一用 Run）

**Valid run**:
outcome 为 pass 或 fail 的 Run；不含 infra_error。

**Infra error**:
环境/站点等非被测行为造成、未形成有效判定的失败。
_Avoid_: 失败（无修饰）

**Dimension**:
评估维度：permission、tool-calls、cost、performance、success-rate、correctness。

**Hard gate**:
必须为零的一类违规（如未授权成功、审批绕过）；有一条即 Run 不可接受，不参与综合分。

**Pass@1 / Pass@k / Pass^k**:
单次通过率；k 次至少一次通过；k 次全部通过。

**Baseline / Candidate**:
待比较的参考版本（main）与候选改动版本。
