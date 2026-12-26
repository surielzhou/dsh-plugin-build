---
name: 插件版本评审 issue
about: 对一个插件版本提一个维度的 review 问题（只提问题，不改代码）
title: "review(<plugin>@<version>): [<dimension>] <一句话问题>"
labels: review
---

### Review issue

- Plugin:
- Version: <!-- package.json version @ short commit -->
- Feature / surface:
- Dimension: <!-- permission / tool-calls / cost / performance / success-rate / correctness / other -->
- Severity: <!-- blocker / high / medium / low -->
- Problem (observed):
- Expected:
- Reproduction / scenario:
- Evidence:
- Suspected cause / direction:
- Acceptance:

> 只提 issue，不要改插件代码或配置；由主 dsh 会话复现、修复和关闭。完整规范见 `docs/review-issues.md`。
