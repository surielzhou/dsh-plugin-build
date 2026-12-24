# dsh-plugin-build

DeepSeek Harness（DSH）多插件开发工作区。每个插件在仓库根目录有自己的顶级目录，独立迭代；当前会话负责 **dsh-chrome**。

## 开始之前

- **全局规则**：[`AGENTS.md`](AGENTS.md)（每个会话必读）
- **插件总览 / 进度索引**：[`PLUGINS.md`](PLUGINS.md)
- **插件建设指南（阶段门禁、模板、检查表）**：[`docs/plugin-playbook.md`](docs/plugin-playbook.md)

## 插件

| 插件 | 目录 | 阶段 | 功能 |
|---|---|---|---|
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/README.md) | `Research`（目标 `Spec`） | DSH 的 Codex `@Chrome` 式浏览器能力：自研 Chrome 扩展 + 本机桥，操作日常 Chrome 的登录态与标签页 |

更多字段（当前重点、最近更新）见 [`PLUGINS.md`](PLUGINS.md)。

## 目录约定

- `<plugin-name>/`：一个插件一个顶级目录，插件相关的代码、README、STATUS、调研/规格、Wayfinder 地图都在里面
- `docs/`：工作区级文档（规则、playbook、模板）
- 根目录的 `AGENTS.md` / `PLUGINS.md` / `README.md`：工作区规则、插件索引、总览

## 每插件必备文件

- `README.md`：功能、用法、架构、文档索引
- `STATUS.md`：阶段、进度、下一步、阻塞、验证证据
- 根 [`PLUGINS.md`](PLUGINS.md) 的一行索引

## 常用命令

```bash
git status
git add -A && git commit -m "feat(dsh-chrome): ..."
git push
```
