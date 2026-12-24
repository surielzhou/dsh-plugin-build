# dsh-chrome

> 阶段：`Research`（目标 `Spec`）· 详细进度见 [STATUS.md](STATUS.md) · Wayfinder 地图见 [map.md](.scratch/dsh-chrome-bridge/map.md)

## 这是什么

`dsh-chrome` 是 DSH 的浏览器能力插件：目标是做出与 Codex `@Chrome` 体验相近的能力——**用 DSH 里的 Agent 操作用户日常 Chrome 的登录态和已打开标签页**，同时保留隔离浏览器作为低风险后备。

目标形态由三部分组成：

1. 自研 **Chrome MV3 扩展**（页面读取/操作、标签页/tab group、上传下载、history、JS 求值、完整 CDP）
2. 自研 **本机桥**（扩展 ↔ DSH 的本地通信、配对/认证、能力开关）
3. **DSH Host 插件 / bundle**（把浏览器工具提供给模型，并做站点授权与动作审批）

## 当前范围（用户已确认）

- 本机自用（macOS、Chrome 159、DSH 0.3.0-rc.5）
- 日常 Chrome 优先，隔离浏览器作后备
- 自研扩展 + 本机桥（不以现成 Playwright Extension / Chrome DevTools MCP 为产品主线）
- 能力全开：读、点击/输入/表格、上传/下载、浏览历史、JS 求值、完整 CDP
- 审批：Codex 式站点 origin + 动作模型
- 第一版不做 `@Chrome` 提及、Connected 状态面板、站点权限管理页面

**目前不包含任何可安装的插件代码**——当前处于 Wayfinder 评估阶段，正在产出一份可开工规格。

## 现在到哪了

- 已完成：6 份调研文档（含 [chrome-extension-bridge-options.md](docs/research/chrome-extension-bridge-options.md)、[codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)、[dsh-integration-hooks.md](docs/research/dsh-integration-hooks.md)）；Wayfinder 地图已建（1 张 map + 9 张 decision tickets）；01（DSH 接入/审批钩子）、02（扩展/桥调研）与 04（传输、配对与安全，已按 Codex 改为 native messaging host + UDS）已 resolved
- 下一步：03「DSH 接入形态与工具生命周期」、05「扩展控制面与能力开关」grilling → 其余 grilling → 规格汇编与评审

## 目录

```
dsh-chrome/
├── README.md                  # 本文件：功能与范围
├── STATUS.md                  # 进度账本
├── AGENTS.md                  # 本插件局部规则（继承根 AGENTS.md）
├── docs/research/             # 已有调研文档
└── .scratch/dsh-chrome-bridge/
    ├── map.md                 # Wayfinder 地图
    └── issues/                # 9 张 decision tickets
```

## 文档索引

- [STATUS.md](STATUS.md) — 现在做到哪、下一步、阻塞
- [Wayfinder 地图](.scratch/dsh-chrome-bridge/map.md) — 目的地、决策索引、未指定项、范围外
- 调研文档：
  - [codex-chrome.md](docs/research/codex-chrome.md) — Codex `@Chrome` 官方能力基线
  - [chrome-oss-landscape.md](docs/research/chrome-oss-landscape.md) — 开源项目与组件对比
  - [dsh-browser-use-plan.md](docs/research/dsh-browser-use-plan.md) — DSH 的 browser-use 扩展点与路线

## 维护

遵循仓库根 [AGENTS.md](../AGENTS.md) 与 [docs/plugin-playbook.md](../docs/plugin-playbook.md)。每次实质推进都要更新 [STATUS.md](STATUS.md) 和根 [PLUGINS.md](../PLUGINS.md)。
