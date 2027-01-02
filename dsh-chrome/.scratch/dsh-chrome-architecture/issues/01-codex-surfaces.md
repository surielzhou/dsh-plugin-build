# Codex 官方能核实哪些浏览器能力与权限边界

Type: research
Status: resolved
Blocked by: —
Assignee: Codex · codex-chrome-surfaces
Research branch: `research/codex-chrome-surfaces`

## Question

从官方文档和可公开核查的源码确认 Chrome 扩展、内置浏览器、原生计算机操作的边界，包括权限、标签页、接管、脚本和可观测的限制。区分公开产品行为、公开实现和未知项。为模块划分写出可借鉴之处及不能直接照搬的假设。

## Answer

[Codex 的浏览器通道和权限](https://github.com/surielzhou/dsh-plugin-build/blob/34d5123f613eb4c26fe2f2b2fe6eeb5f973dcc35/dsh-chrome/docs/research/codex-chrome-surfaces.md)梳理了官方扩展与内置浏览器文档、公开版本 `rust-v0.180.0` 的功能注册及策略定义。浏览器选择、标签归属、站点许可和当前动作审批分别判断。公开资料可佐证跨标签后台操作和受限读取，无法确定同页执行采用哪种调度或重试机制。桌面工具能力不应由页面内容或另一浏览器的能力推导。
