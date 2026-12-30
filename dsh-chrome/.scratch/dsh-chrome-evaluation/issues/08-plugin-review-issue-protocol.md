# 全局插件版本评审 issue 规范

Type: task
Status: resolved
Blocked by: —

## Question

用户要求 `dsh-plugin-build` 在本轮把后续所有插件都要遵守的评估与评审流程写进全局规则：

- 所有插件开发都要有「优化 + 评测」过程。
- 每个插件版本由其他 Agent 以 issue 方式提 review 问题；最终由该插件的 dsh 主会话来解 issue。
- 提 issue 必须说清 plugin、version、feature、dimension、可能的问题等，避免后续补 issue 混乱。

## Answer

2026-12-27 用户调整了 `dsh-chrome` 分工，自 [PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 起适用。Codex 先读开放 Issue 和复测证据，在修复分支提交改动和回归，dsh 复现并反馈实测结果，Gemini 独立评审。未通过项回原单、原分支跟进，复测与评审期间保持 Issue 开放。其他插件沿用下方默认规则。见[插件约定](../../../AGENTS.md)。

2026-12-26 已落地（本轮，跨插件全局）：

- [AGENTS.md](../../../../AGENTS.md) §8 新增全局硬规则：后续每插件/版本必须有优化+评测闭环；每个待评审版本（`package.json` version + commit）安排其他 Agent 评审；reviewer 只提 GitHub Issue，不改代码；由插件主 dsh 会话负责 triage/复现/修复/关闭。
- [docs/review-issues.md](../../../../docs/review-issues.md) 定义完整规范：GitHub Issues + label `review`；标题 `review(<plugin>@<version>): [<dimension>] <一句话问题>`；必填 plugin/version+commit/feature/dimension/severity/observed/expected/repro/evidence/acceptance；维度名单 `permission`、`tool-calls`、`cost`、`performance`、`success-rate`、`correctness`（其它 `other`）；以及关闭条件和安全边界。
- [docs/plugin-playbook.md](../../../../docs/plugin-playbook.md) 的阶段门禁说明与 §8 同步引用该规范；Definition of Done 之外增加了评估/版本评审条目。
- [.github/ISSUE_TEMPLATE/plugin-review.md](../../../../.github/ISSUE_TEMPLATE/plugin-review.md) 提供 GitHub 新建 issue 的表单模板；GitHub label `review` 已创建。
- 明确区分：review issue 是 GitHub Issues 的版本问题反馈；Wayfinder 票仍是各插件 `.scratch/<effort>/issues/` 的设计期决策。

本期仅落规则/模板, 不启动新的跨插件评测实现；dsh-chrome 的评估继续在 01–07 票中推进。
