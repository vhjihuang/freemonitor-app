# 认证令牌存 httpOnly Cookie，刷新令牌入库

访问令牌与刷新令牌都放在 httpOnly Cookie 中，前端不读取令牌。刷新令牌落库，记录签发时间、过期时间、IP、客户端标识与撤销标记，可列出并单独撤销。

Cookie 属性见 `apps/backend/src/common/services/cookie-manager.service.ts` 第 13 行至第 21 行。令牌模型见 `apps/backend/prisma/schema.prisma` 第 126 行至第 144 行。

后果：脚本注入无法窃取令牌。跨站请求自带 Cookie，必须另加 CSRF 防护，见 ADR-0007。

**考虑过的方案**

- 令牌存浏览器本地存储：前端取用方便，但脚本注入可直接窃取。
- 只发短期访问令牌，不落库刷新令牌：无法主动踢出会话。

**迁移后状态**：会话存储由 better-auth session 表承接，见 [ARCHITECTURE-RULES 1.6 节](../ARCHITECTURE-RULES.md) 与第 13 节第 4 步。本文件记录当前实现，迁移完成后失效。
