# FreeMonitor 迁移计划（NestJS → Hono + Drizzle）

> 本文件只在迁移期间有效。迁移完成后删除。
>
> 架构约束见 [ARCHITECTURE-RULES.md](./ARCHITECTURE-RULES.md)。本文只讲做什么、按什么顺序、怎么算做完。

---

## 1. 计划总览

共七步。第 3 步内部拆五个切片。实际合并点十一个。覆盖 43 个 HTTP 端点。

每步一个分支。门禁全绿后合并到 `develop`。门禁不通过就丢弃分支。

**第 0 步 `chore/contract-snapshot`**

起点：`develop` 工作区干净。Postgres 与 Redis 可用。Nest 3001 可访问。

做什么：固化契约快照工具。`scripts/contract/` 四个文件：端点清单、公共库、采集脚本、比对脚本。采集脚本的输出存 `/tmp/contract-snapshots/`，不入库。

完成标准：`node scripts/contract/capture.mjs --port 3001` 输出 `captured 43/43`。`node scripts/contract/compare.mjs --a 3001 --b 3001` 输出 `43/43`。

从第 3a 步起，每个切片的退出判据追加一条：`node scripts/contract/compare.mjs --b 3002 --only <本切片端点名>` 输出 `n/n`。已迁移端点在 3002 上的状态码与归一化响应体必须与 3001 完全一致。

**第 1 步 `feat/hono-skeleton`**

起点：`develop` 工作区干净。
做什么：新建 `apps/api`。Drizzle 只映射 Device 表。只实现 `GET /devices`。
完成标准：`tsc --noEmit` 退出码 0。`/health` 返回 `{"status":"ok"}`。用 NestJS 签发的 cookie 从 3002 读出真实设备列表。NestJS 3001 接口仍返回 200。

**第 2 步 `feat/drizzle-schema`**

起点：第 1 步已合并。
做什么：补齐 Metric、MetricHistory、Alert、User、DeviceGroup、RefreshToken 与 6 个枚举。约束照搬 Prisma。
完成标准：两套 ORM 读同一行，逐字段值相同。比对脚本用完删除，不入库。

**第 3a 步 `feat/device-read`**

起点：schema 全量就位。
做什么：迁移 `GET /devices`、`GET /devices/cursor`、`GET /devices/:id`。
完成标准：URL、入参、出参不变。前端一行不改，页面照常。Nest 对应三个方法已删。

**第 3b 步 `feat/device-write`**

起点：只读切片已合并。
做什么：迁移 `POST /devices`、`PATCH /devices/:id`、`DELETE /devices/:id`。修正先查后写的竞态。
完成标准：同一设备名并发创建只成功一次。Nest 对应方法已删。

**第 3c 步 `feat/metric`**

起点：写切片已合并。
做什么：迁移 `POST /devices/:id/metrics`、`GET /devices/metrics/list`、`GET /devices/metrics/cursor`。
完成标准：写入后 `lastSeen` 与设备状态正确。Nest 对应方法已删。

**第 3d 步 `feat/alert`**

起点：指标切片已合并。
做什么：迁移 7 个告警端点。
完成标准：分页、统计、确认、解决四种行为全部复现。Nest 对应方法已删。

**第 3e 步 `feat/ws`**

起点：告警切片已合并。
做什么：迁移全部 WebSocket 事件。拆掉 `forwardRef` 的双向依赖。
完成标准：`madge --circular` 结果为空。实时推送照常。`forwardRef` 与 Symbol 令牌消失。

**第 4 步 `feat/better-auth`**

起点：全部 HTTP 与 WS 已在新栈。
做什么：建 user、session、account、verification 四表。写 `auth/adapter.ts`。bcrypt 哈希按登录逐条升级为 scrypt。
完成标准：迁移前创建的账号用原密码登录成功。WS 握手用新 session cookie 通过。JWT 与黑名单代码已删。

**第 5 步 `feat/hono-rpc-client`**

起点：认证已切换。
做什么：前端引入 `hc<AppType>()`。
完成标准：手写 API 层文件消失。前端 `tsc` 通过。

**第 6 步 `feat/remove-nest`**

起点：前端已改用 RPC 客户端。
做什么：删除 `apps/backend/` 与 12 个依赖。改 Railway、Dockerfile、CI 指向 `apps/api`。
完成标准：CI 全绿。线上接口回归通过。`node_modules` 体积小于迁移前。

---

## 2. 通用规则

1. 本步不许新增业务功能。唯一目标是把已有行为搬到新位置。
2. 进入下一步前，`git status --short` 必须为空。
3. 判据不通过就停手。不许修改判据来让它通过。
4. 找不到可执行判据的动作，不算完成。
5. 本步范围外的路径，`git diff` 必须为空。
6. 切片之间不许并行。上一片合并后才开下一片。

第 3 条是本节的核心。判据一旦可以随情况调整，门禁就失效了。

---

## 3. 第 1 步的门禁（其余各步照此格式写）

进入条件：

```bash
git status --short
git rev-parse --abbrev-ref HEAD
```

第一条输出必须为空。第二条必须为 `develop`。

动作边界：只许新建 `apps/api/`。`apps/backend/**` 与 `apps/frontend/**` 的 diff 必须为空。

退出判据：

| # | 命令 | 期望 |
|---|---|---|
| 1 | `pnpm --filter api typecheck` | 退出码 0 |
| 2 | `curl -s localhost:3002/health` | `{"status":"ok"}` |
| 3 | `curl -s -b <Nest 的 cookie> localhost:3002/api/v1/devices` | 返回设备列表 |
| 4 | `curl -s -o /dev/null -w '%{http_code}' localhost:3001/api/v1/devices` | `200` |
| 5 | `grep -rn "console\." apps/api/src/` | 为空 |
| 6 | `grep -rnE '^\s*(//\|/\*)' apps/api/src/` | 为空 |
| 7 | `git diff --stat apps/backend apps/frontend` | 为空 |

第 3 条是决定性判据。它证明新进程读的是同一份数据，不是模拟值。该条不通过，第 2 步不许开始。

本步禁止：

- import `@nestjs/*` 与 `@prisma/client`。
- 接入 better-auth。该工作在计划总览的第 4 步。
- 创建 `jobs/` 与 `auth/`。用不到就不建。
- 修改前端任何一行。

---

## 4. 切片顺序的理由

1. 只读切片先验证 schema 与查询。风险最低。
2. 写切片顺手修掉先查后写的竞态。
3. ws 切片要拆双向依赖。风险最高，放最后。

---

## 5. 各步文件清单

### 第 0 步

新增：

```text
scripts/contract/endpoints.mjs  43 个端点清单，写端点用空 body 与不存在的 id，零数据变更
scripts/contract/lib.mjs        请求、易变字段剥离、归一化、类型形态比对
scripts/contract/capture.mjs    采集单端口快照到 /tmp/contract-snapshots/
scripts/contract/compare.mjs    双端口比对，支持 --only 过滤，差异退出码 1
```

快照比对的归一化规则：剥离子树里的 `timestamp`、`traceId`、`executionTime`、`requestTime`、`durationMs`、`responseTime`、`latencyMs`、`time` 八个易变键；对象键排序后整值比对。dev 用户接口与 csrf-token 的值每次请求都变，只比字段类型形态（`shapeOnly`）。

### 第 1 步

新增：

```text
apps/api/package.json              依赖 hono、@hono/node-server、drizzle-orm、postgres、zod
apps/api/tsconfig.json             strict 必须开启，供第 5 步 RPC 类型推导
apps/api/src/index.ts              中间件顺序、路由挂载、onError
apps/api/src/routes/device.ts      仅 GET /devices
apps/api/src/services/device.ts    仅 listDevices
apps/api/src/db/index.ts           Drizzle client
apps/api/src/db/schema.ts          仅 Device 表
apps/api/src/lib/logger.ts         JSON 输出，带 traceId
apps/api/src/lib/errors.ts         BusinessError 与统一错误体
apps/api/src/lib/schemas/device.ts 列表查询的 zod schema
```

修改文件：无。`pnpm-workspace.yaml` 已用 `apps/**` 通配。`turbo.json` 无需改动。

本步只建一张表。Device 之外的 6 个模型留到第 2 步。目的是最快验证"新栈能读同一份数据"。

### 第 2 步

修改 `apps/api/src/db/schema.ts`，补齐 Metric、MetricHistory、Alert、User、DeviceGroup、RefreshToken 与 6 个枚举。

新增 `apps/api/drizzle.config.ts`。

约束照搬 `apps/backend/prisma/schema.prisma`：唯一索引、外键、默认值、`@@index` 全部保留。不许在这一步"顺手设计得更合理"。

字段比对用一次性脚本 `apps/api/src/db/compare-fields.ts`。逐表逐字段比对两栈读出的值。脚本跑通后删除，不入库。

### 第 3 步

分五个分支。每片迁完必须删除对应的 Nest 代码，否则会出现两份实现。

| 分支 | 迁移端点 | 比对过滤名 |
|---|---|---|
| `feat/device-read` | `GET /devices`、`GET /devices/cursor`、`GET /devices/:id` | `devices-list,devices-cursor,devices-detail` |
| `feat/device-write` | `POST /devices`、`PATCH /devices/:id`、`DELETE /devices/:id` | `devices-create-invalid,devices-update-invalid,devices-delete-missing` |
| `feat/metric` | `POST /devices/:id/metrics`、`GET /devices/metrics/list`、`GET /devices/metrics/cursor` | `metrics-create-invalid,metrics-list,metrics-cursor` |
| `feat/alert` | 7 个告警端点 | `alerts-list,alerts-cursor,alerts-recent,alerts-acknowledge-invalid,alerts-acknowledge-bulk-invalid,alerts-resolve-invalid,alerts-resolve-bulk-invalid` |
| `feat/ws` | `websocket.gateway.ts` 的全部事件 | 无 HTTP 判据，判据是 `madge --circular` 与 WS 手工回归 |

### 第 4 步

新增：

```text
apps/api/src/auth/adapter.ts      唯一 import better-auth 的文件
apps/api/src/db/schema.ts         增加 user、session、account、verification 四张表
```

删除：JWT 策略、`RefreshToken` 表与相关服务、令牌黑名单服务、双提交 CSRF 实现。

关键风险：现有密码哈希是 bcrypt，better-auth 用 scrypt。账号不能直接切换。做法是在登录钩子里判断：bcrypt 校验通过后，用 scrypt 重算并覆盖。一次登录完成一条升级。

### 第 5 步

新增 `apps/frontend/src/lib/rpc.ts`，内容只有 `hc<AppType>()`。

删除手写的 API 层：`deviceApi.ts` 及同类文件。React Query 的 hooks 保持不变。

### 第 6 步

删除 `apps/backend/` 整个目录。

删除依赖：`@nestjs/*`、`prisma`、`@prisma/client`、`passport*`、`bcrypt`、`redis`、`ioredis`、`bull`、`class-validator`、`class-transformer`。

修改部署配置：Railway、Dockerfile、CI 全部指向 `apps/api`。

---

## 6. 先跑通，再叠逻辑

新增文件后不直接写完整实现。先让最小形态跑通，再往上叠。

按层冒烟，不按文件冒烟。

| 层 | 最小形态 | 验证方式 |
|---|---|---|
| 包骨架 | `package.json` 与 `tsconfig.json`，`src` 为空 | `pnpm install` 成功；`tsc --noEmit` 退出码 0 |
| 进程 | `index.ts` 只有一个 `/health` 返回常量 | `curl localhost:3002/health` 有响应 |
| 数据连接 | `db/index.ts` 只执行 `select 1` | 命令输出 `1` |
| 表映射 | `schema.ts` 只建一张表 | 对该表 `count(*)` 成功返回 |
| 业务 | `services/` 只返回一条真实记录 | 打印出该记录的字段 |
| 入口 | `routes/` 接上该 service | `curl` 拿到真实数据 |

每层跑通才写下层。跑不通就停，不许先写完再一起调。

理由：这一层防的是环境装配问题，不是逻辑错误。ESM 解析、驱动连接、端口占用、workspace 链接，这四类问题混进完整实现后，排查成本高一个量级。

反向条款：同一层内的多个文件可以一起写。不要求每个文件单独冒烟。

第 1 步必须按本节的顺序执行。第 1 步建的是整条链路的骨架，后面五步都踩在它上面。

---

## 7. 判据的写法要求

1. 判据必须是命令，或可观察的 HTTP 响应。
2. 禁止用「结构合理」「逻辑正确」作判据。
3. 每条判据写清期望值。
4. 涉及数据的判据，期望值取自迁移前的真实响应。
