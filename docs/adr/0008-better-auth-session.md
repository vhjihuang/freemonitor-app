# 认证采用 better-auth 会话

认证由自研 JWT 双令牌迁移到 better-auth 会话。会话凭据存 httpOnly Cookie，会话记录落 `session` 表，密码哈希由 better-auth 默认实现负责，算法为 scrypt。

迁移中做了三点适配：

1. `apps/api/src/auth/adapter.ts` 是全仓唯一引入 better-auth 的文件。scrypt 哈希与校验在此封装。
2. bcrypt 存量密码在登录时逐条升级：登录前从 `users` 表桥接账号到 better-auth 表，登录成功后把 `account.password` 重写为 scrypt。
3. WebSocket 握手从 session Cookie 取身份。production 拒绝无 Cookie 连接，development 保留回退用户。

旧实现已随 `apps/backend` 删除。前端通过 RPC 客户端携带 Cookie 调用 `/api/v1/auth/*`。

后果：refresh 端点语义变为会话续期，返回剩余有效期。密码重置令牌保留在 `users` 表，重置后同步更新 `account.password`。

**考虑过的方案**

- 保留自研双令牌：迁移量小，但刷新令牌轮换逻辑需长期自维护。
- 引入 NextAuth：与 Hono 后端集成需要额外适配层，认证落在前端框架侧。
- 引入 Lucia：无内置账号桥接与中间件生态，迁移脚本需全量自写。

**实现位置**：`apps/api/src/auth/adapter.ts`、`apps/api/src/services/auth.ts`、`apps/api/src/routes/auth.ts`。本文件取代 [ADR-0005](0005-bcrypt-over-argon2.md)（已删除）中 bcrypt 存量决策，会话存储模型承接 [ADR-0003](0003-cookie-session-auth.md)。
