# DSH Chrome 桥

`dsh-chrome` 把 DSH 的 Agent 接到你日常使用的 Chrome：通过一个本地 native messaging host 和自研 MV3 扩展，在**你明确授权**之后读取页面快照、操作属于当前 Session 的标签页。

## 当前实现（Usable）

- Host-only DSH bundle，注册 9 个原生工具：`chrome_tabs`、`chrome_snapshot`、`chrome_act`、`chrome_screenshot`、`chrome_history`、`chrome_eval`、`chrome_cdp`、`chrome_upload`、`chrome_download`
- 本地桥：Chrome native messaging host（Python）+ `$DSH_HOME/chrome-bridge/run/` 下的 UDS
- 站点授权：标准 origin 的四选项（Allow once / this site / all sites / Decline），profile 级持久 grant
- 单动作交互：navigate/back/forward/reload/click/type/select/scroll/key/wait；ref 失效校验与旧 ref `STALE_REF`
- 截图：viewport / fullPage PNG，通过 DSH attachment 返回图像附件
- 高风险五件套：`chrome_history`、`chrome_upload`、`chrome_download`、`chrome_eval`、`chrome_cdp`；扩展 popup 5 个开关均接入 Host，关闭时 `CAPABILITY_DISABLED`；启用后每次调用仍需 `ctx.approval`，CDP 只允许安全域（cookie/storage/target 永远拒绝）
- `chrome_upload` 需要当前快照的 file input ref 与绝对文件路径；`chrome_download` 只把文件落到 `$DSH_HOME/chrome-bridge/downloads/`，不接受任意目标目录
- `/chrome-sites list|revoke|revoke-all|block|unblock|clear-audit` 人类命令
- 子 Agent 不暴露 `chrome_*`；页面文本不可信
- S1–S6 最终验收通过；已知限制见 [FINAL-ACCEPTANCE.md](FINAL-ACCEPTANCE.md)

## 使用前

1. 在 Chrome 打开 `chrome://extensions` → 开发者模式 → Load unpacked → 选择本目录的 `extension/`
2. 运行 `python3 scripts/setup_macos.py` 写入 `com.deepseek.dsh_chrome` native messaging manifest
3. 重启 DSH / 打开新 Session，确认扩展 popup 显示 Connected

详见 [README.md](../README.md) 与 [可开工规格](../docs/specs/dsh-chrome-bridge.md)。
