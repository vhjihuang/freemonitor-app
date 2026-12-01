# 实时推送改用 SSE

指标与告警都是单向推送。现有 socket.io 提供双向能力。客户端只用推送方向。本决策改为两个 SSE 端点。

端点有两个：`GET /api/v1/metrics/stream` 与 `GET /api/v1/alerts/stream`。路径不带设备号。指标取自 API 主机自身采样，设备号由 `METRICS_DEVICE_ID` 指定。publisher 全局广播，按设备分流没有意义。

两个端点都用 session Cookie 鉴权。连接建立即订阅。连接断开即退订。服务端按连接数启停采集，沿用 `hasActiveMetricsSubscribers` 的判定。

事件有 `event`、`data`、`id` 三个字段。`data` 是 JSON。`id` 取时间戳。服务端每 15 秒发一个 SSE 注释帧作心跳。服务端下发 `retry: 3000`。不实现 `Last-Event-ID` 补发。

重连由浏览器负责。EventSource 读不到状态码。客户端在 error 事件后调用一次 `getSession()`。会话有效就等待自动重连。会话失效就关闭连接并跳转登录。

后果：删除六个 socket.io 事件。删除 socket.io 依赖与房间机制。断线期间的采样点不补发，图表出现缺口。代理需关闭缓冲，响应头加 `X-Accel-Buffering: no`。SSE 必须直连后端，不得经 Next rewrite 代理。契约脚本需新增流式断言，覆盖状态码、`content-type` 与首帧。jsdom 没有 EventSource，单测需自建 mock。ADR 0008 第 9 条需同步修订。

后果：`sendDeviceMetrics` 与 `sendAlertTrigger` 失去通道。当前仅 `websocket.test.ts` 引用。删除时同步删掉对应用例。

**考虑过的方案**

- 保留 socket.io：双向能力完整。代价是 40 KB 级客户端依赖。房间、心跳、重连三套机制只用到一个方向。
- fetch 加 ReadableStream：能读状态码，重连自己写。代价是退避与重试状态全部自己维护。
- SSE 加 HTTP 控制指令：粒度更细。代价是客户端与服务端状态要对账。连接即订阅的方案不需要这份状态。
- 轮询：实现最简。延迟与请求量随设备数线性增长。
- WebTransport：浏览器与部署环境支持不足。
