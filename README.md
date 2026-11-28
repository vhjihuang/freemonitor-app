# FreeMonitor

设备监控系统。后端采集设备指标并生成告警，前端展示仪表盘与告警列表，实时通道推送状态变化。

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Next.js 14（App Router）、React 18、TanStack Query、Tailwind CSS、Radix UI |
| 后端 | NestJS 10、Prisma 6、PostgreSQL、Redis、Bull、Socket.IO |
| 认证 | JWT 存 httpOnly Cookie、刷新令牌入库、CSRF 双提交 |
| 工具链 | pnpm 10、Turborepo、Jest、Pact |

## 目录结构

```
apps/backend         NestJS 服务，端口 3001
apps/frontend        Next.js 应用，端口 3000
packages/types       前后端共享类型
packages/ui          共享 UI 组件
docs/adr             架构决策记录
```

## 本地运行

要求 Node 20 至 22、pnpm 10、Docker。

```bash
pnpm install
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env
docker-compose up -d postgres redis
pnpm --filter backend prisma:migrate
pnpm dev
```

`pnpm dev` 同时启动前后端。接口前缀为 `/api/v1`。

改环境变量前先读两份 `.env.example`。生产密钥必须替换，包括 `JWT_SECRET` 与 `CSRF_SECRET`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 启动前后端开发服务 |
| `pnpm build` | 构建全部工作区 |
| `pnpm lint` | ESLint 检查 |
| `pnpm --filter backend test` | 后端单元测试 |
| `pnpm --filter backend test:pact` | 契约测试 |
| `pnpm --filter backend typecheck` | 类型检查 |
| `pnpm --filter backend prisma:studio` | 查看数据库 |

## 认证与安全

登录后服务端下发 httpOnly Cookie。前端不读 Token，只用 Cookie 发请求。

跨站写操作需带 CSRF 令牌。令牌由 `GET /api/v1/csrf/token` 下发，存放在 `XSRF-TOKEN` Cookie。

选型理由见 [ADR-0003](docs/adr/0003-cookie-session-auth.md) 与 [ADR-0007](docs/adr/0007-csrf-double-submit-cookie.md)。

## 文档

| 文件 | 内容 |
|---|---|
| [CONTEXT.md](CONTEXT.md) | 领域术语与禁用别名 |
| [docs/adr](docs/adr) | 架构决策记录 |
| [docs/ARCHITECTURE-RULES.md](docs/ARCHITECTURE-RULES.md) | Hono + Drizzle 目标架构与六步迁移门禁 |
| [.trae/rules/project_rules.md](.trae/rules/project_rules.md) | 编码约束，供人与 agent 读取 |

接口以 `apps/backend/src/**/*.controller.ts` 为准。`@nestjs/swagger` 已安装，但未挂载 OpenAPI 端点。

## 部署

后端部署在 Railway，构建与启动见 `railway.json`。前端部署在 Vercel，配置见 `apps/frontend/vercel.json`。

`docker/production` 下有 Dockerfile、compose 与 nginx 配置。该目录未接入 CI，未经部署验证。

## 已知问题

- 健康检查控制器自带 `api/v1` 路径，与全局前缀叠加，实际路径重复。
- OpenAPI 端点未挂载，接口文档需从控制器代码读取。

## 许可

MIT，见 [LICENSE](LICENSE)。
