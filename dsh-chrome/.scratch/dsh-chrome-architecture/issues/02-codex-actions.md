# Codex 在本机如何表达、组合和核验浏览器动作

Type: research
Status: resolved
Blocked by: —
Assignee: Codex · codex-chrome-actions
Research branch: `research/codex-chrome-actions`

## Question

对照本机安装的第一方接口资料、可读客户端源码与已保留的合成场景证据，查明观察、定位、编辑、等待、组合、异常和标签页生命周期的可核实契约。逐项说明证据等级、版本、与旧资料的差异及黑箱边界，不外推服务端实现。

## Answer

[本机接口清单和合成页面记录](https://github.com/surielzhou/dsh-plugin-build/blob/ffa9a6f7b088c1cd2cce5e85d9a50447adaa05b3/dsh-chrome/docs/research/codex-chrome-actions.md)核对了安装包 `26.1218.102019`、可见工具以及 Chrome 扩展实测。观察、定位、执行可以在客户端一次串联。四个样本最终通过页面判定，其中混合表单第三步按标签查找失败，只补未完成的选择。局部替换产生六个输入事件，最终值和过程都符合判定器。预先知道按钮角色时能在一次调用内展开、点击延迟目标和核验，不能据此推断真实模型选用率、内部 RPC 数或事务语义。
