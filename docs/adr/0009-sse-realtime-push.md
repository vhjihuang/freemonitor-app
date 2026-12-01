# 实时推送改用 SSE

指标与告警都是单向推送。现有 socket.io 通道提供双向能力。客户端只使用推送方向。本决策把实时通道改为两个 SSE 端点。

新端点有两个。指标端点为 `GET /api/v1/devices/:deviceId/metrics/stream`。告警端点为 `GET /api/v1/alerts/stream`。

两者都用 session Cookie 鉴权。连接建立即订阅。连接断开即退订。服务端按连接数决定指标采集的启停。

服务端代码改在 `apps/api/src/ws/` 下的模块。沿用 `hasActiveMetricsSubscribers` 的判定。客户端以 `EventSource` 替代 `lib/websocket.ts` 及其 5 个模块。

事件有 `event`、`data`、`id` 三个字段。`data` 是 JSON。`id` 取时间戳。服务端每 15 秒发一个 SSE 注释帧作心跳。重连由浏览器负责，服务端下发 `retry: 3000`。不实现 `Last-Event-ID` 补发。

后果：删除六个 socket.io 事件。删除 socket.io 依赖与房间机制。断线期间的采样点不补发，图表出现缺口。代理需关闭缓冲，响应头加 `X-Accel-Buffering: no`。契约基线新增两个端点，需要重录。ADR 0008 第 9 条需要同步修订。

后果：`sendDeviceMetrics` 与 `sendAlertTrigger` 失去通道。当前仅 `websocket.test.ts` 引用这两个方法，删除时同步删除对应用例。

**考虑过的方案**

- 保留 socket.io：双向能力完整。代价是 40 KB 级客户端依赖。房间、心跳、重连三套机制只用到一个方向。
- SSE 加 HTTP 控制指令：粒度更细。代价是客户端与服务端状态要对账。
- 轮询：实现最简。延迟与请求量随设备数线性增长。
- WebTransport：浏览器与部署环境支持不足。
