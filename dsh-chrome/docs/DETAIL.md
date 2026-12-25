# DSH Chrome 桥

`dsh-chrome` 把 DSH 的 Agent 接到你日常使用的 Chrome：通过一个本地 native messaging host 和自研 MV3 扩展，在**你明确授权**之后读取页面快照、操作属于当前 Session 的标签页。

## M1 + M2 首轮 + M3 首批（当前实现）

- Host-only DSH bundle，注册原生工具 `chrome_tabs`、`chrome_snapshot`、`chrome_act`、`chrome_screenshot`
- 本地桥：Chrome native messaging host（Python）+ `$DSH_HOME/chrome-bridge/run/` 下的 UDS
- 站点授权：标准 origin 的四选项（Allow once / this site / all sites / Decline），profile 级持久 grant
- 单动作交互：navigate/back/forward/reload/click/type/select/scroll/key/wait；ref 失效校验与旧 ref `STALE_REF`
- 截图：viewport / fullPage PNG，通过 DSH attachment 返回图像附件
- 高风险首批：`chrome_history`、`chrome_eval`、`chrome_cdp`；扩展 popup 的 History / JavaScript / Complete CDP 开关已接入 Host，关闭时 `CAPABILITY_DISABLED`；启用后每次调用仍需 `ctx.approval`，CDP 只允许安全域（cookie/storage/target 永远拒绝）
- `/chrome-sites list|revoke|block|unblock|clear-audit` 人类命令
- 子 Agent 不暴露 `chrome_*`；页面文本不可信
- 尚未实现：`chrome_upload`、`chrome_download`；高风险审批 UI 与启用路径尚待用户在场验收；M2 的完整恢复/生命周期验收仍在进行

## 使用前

1. 在 Chrome 打开 `chrome://extensions` → 开发者模式 → Load unpacked → 选择本目录的 `extension/`
2. 运行 `python3 scripts/setup_macos.py` 写入 `com.deepseek.dsh_chrome` native messaging manifest
3. 重启 DSH / 打开新 Session，确认扩展 popup 显示 Connected

详见 [README.md](../README.md) 与 [可开工规格](../docs/specs/dsh-chrome-bridge.md)。
