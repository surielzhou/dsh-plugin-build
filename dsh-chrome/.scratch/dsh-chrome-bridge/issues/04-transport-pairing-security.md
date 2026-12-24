# 本地桥传输、配对与安全

Type: grilling
Status: claimed
Blocked by: 02

## Question

基于 [自研 Chrome 扩展与本地桥方案调研](02-chrome-extension-bridge-options.md) 的结论，确定扩展 ↔ 本机桥的传输与安全握手：

- 用 native messaging host 还是 loopback WebSocket/HTTP（还是混合）？端口怎么选、只绑 loopback、启动顺序、谁先启动谁？
- 扩展与桥怎么配对与认证：配对码、token 生成/存储/过期/撤销、Origin/Host 校验、防本机其他进程/网页冒充；用户如何重新配对或卸载？
- 多 Chrome profile、多窗口、Chrome 重启、MV3 service worker 休眠、桥重启/DSH 重启后的连接恢复与状态展示（不做 @ 提及/管理 UI 时，最小可观测状态是什么）。
- 明确必须写进 spec 的握手协议、状态码/错误语义、网络边界与安装/升级步骤。

请给出推荐方案并让用户确认。
