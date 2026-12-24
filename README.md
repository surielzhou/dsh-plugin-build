# dsh-plugin-build

DeepSeek Harness（DSH）插件开发工作区。后续所有 DSH 插件的迭代都在本仓库进行。

## 目录约定

- `plugins/`：每个插件一个独立子目录，例如 `plugins/<plugin-name>/`
- 单个插件的构建产物、依赖、日志等不入库（见 `.gitignore`）

## 开发约定

- 每个插件至少包含自己的 `package.json`、`README.md` 与插件入口
- 提交信息建议使用 Conventional Commits（如 `feat:` / `fix:` / `chore:`）
- 主分支为 `main`，远端为 `origin` → `git@github.com:surielzhou/dsh-plugin-build.git`
- 含密钥、token、`.env` 的文件一律不提交

## 常用命令

```bash
git status
git add -A && git commit -m "feat: ..."
git push
```
