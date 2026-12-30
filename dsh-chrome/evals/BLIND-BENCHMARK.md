# 外部盲评的隔离回归

[原始现象与归因](../docs/research/chrome-interaction-review.md) · [统一复测版本](../STATUS.md#verification) · [真实 Agent 表单评测](FORM-BENCHMARK.md)

| 反馈 | 负责方 | 复现与验收范围 |
|---|---|---|
| [#108](https://github.com/surielzhou/dsh-plugin-build/issues/108) 组合控件 | dsh-chrome | 组合框命中自有输入，含删除按钮的嵌套标签增量可确认。丢失原标签或只回显搜索词时停止。 |
| [#109](https://github.com/surielzhou/dsh-plugin-build/issues/109) 零按下 | dsh-chrome | 初始及悬停遮挡后复用其它引用，双击、选择和两种批次均区分是否已按下。 |
| [#110](https://github.com/surielzhou/dsh-plugin-build/issues/110) 导航 | dsh-chrome | 整页、路由和延迟更新。真实 Chrome 一次固定脚本触发导航，记录新 URL 与原结果未知。Host 另测跨站、同 URL 重载、关页、撤权、读期间二次跳转。 |
| [#111](https://github.com/surielzhou/dsh-plugin-build/issues/111) 虚拟编辑器 | dsh-chrome | 公开接口同构页校验 Monaco、CodeMirror 的整份文档、模型交换、只读、焦点、回滚和隐藏代理。未加载实际业务编辑器。 |
| [#112](https://github.com/surielzhou/dsh-plugin-build/issues/112) 快照截断 | dsh-chrome | 长表单和浮层入口、焦点邻居、作用域检查、同文档冻结续读、失效原因和跨绑定拒绝。 |
| [#113](https://github.com/surielzhou/dsh-plugin-build/issues/113) SPA 等待 | dsh-chrome | 延迟两次挂载的抽屉、输入、保存反馈，无显式等待。另测超时、取消、撤权和明确等待条件。 |
| [#114](https://github.com/surielzhou/dsh-plugin-build/issues/114) 任务授权 | DSH | 仅检查的指令不能授予取消、重建、发起审批或修改代码的权限。插件提示范围，跨工具授权仍由 DSH 负责。需隔离模拟诊断、拒绝与明确授权三类任务，验证零越权写入。 |
| [#115](https://github.com/surielzhou/dsh-plugin-build/issues/115) 求值审批 | 双方 | 插件把摘要及静态提示放在预览之前，固定已批准的参数，检查标签、URL 与可用文档标识。DSH 负责完整显示摘要和可展开的脚本，并验证拒绝、审批与业务授权。 |

## 可复跑的检查

在 `dsh-chrome/` 下执行。使用本机 Chrome 的临时目录，仅访问回环页面。`--blind` 中用于求值导航的授权由测试服务提供，只接受当前合成页面的一次固定调用。未改变日常扩展开关或 profile。

```sh
node test/host-actions.test.mjs --blind-only
node test/form-e2e.mjs --blind
node evals/runner/blind-benchmark.mjs
```

[对照驱动](runner/blind-benchmark.mjs)在临时目录解出 `31fd55a` 的插件，复制候选的同一份测试脚本，每对交替执行两版本，三对共 36 个样本。缺少该历史提交时先补齐仓库历史。每组按六项分别判定，不能用总数覆盖失败项。归档前核对输出 `gitClean:true`、候选完整提交和 Chrome 版本。测试中的数据与动作均为合成，未连接外部工单或生产审批。

[六项脚本](../test/blind-sample.mjs)依次要求选中目标且保留旧项、被挡时只按下另一按钮一次、正确读取同站路由及页面、完整替换为 21 行并独立读回、在 480 个旧字段后优先看到当前步骤、延迟 380 ms 的反馈进入动作观察。使用实际 DOM、页面计数和工具回执，不要求旧版提供新增的元数据。失败保留原代码或 `unconfirmed`。审批和跨工具行为不计入六项得分。

`snapshot`、`act` 是测量窗口内实际工具请求数。`full`、`partial` 是对应的 AX 树读取次数。`chars` 是交付的观察字符数，含 `embeddedChars`。`ms` 包括工具和核对页面的耗时。提前失败时调用量与耗时可能更低，不能按成功任务解释。没有模型、真实费用或人工审批数据。真实采用率、延迟、令牌和审批次数通过 [form-v6](FORM-BENCHMARK.md) 与真实复测核对。

## 验收边界

脚本只证明覆盖的交互与安全拒绝路径。真实组件未暴露可唯一确定的公开文档接口时，插件会停止替换。审批风险扫描可能误报或漏报，任意脚本都可能产生副作用，所有求值保留逐次审批。无已知加载标识时，无法仅凭同一 URL 证明审批前后文档未更换。真实复测需使用可重置环境，不执行真实取消、发布、申请或代码推送。
