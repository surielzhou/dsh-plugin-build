# dsh-abyss · 0.1.0

- Last updated 2027-01-01
- Stage Building
- One-liner 原生三栏主题、海景与回合反馈的实验性 PoC。

## Current

在 Desktop 0.4.0-rc.2 上核对本地安装、入口、停用和重新启用。

## Done

- 按安装版 dsh-doc、主题和插槽源码确认五个插槽、23 个主题变量及会话状态来源。
- 完成六项原型的本地 bundle、双语说明、图标和状态规则测试。角色原图仅留在本地。
- 已通过原生管理界面定位本地安装入口。

## Next

核对启用后的首页和普通对话，走查审批、提问、完成和中断，记录独立评审。复测窄屏、浅色和系统减少动态效果。

## Blockers

当前工具没有直连的 plugin_manager 或 cordis_inspect，安装与可见性核对使用 Desktop 自带插件管理器。

## Verification

- 基线为未加皮肤的深色 Desktop，原生左栏、用量及上下文入口可见。没有安装完成的证据前不标记为可用。
- Node 24 执行 `node --check client.js`、`node --check index.js`、`node prepare-art.mjs <授权预览>` 和 `node --test tests/check.mjs`。5 组通过。测试覆盖清单、原图修订、静态边界、等待优先级与末回合结束类型。
- 权限与成本基线为新增 Host 工具 0、模型调用 0、外部服务请求 0（静态检查）。客户端向宿主加载本地资源。性能预算为首页最多 24 帧/秒、状态头像 12 帧/秒，未测实际帧耗、功耗或内存。
- 手测成功率与自动化分开记录，真实审批、提问等场景不得用选择器单测代替。
