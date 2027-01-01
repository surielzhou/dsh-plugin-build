# dsh-chrome 浏览器操作架构与模块边界

## Destination

给出一份能逐项评审、能据此安排开发的[操作架构规格草案](architecture.md)。用同一套规则解释从任务意图到页面结果的全过程，列清模块所有权、现有调用的迁移方式、故障和验收。先定规格，运行代码和合并另行安排。

## Notes

- 2027-01-01 用户已确认。模型决定业务目标、操作顺序与停止点。插件处理已确定的交互细节，按浏览器通用语义设计，组件与站点用于验收。模型一次可以规划一批操作，出现业务选择时交回模型。
- 保留九个工具和既有合法调用，先统一单步与批次的内部执行，凭评测决定后续是否收敛。后出现的目标必须已指定动作、精确角色和名称，并能唯一核实。日常操作用受约束的计划，通用脚本维持独立高风险审批。
- 用户要求兼容未逐个适配的三方控件，避免遇到虚拟编辑器就转向脚本。[隔离对照](../../evals/experiments/control-capabilities/README.md)验证了通用输入路径和全文误判反例。[操作能力草案](architecture.md#54-陌生控件的操作能力)提出按请求范围、实际输入节点和验证对象来判断。具体执行条件待评审。
- 以 [Chrome 桥规格](../../docs/specs/dsh-chrome-bridge.md)、[同页控件的批次范围](../dsh-chrome-evaluation/issues/10-batch-execution.md) 和 [dsh 复测](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8255911871) 为起点。保留已有桥、安全和归属约束。评估历史仍由[评估地图](../dsh-chrome-evaluation/map.md)维护。
- 遵循 dsh-doc、Wayfinder、grilling 和 domain-modeling。按插件约定用同目录 issues 中的 Type、Status、Blocked by 和 Assignee 跟踪。先查未认领且依赖已完成的票，每轮最多解决一张非调研票。调研分支只读引用，不合并。定稿才移入 docs/specs。

## Decisions so far

- [Codex 官方能核实哪些浏览器能力与权限边界](issues/01-codex-surfaces.md) · 区分浏览器通道、页面归属、站点和具体动作权限。
- [Codex 在本机如何表达、组合和核验浏览器动作](issues/02-codex-actions.md) · Chrome 上四个合成样本核实操作组合、增量读回和部分完成后的单步恢复。

## Not yet specified

- [没有源码视图的对照](../../evals/experiments/no-source-verification/README.md)已验证两种编辑器的局部操作。待评审[哪些证据允许下一步执行](architecture.md#后续步骤能依赖哪些结果)，尤其是局部选区可由 Host 独立核实的条件和需要模型读图的边界。
- [同页实测](../../evals/experiments/codex-controls/README.md)证明手动组合浏览器动作能操作无公开入口的编辑器。真实站点中完整视图与编辑目标的关联、本次选区对应的版本、能否安全处理内存粘贴仍需验证。
- 需要观测更多真实误判后才能确定的等待预算、局部读取范围与大页面截断策略的具体参数。
- 哪些站点能提供可独立核实的全文或跨视图身份，需在后续真实任务中采样。合成页上的结果不保证线上组件行为。

## Out of scope

- 本轮不改插件、跑分器、权限设置或用户配置，不安装扩展、不合并 PR。不从受限计划放开任意脚本，不复刻未公开的 Codex 内部实现。
