# 跨进程协作最小验证实验

Type: task
Status: open
Blocked by: 05, 06, 07, 09

## Question

在进入 `Spec`/`Building` 前，设计最小原型验证最高风险假设：两个独立 DSH 进程（或两个用户）围绕一个工作项完成「发现 → 认领 → 进展/消息 → 交付引用 → 审核/关闭」，并验证重复投递、进程崩溃/重启、租约过期、越权访问与 prompt injection。列出实验边界、需要的 bundle 接口、可观测证据与通过门槛。
