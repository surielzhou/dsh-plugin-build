# 插件版本评审 issue 规范

适用于 `dsh-plugin-build` 的所有插件。全局硬规则见 [AGENTS.md](../AGENTS.md) §8。

> **Review issue ≠ Wayfinder 票**：review issue 是针对一个插件版本的具体问题反馈，提到 GitHub Issues（label `review`）；Wayfinder 票是设计期决策，放在对应插件的 `.scratch/<effort>/issues/`。两者不要混用。

## 何时提、谁来提

- 每个插件的一个**待评审版本** = `package.json` 的 `version` + 该版本的提交 SHA；由非主 owner 的 Agent 做版本评审。
- reviewer 通过 Issue 反馈，保持独立评审。默认由插件主 dsh 会话负责修复、决定和关闭。`dsh-chrome` 按[专用分工](../dsh-chrome/AGENTS.md)由 Codex 提交分支修复、dsh 复测并回报、Gemini 评审。
- 一个 issue 只讲一个独立问题；同一根因合并，同一问题补评论而不重复新建。
- 一个版本即使没有发现问题，也要在版本评审记录/PR 或 `STATUS.md` 里写明「该版本 review 无 issue」。

## 标题、标签与必填字段

标题格式：

```text
review(<plugin>@<version>): [<dimension>] <一句话问题>
```

示例：`review(dsh-chrome@0.1.0): [permission] Allow for all sites 容易被误选`

- **label**：`review`（必要时可加 `bug` / `enhancement` / `documentation`）。
- **plugin**：插件目录名/包名，如 `dsh-chrome`。
- **version**：`package.json` 的版本 + 短 commit SHA，如 `0.1.0 @ 4de0d52`。
- **feature / surface**：哪个工具、命令、UI 或流程，如 `chrome_snapshot`、`/chrome-sites`、`chrome_upload`。
- **dimension**：`permission` / `tool-calls` / `cost` / `performance` / `success-rate` / `correctness`；其它用 `other` 并在正文说明。
- **severity**：`blocker`（安全泄露/不可用）/ `high`（核心路径失败）/ `medium`（功能或体验问题）/ `low`（文案/小建议）。
- **problem**：观察到的现象、期望行为，以及「可能的问题/原因假设」；事实与猜测分开写。
- **repro / scenario**：复现步骤、任务 prompt 或 case id；如果来自某次 session trace，写 session id + turn/step。
- **evidence**：trace seq、审计 `reasonCode`、命令输出、测试结果或已脱敏截图路径；不要贴凭据/个人内容。
- **acceptance**：怎样算修好（可选但建议）。

可直接复制下面模板（GitHub 新建 issue 时也会出现同名模板）：

```markdown
### Review issue

- Plugin: dsh-chrome
- Version: 0.1.0 @ <short-commit>
- Feature / surface: <chrome_* tool / command / flow>
- Dimension: permission | tool-calls | cost | performance | success-rate | correctness | other
- Severity: blocker | high | medium | low
- Problem (observed):
- Expected:
- Reproduction / scenario:
- Evidence:
- Suspected cause / direction:
- Acceptance:
```

## 评审问题的处理闭环

1. 读 issue，核对 plugin/version/commit；版本已过期或信息不足时先补上下文，不静默关闭。
2. 复现并归因；必要时把场景加入该插件的评估 case（`evals/cases/`）防止回归。
3. 修复后跑对应测试/评估；在 issue 里写根因、修复 commit/PR 和验证结果。
4. 关闭 issue 必须有结论；无效/重复给出理由，无法复现标 `need-info`。
5. 设计方向本身要变时另开 Wayfinder 票，不在 review issue 里偷偷改范围。

## 安全边界

issue 正文不要出现 API key、token、cookie、密码或未脱敏的个人页面内容；用 session id + turn/step、错误码、审计 reasonCode、已脱敏截图或命令输出来做证据。
