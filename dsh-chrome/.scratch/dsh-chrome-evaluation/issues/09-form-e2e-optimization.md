# 长表单的一次动作可以包含哪些操作

Type: grilling
Status: open
Blocked by: —

## Question

[真实表单 E2E 方案](../../../docs/research/form-e2e-optimization.md) 归纳了 [#77](https://github.com/surielzhou/dsh-plugin-build/issues/77)、[#78](https://github.com/surielzhou/dsh-plugin-build/issues/78)、[#79](https://github.com/surielzhou/dsh-plugin-build/issues/79)、[#80](https://github.com/surielzhou/dsh-plugin-build/issues/80)、[#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 和 [#82](https://github.com/surielzhou/dsh-plugin-build/issues/82)。[现行桥规格第 8 节](../../../docs/specs/dsh-chrome-bridge.md) 要求一次调用一个动作。怎样在原有许可、审计、快照失效和失败语义下，减少模型在控件操作与观察间的往返？

- 动作完成后的条件等待、授权读取和新引用发布如何作为一次动作的结果？哪些实测指标允许把 `observe` 的默认值从 `none` 改成 `diff`？
- 按控件关联完成 `choose` 和 `type + Enter` 时，如何识别提交风险、验证实际值、报告部分执行？
- 是否允许一次受限的多字段 `fill`？若允许，应明确字段上限、逐项授权与身份复核、终止条件及部分结果。若不允许，须在 [#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 单独处理验收范围。

## Answer

待评审。建议先验证命中保护、控件状态、聚焦续读和条件等待。用同一组测试对照独立快照与动作后观察，再决定默认行为和多字段范围。此票不改已接受规格。GitHub 原单保留各自的复现和验收条件。
