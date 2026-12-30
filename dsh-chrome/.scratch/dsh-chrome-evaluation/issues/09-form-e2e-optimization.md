# 长表单的一次动作可以包含哪些操作

Type: grilling
Status: resolved
Blocked by: —

## Question

[真实表单 E2E 方案](../../../docs/research/form-e2e-optimization.md) 归纳了 [#77](https://github.com/surielzhou/dsh-plugin-build/issues/77)、[#78](https://github.com/surielzhou/dsh-plugin-build/issues/78)、[#79](https://github.com/surielzhou/dsh-plugin-build/issues/79)、[#80](https://github.com/surielzhou/dsh-plugin-build/issues/80)、[#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 和 [#82](https://github.com/surielzhou/dsh-plugin-build/issues/82)。[现行桥规格第 8 节](../../../docs/specs/dsh-chrome-bridge.md) 要求一次调用一个动作。怎样在原有许可、审计、快照失效和失败语义下，减少模型在控件操作与观察间的往返？

- 动作完成后的条件等待、授权读取和新引用发布如何作为一次动作的结果？哪些实测指标允许把 `observe` 的默认值从 `none` 改成 `diff`？
- 按控件关联完成 `choose` 和 `type + Enter` 时，如何识别提交风险、验证实际值、报告部分执行？
- 是否允许一次受限的多字段 `fill`？若允许，应明确字段上限、逐项授权与身份复核、终止条件及部分结果。若不允许，须在 [#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 单独处理验收范围。

## Answer

2026-12-28 按用户要求实现候选方案。本票决定实现边界，评测与合入结论由 [PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 跟进。

- 一次调用表达一个操作目标。等待和观察在同一标签队列中完成，额外读取单独审计。默认 `none`，只有正式成对评测满足[全部门槛](../../../evals/BASELINE.md)后才考虑改变默认值。
- `choose` 只在可证明归属的列表精确匹配并回读。`pressEnter` 排除表单和组合框，输入后重新核对焦点。无法证实结果时提示先读回。
- `fill` 允许一个表单的 1–10 个普通字段，拒绝通用动作数组和提交。所有目标先解析，再逐项核对当前页面、许可、身份与可编辑性。部分写入只报告进度，不重放、不回滚。[用例与限制](../../../evals/FORM-E2E.md)单列。
