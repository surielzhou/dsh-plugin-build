# 三款 DSH 协作工具如何实现多人接力开发

Type: research
Status: resolved
Blocked by: 10

## Question

深入阅读 dsh-team-hub、GatherThread、Relay 的公开源码与测试，追踪任务发起、执行授权、共享数据、离线恢复和交付验收。三者各自解决了什么问题？哪些机制值得借鉴，哪些代价不能忽略？dsh-team 能以什么可复现的结果体现差异？

固定上游提交。区分源码所示、上游测试覆盖、需实测假设。保持票 05–08 开放，不安装第三方服务或改动 DSH 配置。

## Answer

2027-01-02 完成[横向比较与交接示例](../../../docs/research/14-architecture-comparison.md)。三种实现的一次成功操作，分别可能代表请求送达、运行结果获接收、责任转移。它们各自都需要额外证据才能确认另一人在本机测过当前版本。

- [dsh-team-hub · 64e40ad](../../../docs/research/11-dsh-team-hub-source.md) 通过网关共用 DSH Web。借鉴在返回结果与推送前复核权限，并明确区分接受消息与完成执行。
- [GatherThread · 404d14e](../../../docs/research/12-gatherthread-source.md) 分开治理共享会话、执行授权和代码交付。借鉴按尝试编号核对结果，另等旧执行退出回执。
- [Relay · 6072a84](../../../docs/research/13-relay-source.md) 把任务和确认留在 Issue，私人投递留在本地。另有项目 Runner 可自动修复与发起复核。借鉴接手确认、回原会话、分步处理写入结果。

建议先比较普通 PR 评论、人工模板与 DSH 辅助复测。让接收人核对实际检出版本和环境，旧报告只作历史，转交实现另行确认。需要自动仲裁争抢或拒收迟到写入时，再验证独立服务和平台门禁。没有运行第三方代码或双机实验，票 05–08 仍开放。
