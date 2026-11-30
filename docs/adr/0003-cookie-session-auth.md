# 认证令牌存 httpOnly Cookie

认证凭据放在 httpOnly Cookie 中，前端不读取令牌。会话记录落库，记录签发时间、过期时间、IP、客户端标识，可列出并单独撤销。

Cookie 属性由 better-auth 默认配置管理，见 `apps/api/src/auth/adapter.ts`。会话模型见 `apps/api/src/db/schema.ts` 的 `user`、`session`、`account` 表。

后果：脚本注入无法窃取令牌。跨站请求自带 Cookie，必须另加 CSRF 防护，见 ADR-0007。

**考虑过的方案**

- 令牌存浏览器本地存储：前端取用方便，但脚本注入可直接窃取。
- 只发短期访问令牌，不落库刷新令牌：无法主动踢出会话。

**迁移后状态**：会话存储由 better-auth session 表承接，见 [ADR-0008](0008-better-auth-session.md) 与 [ARCHITECTURE-RULES 1.6 节](../ARCHITECTURE-RULES.md)。旧实现已随 `apps/backend` 删除，本文件保留决策理由。
