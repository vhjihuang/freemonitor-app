# 跨站请求防护采用双提交 Cookie

因认证令牌放在 Cookie 中，写操作需要额外证明请求来源。服务端下发 CSRF 令牌，前端读取后随请求头回传，服务端比对 Cookie 与请求头。

令牌下发改由 `apps/backend/src/common/csrf.controller.ts` 处理，校验由 `apps/backend/src/common/middleware/csrf.middleware.ts` 完成。认证 Cookie 为 httpOnly 且同站严格，令牌 Cookie 可被脚本读取，有效期 1 小时。

后果：令牌 Cookie 必须允许脚本读取，这是双提交方案的固有代价。同站严格策略已挡住大部分跨站请求，令牌用来覆盖剩余场景。

**考虑过的方案**

- 只依赖同站 Cookie 策略：实现最简单，但跨子域与旧浏览器场景存在缺口。
- 记录来源域名白名单：可配置，容易漏配，出错后表现为随机失败。
