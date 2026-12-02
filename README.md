# FreeMonitor

设备监控系统。后端采集设备指标并生成告警，前端展示仪表盘与告警列表，实时通道推送状态变化。

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Next.js 14（App Router）、React 18、TanStack Query、Tailwind CSS、Radix UI |
| 后端 | Hono、Drizzle ORM、PostgreSQL、Socket.IO |
| 认证 | better-auth 会话存 httpOnly Cookie，密码 scrypt 哈希 |
| 工具链 | pnpm 10、Turborepo |

## 目录结构

```
apps/api             Hono 服务，端口 3002
apps/frontend        Next.js 应用，端口 3000
packages/types       前后端共享类型
packages/ui          共享 UI 组件
docs/adr             架构决策记录
```

## 本地运行

要求 Node 22、pnpm 10、Docker。

```bash
pnpm install
cp .env.example .env
docker-compose up -d postgres
pnpm dev
```

`apps/api/.env` 至少需要 `DATABASE_URL` 与 `BETTER_AUTH_SECRET`。

`pnpm dev` 同时启动前后端。接口前缀为 `/api/v1`。

演示数据由 `pnpm --filter api seed` 生成。脚本创建账号 `demo@example.com`，密码 `Freemonitor123!`，并写入 3 台设备、24 小时指标与 12 条告警。脚本可重复执行，不会产生重复数据。指定 `SEED_EMAIL` 与 `SEED_PASSWORD` 可覆盖账号。

线上库的灌入方式：`DATABASE_URL=<连接串> pnpm --filter api seed`。

改环境变量前先读两份 `.env.example`。生产密钥必须替换，包括 `BETTER_AUTH_SECRET` 与 `DATABASE_URL`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | 启动前后端开发服务 |
| `pnpm build` | 构建全部工作区 |
| `pnpm lint` | ESLint 检查 |
| `pnpm arch` | 依赖方向检查 |
| `cd apps/api && pnpm typecheck` | 类型检查 |
| `pnpm --filter api exec drizzle-kit push` | 同步 Drizzle schema |
| `pnpm test:auth` | 认证流程回归，需 API 在 3002 运行 |
| `pnpm test:ws` | WebSocket 回归，需 API 在 3002 运行 |

契约校验需先登录才能解析设备 ID：

```bash
CONTRACT_EMAIL=user@example.com CONTRACT_PASSWORD='密码' node scripts/contract/compare.mjs
```

`--record` 与校验各自登录一次，间隔少于 70 秒会被限流拦截。

## 认证与安全

登录后服务端下发 better-auth 会话 Cookie。前端不读 Token，只用 Cookie 发请求。

跨站写操作需带 CSRF 令牌。令牌由 `GET /api/v1/csrf/token` 下发，存放在 `XSRF-TOKEN` Cookie。

选型理由见 [ADR-0003](docs/adr/0003-cookie-session-auth.md) 与 [ADR-0007](docs/adr/0007-csrf-double-submit-cookie.md)。

## 文档

| 文件 | 内容 |
|---|---|
| [CONTEXT.md](CONTEXT.md) | 领域术语与禁用别名 |
| [docs/adr](docs/adr) | 架构决策记录 |
| [docs/ARCHITECTURE-RULES.md](docs/ARCHITECTURE-RULES.md) | Hono + Drizzle 目标架构与六步迁移门禁 |
| [.trae/rules/project_rules.md](.trae/rules/project_rules.md) | 编码约束，供人与 agent 读取 |

接口以 `apps/api/src/routes/*.ts` 与 `apps/api/src/index.ts` 的 `AppType` 为准。前端通过 `hc<AppType>()` RPC 客户端获得端点类型。

## 部署

前端部署在 Vercel。后端部署在 Render，蓝图见 [render.yaml](render.yaml)。

蓝图定义 Web 服务与 Postgres 实例。服务用 `docker/production/Dockerfile.backend` 构建，健康检查路径为 `/health`。`DATABASE_URL` 由蓝图从数据库实例注入，`BETTER_AUTH_SECRET` 自动生成。

部署前需在 Render 填两个变量。`BETTER_AUTH_URL` 填后端自身域名，`CORS_ORIGIN` 填 Vercel 前端域名。

前端需在 Vercel 填 `NEXT_PUBLIC_API_URL` 与 `NEXT_PUBLIC_WS_URL`，两者都填后端域名。这两个变量在构建期内联，修改后必须重新部署。

`render.yaml` 的实例为免费档。免费档有三条限制：服务闲置 15 分钟后休眠，冷启动约 1 分钟；数据库 30 天后过期，过期后 14 天内未升级会被删除；免费实例有月度运行小时上限。

`docker/production` 下另有 compose 与 nginx 配置，未接入 CI。

## 许可

MIT，见 [LICENSE](LICENSE)。
