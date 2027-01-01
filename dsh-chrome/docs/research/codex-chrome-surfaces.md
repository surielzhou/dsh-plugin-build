# Codex 对 Chrome 的控制边界与 dsh-chrome 规格依据

2027-01-01 查阅。聚焦连接日常 Chrome 的桌面工作流。产品行为来自 OpenAI 的动态文档，配置类型固定到 [openai/codex 的 rust-v0.180.0 发布版](https://github.com/openai/codex/releases/tag/rust-v0.180.0)。这个版本只标示所读公开代码，不能用来标注本机桌面端或扩展版本。项目对照点为 `1d7f592`，文档头为 `b03bb89`。

**结论**　最值得复用的边界是分开选择浏览器、绑定页面、授权具体能力和核验业务结果。公开资料能证明多标签后台操作、只读页面提取、分项授权与接管。它们没有定义同页计划 API、元素标识的有效期或失败后的重放算法。

## 先确定操作发生在哪里

| 通道 | 第一方证据 | 对本项目的约束建议 |
|---|---|---|
| Chrome 扩展 | [浏览器扩展指南](https://learn.chatgpt.com/docs/chrome-extension)允许指定浏览器或引用已开标签页。需要当前 Chrome 的登录会话、标签页或扩展时，[官方选择指南](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)推荐这条路径。 | 既有标签页只申请当前任务所需的控制权。连接丢失时先核对浏览器和页面身份，禁止把任务自动移到同名页面。 |
| 桌面内置浏览器 | [桌面浏览器指南](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)说明其浏览状态独立。用户可在同一页面接手登录，完成后再继续。 | 不假设两个浏览器共享账号。登录、接管、换浏览器后重新建立页面证据。 |
| 原生应用操作 | [Computer Use 指南](https://learn.chatgpt.com/docs/computer-use)将操作系统权限和应用授权分开，列出屏幕、键盘、剪贴板等能力。 | 页面定位失败时不能自动取得全桌面操作权。页面截图坐标仍归原标签页和原视图所有。 |
| 云环境及自动化脚本 | [Browser 指南](https://learn.chatgpt.com/docs/browser)分别描述云端交互和独立运行的无头 Playwright 测试。 | 隔离脚本验证执行正确性。模型会否选用、审批卡能否工作、端到端是否省时，各需独立证据。 |
| 页面提供的站点工具 | [站点工具指南](https://help.openai.com/en/articles/20001423-using-site-tools-in-the-chatgpt-desktop-app)将此产品入口限定在桌面内置浏览器，且受账号、模型、页面供给与页面生命周期约束。 | Chrome 通用路径应能在无站点工具时独立完成。页面声明的能力或说明不能扩大用户授权。 |

## 页面归属、观察与动作

- **并行粒度。** [Codex for Chrome 发布记录](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)确认可以在后台跨标签页并行工作。它没有承诺同页并行写入，也没有给出模型每轮调用次数。建议沿用[按标签页串行的执行队列](../../lib/queue.js)，以一次有序计划减少往返，单独评测跨标签页吞吐量。
- **生命周期。** [26.519 更新记录](https://learn.chatgpt.com/docs/changelog#codex-2026-05-21)明确接管现有标签页和末尾交接改用图标提示状态。图标与标签组只反映可见状态。自动清理规则应按 [dsh-chrome 的回合清理函数](../../index.js#L715-L739)验收，用户原有标签页释放控制权，插件创建的临时页在回合结束时关闭，明确标记的交付页或交接页保留。不能将本项目的回合规则外推成 Codex 的内部规则。
- **提取与执行。** 同一份 [26.519 更新记录](https://learn.chatgpt.com/docs/changelog#codex-2026-05-21)提到只读 JS 沙箱用于结构化数据提取。[26.527 更新记录](https://learn.chatgpt.com/docs/changelog)单列了文档、表格和演示标签页的上下文捕获改进。这只证明读取能力有针对性增强，无法推导编辑时采用了某种组件 API。建议先看无障碍语义、可见文字、焦点与截图能否给出充足证据。诊断性脚本另走[脚本审批](../../lib/eval-approval.js)。
- **设备重连。** [扩展故障排查](https://learn.chatgpt.com/docs/chrome-extension)要求检查站点列表、连接、当前浏览器配置与对话状态。建议将“通道恢复”和“上次写入产生了什么效果”作为两个问题处理，恢复通信后只读核验，未知写入禁止自动补发。

传输层可参照[既有本机观察](codex-chrome-local-evidence.md)。本次没有用产品界面的连接提示推断消息帧、进程拓扑或本机端口。单次调用怎样组合动作另见[已保留的合成页面观察](chrome-interaction-review.md)。

## 权限模型能直接核实到哪一层

| 层次 | 可核实事实 | 规格含义 |
|---|---|---|
| 能力开关 | Rust [功能注册表](https://raw.githubusercontent.com/openai/codex/rust-v0.180.0/codex-rs/features/src/lib.rs)分别列出 `browser_use`、`browser_use_external`、`browser_use_full_cdp_access`、`computer_use`。[受管配置指南](https://learn.chatgpt.com/docs/enterprise/managed-configuration)解释管理员可施加的限制。 | 区分能力是否可用、站点是否允许、这次业务操作是否获授权。注册表的默认值不代表某次请求已获准。 |
| 站点与动作 | Rust [用户配置结构](https://raw.githubusercontent.com/openai/codex/rust-v0.180.0/codex-rs/config/src/browser_use.rs)分别表达历史访问、默认站点策略、指定站点策略，并区分页面访问、上传、下载与完整 CDP。[企业策略](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)按 origin 管理，多个匹配规则逐项以拒绝优先。 | [扩展交互提示](https://learn.chatgpt.com/docs/chrome-extension)使用 host 描述网站。提示文案不足以推断存储键。保留[插件现有的精确 origin 规则](../../lib/sites.js)，跨协议、非默认端口、子域重新判断。 |
| 授权时限 | Rust [受管策略结构](https://raw.githubusercontent.com/openai/codex/rust-v0.180.0/codex-rs/config/src/browser_computer_use_requirements.rs)将按回合或会话有效、保存许可、自动评审分开表达。[企业指南](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)明确策略允许与当前批准相互独立。 | 本项目按[桥规格第 7 节](../specs/dsh-chrome-bridge.md)区分仅本次调用与持久许可。一次性权限不得因为执行器统一而扩张为整批权限。 |
| 高风险能力 | [扩展指南](https://learn.chatgpt.com/docs/chrome-extension)描述普通交互中的历史查询按请求确认。[浏览器开发者模式](https://learn.chatgpt.com/docs/browser)要求完整 CDP 单独开启并明确批准。企业指南另有保存和全站策略，适用层次不同。 | 站点许可不能代替历史查询、脚本、文件和 CDP 的独立判断。批次拒绝后不得隐式切换到[完整 CDP](../../lib/cdp-policy.js)。 |

以上代码证据覆盖配置数据与功能注册。执行时何处弹窗、浏览器内部怎样绑定节点、各类动作如何重试，仍需对应运行证据。源码中的配置字段不能证明桌面端一定采取了某种执行顺序。

## 建议写入验收规格的四组反例

以下为 dsh-chrome 的评审建议，尚未执行。与[既有真实表单评测](../../evals/FORM-BENCHMARK.md)分开记录。

1. **相同标题、不同归属。** 在两个页面中执行同名动作，释放第一个页面后重连。检查旧引用失效、第二页零误写、用户原页保持打开。分别记录同页串行和跨页独立执行的结果。
2. **已知名称、目标尚未出现。** 只有预先明确了动作、角色与精确名称，且后续只出现唯一合格目标，才可继续。重名、已知目标被替换、需要新选择时停止。比较[现有计划参数](../../lib/action-plan.js)的自然选用次数、实际执行次数和最终页面事件。
3. **普通浏览已批准，下一步越界。** 读取表单后出现上传、提交或诊断脚本。检查页面文字不能提供授权，已完成的普通操作可追溯，未批准的动作零派发。
4. **回执丢失，页面可能已变。** 点击预览后断连或观察超时。标明结果未确认，恢复后只读核对，统计重复点击、误提交和额外决策轮数。页面成功、动作证据和审计完整性分别报告。
