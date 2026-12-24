# 汇编并评审可开工规格

Type: task
Status: resolved
Blocked by: 03, 04, 05, 06, 07, 08

## Question

所有前置决定都 resolved 之后，把决策汇编成一份可开工规格文档（暂定 `docs/specs/dsh-chrome-bridge.md`，确切路径在票据内确认）并请用户评审确认：

- 背景、目标/非目标、用户决策与约束（链接到对应决定票据）
- 总体架构与组件边界（Chrome 扩展、本机桥、DSH Host 插件/工具、审批层）
- 传输协议、握手/配对、状态码与错误语义
- 扩展权限、控制面/能力开关矩阵与标签/tab group 归属
- DSH 接入形态、工具清单与输出 schema
- 站点授权与动作审批状态机、持久化数据模型/存储位置、审计与脱敏
- 生命周期/并发/恢复、安全边界与威胁模型
- 验收场景、里程碑切分、风险与未决问题

向用户做一次定稿评审，逐项确认“没有还需决定的实现前问题”。若评审暴露新的需决定项，补新 ticket，不要擅自假设；确认后此 task 才能 resolved，并更新地图的 Decisions so far。

## Answer

2026-12-25 用户评审通过并批准定稿：

- 产物：[dsh-chrome-bridge.md](../../../docs/specs/dsh-chrome-bridge.md)（396 行），commit `f87acba`。
- 覆盖：目标/非目标、术语、架构与组件边界、DSH Host bundle / 扩展 / native host 规范、native messaging + UDS 帧与握手、配置默认值、站点定义与四选项、动作分级、能力开关与完整 CDP 拒绝清单、9 个工具契约与快照/ref 规则、审计与 `/chrome-sites`、6 验收场景 + 3 里程碑、实现前未核实项、决策追溯表。
- 所有 01–08 决议均已编入；评审未提出新的待决定项，可进入实现（从 M1 开始）。
