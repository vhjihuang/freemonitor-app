# FreeMonitor 架构规约（Hono + Drizzle）

**状态：目标架构，迁移未开始。** 当前实现仍为 NestJS + Prisma，代码在 `apps/`。六步迁移计划、分支与门禁见第 13 节。

> 本文档用于约束人类开发者与 AI Coding Agent 的代码实现。
>
> 核心目标：保持架构简单、依赖方向明确、业务逻辑可复用、代码可测试、问题可定位。
>
> 不为了架构完整性增加不必要的抽象。任何新增层级、依赖或复杂机制，都必须有明确的业务理由。

---

## 0. 核心原则：依赖单向流动

项目采用轻量分层架构。

```text
                 index.ts
              (Composition Root)
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
      routes/       ws/         jobs/
        │            │            │
        └─────┬──────┘            │
              ▼                   │
           auth/  (横切豁免层)      │
              │                   │
              └─────────┬─────────┘
                        ▼
                    services/
                        │
                        ▼
                       db/
```

依赖规则：

| 模块 | 允许依赖 | 禁止依赖 |
|---|---|---|
| `index.ts` | routes、ws、jobs、auth、services、db、基础设施实现 | 无 |
| `routes` | services、auth、共享 Schema、基础工具 | ws、jobs、db |
| `ws` | services、auth、共享 Schema、基础工具 | routes、jobs、db |
| `jobs` | services、基础工具 | routes、ws、db |
| `auth` | db、services、better-auth 适配文件 | routes、ws、jobs |
| `services` | db、共享类型、基础工具 | routes、ws、jobs、auth、Hono |
| `db` | Drizzle、数据库驱动、共享基础类型 | routes、services、ws、jobs、auth |

基本要求：

1. 业务逻辑只能存在于 services。
2. HTTP、WebSocket、定时任务只是业务能力的不同入口。
3. 模块之间不允许出现循环依赖。
4. `index.ts` 是唯一的应用装配入口。
5. 不允许通过反向 import 解决模块之间的通信问题。

### 0.1 `auth/` 是唯一的横切豁免层

认证要在 HTTP 与 WebSocket 两个入口都生效，因此单独成层。

允许的边只有三条：`routes → auth`、`ws → auth`、`auth → services`。

`services` 不许 import `auth`。Service 只接收 `userId` 参数，不判断"谁登录了"。

理由：认证是入口关注点。放进 services，WS 与定时任务都被迫引入 Cookie 概念。

`auth` 到 `services` 的边用于认证后的业务副作用，例如首次登录初始化默认设备。该边单向，不允许反向。

**注意：** 本项目采用允许 Service 直接依赖 Drizzle 的轻量分层架构，并非严格的 Clean Architecture。不为满足架构形式而引入额外的 Repository 抽象。

---

## 1. 模块职责

### 1.1 routes/

负责 HTTP 交互。

允许：

- 读取 Hono Context。
- 获取请求参数、请求体、身份认证信息。
- 使用 Zod Schema 校验 HTTP 输入。
- 调用 services。
- 返回 HTTP Response。
- 将业务结果转换为 HTTP 状态码。

禁止：

- 直接操作数据库。
- 编写业务规则。
- 在 Handler 中实现业务事务。
- 将 HTTP Context 传递给 Service。
- 在各个 Handler 中重复实现全局错误处理。

所有路由挂在 `/api/v1/` 前缀下。版本号由 `index.ts` 的 `app.route()` 挂载路径决定。

### 1.2 services/

负责业务逻辑，是系统的业务核心。

允许：

- 实现业务规则。
- 编排多个数据库操作。
- 管理必要的事务。
- 调用其他业务 Service，但不得形成循环依赖。
- 调用通过参数传入的外部能力。
- 返回业务结果或抛出明确的业务错误。

禁止：

- import Hono。
- 使用 Hono Context。
- 返回 HTTP Response。
- 直接依赖 WebSocket Gateway。
- 直接处理 HTTP 状态码。
- 依赖 routes 层的实现。
- 依赖 `auth/`。

Service 必须能够被 HTTP、WebSocket、定时任务等不同入口复用。

### 1.3 db/

负责数据库访问与数据结构定义。

允许：

- Drizzle Schema 定义。
- 数据库客户端初始化。
- 数据库查询与写入。
- 数据库约束定义。
- 数据库事务执行。
- 必要的数据访问辅助函数。

禁止：

- 编写业务规则。
- 判断用户是否有权操作某个业务对象。
- 依赖 Service。
- 处理 HTTP、WebSocket 或定时任务请求。

业务查询可以由 Service 直接调用 Drizzle，也可以在 db 层封装为可复用的数据访问函数。不要求所有查询都必须经过 Repository。

### 1.4 ws/

负责 WebSocket 连接与消息传输。

允许：

- 连接建立与断开。
- 连接状态管理。
- 消息接收与发送。
- WebSocket 消息格式校验。
- 调用 Service 处理业务。
- 将业务事件转换成 WebSocket 消息。

禁止：

- 直接实现业务规则。
- 直接操作数据库。
- 将 WebSocket Context 传入 Service。
- 复制 Service 中已有的业务逻辑。

### 1.5 jobs/

负责定时触发的入口。

允许：

- 定义触发周期。
- 调用 services。
- 记录执行结果与耗时。

禁止：

- 编写业务规则。
- 直接操作数据库。
- 与 routes、ws 互相依赖。

当前项目中 3 处 `@Cron` 迁移后放这里。触发周期写在 `jobs/`，业务判断留在 `services/`。

### 1.6 auth/

负责认证适配，是 better-auth 的唯一落点。

允许：

- 初始化 better-auth 实例。
- 定义 HTTP 中间件与 WS 握手校验。
- 提供 `getSession` 供两个入口读取当前用户。
- 调用 services 执行认证后的业务副作用。

禁止：

- 依赖 routes、ws、jobs。
- 承载设备、指标、告警的业务规则。
- 让 better-auth 的类型泄漏到本目录以外的文件。

持久化要求：会话凭据只存 `httpOnly` Cookie。禁止把凭据写入 `localStorage`。

密码哈希由 better-auth 默认实现负责，算法为 scrypt。项目不替换该实现，也不引入 `argon2`。

---

## 2. 循环依赖与模块通信

禁止模块之间出现循环依赖。

特别禁止使用以下方式掩盖循环依赖：

- NestJS `forwardRef`。
- 双向 import。
- 全局注册表。
- 通过动态 import 绕过依赖关系。

如果两个模块需要相互通信，应优先考虑：

1. 将共同业务能力提取到独立的 Service。
2. 使用回调函数或明确的接口进行依赖倒置。
3. 在 `index.ts` 中完成依赖组装。

示例：

```typescript
// services/publisher.ts

export function createPublisher(
  broadcast: (message: Message) => void,
) {
  return {
    publish(message: Message) {
      broadcast(message)
    },
  }
}
```

```typescript
// index.ts

const gateway = createGateway()

const publisher = createPublisher(gateway.broadcast)

gateway.setPublisher(publisher)
```

要求：

- Service 不认识 Gateway。
- Gateway 不承担业务规则。
- 依赖关系在装配入口明确建立。
- 不允许通过全局变量隐藏模块依赖。

注意：允许在运行时通过回调形成协作关系，但不允许形成模块级 import 循环。

---

## 3. 依赖管理：不引入 DI 容器

本项目采用显式依赖管理，不引入完整 DI 容器。

禁止：

- Symbol 注入令牌。
- 自定义 `@Inject` 装饰器。
- 全局依赖注册表。
- 为简单函数调用建立复杂的容器系统。

依赖管理分为两类。

### 3.1 稳定的基础设施依赖

例如：

- 数据库客户端。
- Logger。
- 配置读取。

如果它们是进程级稳定基础设施，可以直接 import。

```typescript
import { db } from '../db'
import { logger } from '../lib/logger'
```

### 3.2 外部能力依赖

例如：

- 消息通知。
- 队列。
- 第三方 API。
- 文件存储。

优先通过函数参数显式传递。

```typescript
interface Notifier {
  send(message: string): Promise<void>
}

export async function createDevice(
  input: CreateDeviceInput,
  userId: string,
  notifier: Notifier,
) {
  // 业务逻辑
}
```

真实实现由 `index.ts` 或相应装配模块提供，测试时可以传入替身。

不要求所有函数都进行依赖注入。只有确实存在替换、测试隔离或外部能力边界的依赖，才需要参数化。

### 3.3 外部库的边界

外部库自带的抽象只允许出现在一个文件里。该文件是适配点，其余代码只看见我们自己的类型。

以 better-auth 为例：

```text
src/auth/adapter.ts      唯一 import 'better-auth' 的文件
src/db/schema.ts         user、session、account、verification 四张表
```

规则：

1. 每个外部库最多一个导入文件。库的内部类型不许出现在其他文件。
2. 库需要的表结构定义在 `db/schema.ts`。库通过适配文件读写这些表。
3. 库的配置读取集中在适配文件，不散落到各模块。
4. 替换或移除该库时，只改适配文件与 `index.ts` 的挂载点。

机检：`grep -rln "better-auth" src/ | grep -v "src/auth/"` 结果必须为空。

理由：库的抽象会把它的概念引进我们的代码。限制在一个文件里，概念就不再外溢。

---

## 4. 输入校验与业务规则

校验分为三个层次。

| 类型 | 负责位置 | 示例 |
|---|---|---|
| 输入格式校验 | HTTP / WS 入口 | 邮箱格式、字符串类型、分页参数 |
| 业务规则校验 | services | 设备归属、权限、业务状态 |
| 数据完整性约束 | db | 唯一约束、外键、非空约束 |

### 4.1 输入格式校验

使用 Zod。

HTTP 与 WebSocket 可以分别定义传输协议 Schema。

如果两个入口使用相同的业务输入格式，可以复用同一份 Schema。

禁止：

- 在 Controller、DTO、Service 中重复实现相同的格式校验。
- 为了调用 Service 而重复校验完全相同的输入。
- 假设不同传输协议必然使用相同的请求结构。

共享 Schema 放在 `lib/schemas/`，两个入口都可以 import。

当前定下的做法：WebSocket 消息格式与 HTTP 请求体格式相同时，复用同一份 Zod Schema。格式不同时各写一份。

### 4.2 业务规则校验

业务规则必须由 Service 负责。

例如：

```typescript
if (device.userId !== userId) {
  throw new BusinessError(
    'DEVICE_FORBIDDEN',
    '无权操作该设备',
  )
}
```

Service 不应该因为 HTTP 入口已经校验过参数，就省略必要的业务约束检查。

### 4.3 数据完整性

数据库约束是最终的数据完整性保障。

不能仅依靠应用层的提前查询来保证：

- 唯一性。
- 外键关系。
- 非空约束。

---

## 5. 错误处理与日志

### 5.1 错误处理职责

| 层 | 处理方式 |
|---|---|
| db | 保留原始数据库错误，不伪装成业务错误 |
| services | 将已知业务失败转换为带 code 的业务错误 |
| routes | 将业务错误映射为 HTTP 状态码与响应体 |
| index.ts | 注册统一 onError 和未处理异常兜底 |

数据库错误不得直接暴露给客户端。

对于已知数据库约束错误，例如唯一键冲突，应在适当的 Service 边界转换为明确的业务错误。

未知错误应保留原始异常，交由统一错误处理机制记录。

### 5.2 统一响应格式

错误响应：

```json
{
  "success": false,
  "error": {
    "code": "DEVICE_NOT_FOUND",
    "message": "设备不存在",
    "traceId": "..."
  }
}
```

具体 HTTP 状态码由错误类型决定。

禁止将数据库堆栈、SQL、内部路径和敏感信息直接返回给客户端。

### 5.3 日志要求

禁止在业务代码中直接使用 `console.log`、`console.error` 等。

统一使用项目 Logger。

要求：

- 日志能够关联 traceId。
- 错误日志保留异常对象和堆栈。
- 关键业务操作记录必要上下文。
- 不记录密码、Token、密钥等敏感信息。
- 不使用无意义的泛化错误描述。

例如：

```typescript
logger.error(
  {
    err,
    deviceId,
    userId,
    operation: 'updateDevice',
    traceId,
  },
  'Failed to update device',
)
```

上下文根据实际业务场景选择，不要求每条日志都携带不存在的字段。

---

## 6. 数据访问与事务

### 6.1 查询规则

- Routes 不允许直接执行数据库查询。
- Service 可以直接调用 Drizzle。
- 复用性较高的数据访问逻辑可以放入 db 层。
- 禁止为了形式统一而强制建立 Repository。
- 禁止使用不必要的原生 SQL。

优先使用 Drizzle Query Builder。

确实需要原生 SQL 时，应使用参数化查询，禁止通过字符串拼接用户输入构造 SQL。

### 6.2 分页

默认使用游标分页。

推荐：

```text
limit + 1 + cursor
```

要求：

- 游标对应稳定的排序字段。
- 排序必须具有确定性，必要时增加唯一字段作为第二排序条件。
- 对高频分页字段建立合适索引。
- 避免使用大偏移量 OFFSET 分页。

只有明确的业务场景需要跳页或总页数时，才考虑 OFFSET，并说明原因。

### 6.3 事务

事务应覆盖需要保证原子性的多步数据库操作。

例如：

```typescript
await db.transaction(async (tx) => {
  // 操作 A
  // 操作 B
  // 操作 C
})
```

要求：

- 事务边界由业务操作决定。
- 不允许将必须原子完成的多个写操作拆开。
- 不要把所有数据库操作都包装进事务。
- 不允许将外部网络请求无条件放入数据库事务。
- 唯一性必须由数据库约束保障，不能只依赖事务中的先查后写。
- 根据实际并发需求选择隔离级别、锁或其他并发控制方式。

当前 `create()` 的重复检查与写入是两次独立查询。迁移时合并为一个事务，并由唯一索引兜底。

---

## 7. 数据模型规矩

数据模型先定形状，再写查询。形状错了，后面的查询优化都在还债。

要求：

1. **当前值与历史分开存。** 设备的最新状态放 `Device`，状态变化记录单独成表。不许只覆盖 `Device.status` 而丢掉变化过程。
2. **状态变化必须留痕。** 设备从 `online` 变 `offline` 时写一条变更记录，带上时间、旧值、新值、来源。
3. **时序数据必须降采样。** 原始点按时间保留，长期数据按层级聚合。`MetricHistory.aggregationLevel` 就是为此预留的字段，迁移时必须实现，不许留空。
4. **聚合结果必须标明来源。** 存派生值时要写明它由哪些原始字段聚合而来，以及聚合窗口。
5. **时间统一用 `timestamptz` 以 UTC 存储。** 时区转换只在展示层做。
6. **约束写在 Schema 里。** 唯一、外键、非空、默认值都由 Drizzle Schema 表达，不靠应用层兜。
7. **禁止存可以低成本算出的字段。** 需要时用查询计算。

降采样约定：原始点保留 24 小时。超过 24 小时的按 1 分钟粒度聚合。超过 30 天的按 1 小时粒度聚合。读取时按查询时间跨度选择层级。

降采样任务放 `jobs/`，只调用 services，不直接写库。

---

## 8. 目录结构

当前项目保持轻量结构。

```text
src/
├── index.ts
│
├── routes/
│   ├── devices.ts
│   ├── auth.ts
│   └── alerts.ts
│
├── services/
│   ├── device.ts
│   └── alert.ts
│
├── db/
│   ├── schema.ts
│   └── index.ts
│
├── ws/
│   └── gateway.ts
│
├── jobs/
│   └── downsample.ts
│
├── auth/
│   └── adapter.ts
│
└── lib/
    ├── logger.ts
    ├── errors.ts
    └── schemas/
        └── device.ts
```

目录职责：

| 目录 | 职责 |
|---|---|
| `routes` | HTTP 路由 |
| `services` | 业务逻辑 |
| `db` | 数据库结构与访问 |
| `ws` | WebSocket 通信 |
| `jobs` | 定时触发入口 |
| `auth` | 认证适配，better-auth 唯一落点 |
| `lib` | 跨模块通用基础设施 |
| `index.ts` | 应用装配与启动 |

目录规则：

1. 不为了单个文件随意创建目录。
2. 同类文件达到一定规模，或出现明确的职责边界时，可以拆分。
3. 新增目录必须说明其职责和必要性。
4. 不允许创建没有实际价值的抽象层。
5. 定时任务等新入口放 `jobs/`，不塞入 `services`。

新增一个业务时，优先考虑复用现有 Service，而不是机械地要求必须新增一个 Route 和一个 Service。

---

## 9. 何时用库、何时自己写

引入外部库前，按以下顺序判断。命中一条即停止。

1. 该库解决的问题与我们的问题完全一致，且仍在维护？用库。
2. 该库的抽象能否限制在一个适配文件内？能则用库，不能则继续判断。
3. 自己实现不超过 10 行？自己写，不引库。
4. 自己写要处理加密、并发、协议解析、二进制格式？用库。
5. 都不满足？先写最短实现。出现第二处复用再抽公共函数。

反向条款：十行以内的逻辑不硬套库。为一个 `isExpired` 引入日期库是负债。

要求：

- 新增依赖前说明：解决什么问题、为什么现有代码不够、替代方案是什么、新增多少维护成本。
- 只用库的一个小功能时，优先复用已有依赖。
- 不引入与现有依赖功能重叠的库。

当前已定：

| 能力 | 选择 | 理由 |
|---|---|---|
| 认证 | better-auth | 协议细节多，自写风险高 |
| 校验 | Zod | 一处定义，类型与运行时共用 |
| 队列 | pg-boss | 复用 Postgres，不引入 Redis |
| 日志 | 现有 Logger | 已有 traceId 链路 |
| 日期 | `date-fns` | 项目已定 |

---

## 10. 自动化架构检查

架构规则必须尽可能通过工具检查。

建议在 CI 中执行以下检查。

### 10.1 类型检查

```bash
npx tsc --noEmit
```

### 10.2 循环依赖检查

```bash
npx madge --circular --extensions ts src/
```

结果必须为空。`madge` 是 devDependency，不进入生产依赖。

### 10.3 架构依赖检查

使用 ESLint 的 `no-restricted-imports` 或专门的架构检查工具。

至少保证：

- `routes` 不依赖 `db`、`ws`、`jobs`。
- `ws` 不依赖 `db`、`routes`、`jobs`。
- `jobs` 不依赖 `db`、`routes`、`ws`。
- `services` 不依赖 `routes`、`ws`、`jobs`、`auth`。
- `services` 不 import Hono。
- `db` 不依赖 `services`、`routes`、`ws`、`jobs`、`auth`。
- 业务模块不反向依赖 `index.ts`。

### 10.4 外部库边界检查

```bash
grep -rln "better-auth" src/ | grep -v "src/auth/"
```

结果必须为空。其他外部库按同样方式建立一条检查。

### 10.5 日志检查

```bash
grep -rnE 'console\.(log|error|warn|info|debug)' src/
```

命中项必须审查。测试工具或明确允许的特殊场景不判为业务违规。

### 10.6 文件规模检查

```bash
find src/routes src/ws src/jobs -name '*.ts' -exec wc -l {} + | awk '$1 > 200 && $2 != "total"'
grep -rn "from '.*db'" src/routes/ src/ws/ src/jobs/
```

两条结果都必须为空。单个路由文件不超过 200 行；入口层不直接读写数据库。

### 10.7 测试

至少保证：

- 核心 Service 有单元测试。
- 重要数据库操作有集成测试。
- 关键业务流程有集成测试。
- 唯一性、并发写入等场景有针对性测试。

CI 应执行类型检查、架构检查和测试。

---

## 11. 新增技术与架构变更

禁止 AI Coding Agent 未经说明自行引入新的架构体系。

新增依赖、目录、抽象层或技术组件时，必须先明确：

1. 解决什么实际问题？
2. 当前架构为什么无法满足？
3. 是否存在更简单的解决方案？
4. 增加了哪些维护成本？
5. 是否影响现有依赖方向？

不要求所有变更都经过人工审批，但涉及架构规则变化时，必须在实现前说明并获得确认。

禁止为了追求所谓的最佳实践而：

- 引入不必要的 DI 容器。
- 将所有数据库操作强制包装为 Repository。
- 为简单业务建立多层接口。
- 过度拆分文件和目录。
- 为未来尚不存在的需求预留复杂抽象。

---

## 12. AI Coding Agent 执行要求

AI Coding Agent 在修改代码前必须：

1. 阅读本架构规约。
2. 阅读目标模块的现有实现。
3. 确认调用关系与依赖方向。
4. 确认是否存在可以复用的 Service、Schema 和工具。
5. 不擅自改变现有架构约束。

完成修改后必须：

1. 检查是否产生循环依赖。
2. 检查是否违反模块职责。
3. 执行类型检查。
4. 执行相关测试。
5. 检查日志与错误处理。
6. 汇报修改文件、设计原因、检查结果及未解决问题。

遇到规约没有覆盖的场景时：

- 优先选择与现有架构一致的最简单实现。
- 不得自行发明新的架构机制。
- 如果存在多个明显不同的方案，先说明取舍，再决定是否需要人工确认。

---

## 13. 迁移阶段与门禁

迁移分六步。每一步必须写清三件事：进入条件、动作边界、退出判据。缺一项不开工。

每一步用独立分支。门禁全绿后合并到 `develop`。门禁不通过就丢弃分支。

### 13.1 通用规则

1. 本步不许新增业务功能。唯一目标是把已有行为搬到新位置。
2. 进入下一步前，`git status --short` 必须为空。
3. 判据不通过就停手。不许修改判据来让它通过。
4. 找不到可执行判据的动作，不算完成。
5. 本步范围外的路径，`git diff` 必须为空。

第 3 条是本节的核心。判据一旦可以随情况调整，门禁就失效了。

### 13.2 计划总览

共六步。第 3 步内部拆五个切片。实际合并点十个。覆盖 42 个 HTTP 端点。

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

### 13.3 第 1 步的门禁（样板）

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
| 4 | `curl -s -o /dev/null -w '%{http_code}' localhost:3001/api/v1/health` | `200` |
| 5 | `grep -rn "console\." apps/api/src/` | 为空 |
| 6 | `grep -rnE '^\s*(//\|/\*)' apps/api/src/` | 为空 |
| 7 | `git diff --stat apps/backend apps/frontend` | 为空 |

第 3 条是决定性判据。它证明新进程读的是同一份数据，不是模拟值。该条不通过，第 2 步不许开始。

本步禁止：

- import `@nestjs/*` 与 `@prisma/client`。
- 接入 better-auth。该工作在 13.2 的第 4 步。
- 创建 `jobs/` 与 `auth/`。用不到就不建。
- 修改前端任何一行。

### 13.4 第 3 步的切片顺序

顺序固定：device 只读、device 写、metric 写入、alert、ws。

理由：

1. 只读切片先验证 schema 与查询。风险最低。
2. 写切片顺手修掉先查后写的竞态。
3. ws 切片要拆双向依赖。风险最高，放最后。

每个切片独立分支。一个切片的门禁全绿，才开下一个。

### 13.5 判据的写法要求

1. 判据必须是命令，或可观察的 HTTP 响应。
2. 禁止用「结构合理」「逻辑正确」作判据。
3. 每条判据写清期望值。
4. 涉及数据的判据，期望值取自迁移前的真实响应。

### 13.6 各步动作清单

#### 第 1 步 `feat/hono-skeleton`

新增文件：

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

本步只建一行表。Device 之外的 6 个模型留到第 2 步。目的是最快验证"新栈能读同一份数据"。

#### 第 2 步 `feat/drizzle-schema`

修改 `apps/api/src/db/schema.ts`，补齐 Metric、MetricHistory、Alert、User、DeviceGroup、RefreshToken 与 6 个枚举。

新增 `apps/api/drizzle.config.ts`。

约束照搬 `apps/backend/prisma/schema.prisma`：唯一索引、外键、默认值、`@@index` 全部保留。不许在这一步"顺手设计得更合理"。

字段比对用一次性脚本 `apps/api/src/db/compare-fields.ts`。逐表逐字段比对两栈读出的值。脚本跑通后删除，不入库。

#### 第 3 步 垂直切片

分五个分支，顺序固定。每片迁完必须删除对应的 Nest 代码，否则会出现两份实现。

| 分支 | 迁移端点 | 删除的 Nest 文件 |
|---|---|---|
| `feat/device-read` | `GET /devices`、`GET /devices/cursor`、`GET /devices/:id` | `device.controller.ts` 对应三个方法 |
| `feat/device-write` | `POST /devices`、`PATCH /devices/:id`、`DELETE /devices/:id` | 对应方法，并修先查后写的竞态 |
| `feat/metric` | `POST /devices/:id/metrics`、`GET /devices/metrics/list`、`GET /devices/metrics/cursor` | 对应方法 |
| `feat/alert` | 7 个告警端点 | 对应方法 |
| `feat/ws` | `websocket.gateway.ts` 的全部事件 | gateway 与 `metrics-publisher.service.ts` 的双向依赖 |

URL、入参、出参必须与迁移前完全一致。前端一行不改。这是本阶段的硬约束。

切片之间不许并行。上一片合并后才开下一片。

#### 第 4 步 `feat/better-auth`

新增：

```text
apps/api/src/auth/adapter.ts      唯一 import better-auth 的文件
apps/api/src/db/schema.ts         增加 user、session、account、verification 四张表
```

删除：JWT 策略、`RefreshToken` 表与相关服务、令牌黑名单服务、双提交 CSRF 实现。

**关键风险：现有密码哈希是 bcrypt，better-auth 用 scrypt。** 账号不能直接切换。做法是在登录钩子里判断：bcrypt 校验通过后，用 scrypt 重算并覆盖。一次登录完成一条升级。

判据：迁移前创建的账号，用原密码登录成功。WS 握手用新 session cookie 通过。

#### 第 5 步 `feat/hono-rpc-client`

新增 `apps/frontend/src/lib/rpc.ts`，内容只有 `hc<AppType>()`。

删除手写的 API 层：`deviceApi.ts` 及同类文件。React Query 的 hooks 保持不变。

#### 第 6 步 `feat/remove-nest`

删除 `apps/backend/` 整个目录。

删除依赖：`@nestjs/*`、`prisma`、`@prisma/client`、`passport*`、`bcrypt`、`redis`、`ioredis`、`bull`、`class-validator`、`class-transformer`。

修改部署配置：Railway、Dockerfile、CI 全部指向 `apps/api`。

判据：`pnpm install` 后 `node_modules` 与迁移前体积对比有下降。CI 全绿。线上接口回归通过。

### 13.7 先跑通，再叠逻辑

新增文件后不直接写完整实现。先让最小形态跑通，再往上叠。

按层冒烟，不按文件冒烟。每层的最小形态与验证方式：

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

## 14. 最终工程原则

本项目不追求架构层级完整，而追求以下结果：

1. 业务逻辑只有一份，HTTP、WS、定时任务可以复用。
2. 依赖方向清晰，不存在循环依赖。
3. 数据完整性由数据库约束保障。
4. 错误可以定位，日志可以追踪。
5. 核心业务可以独立测试。
6. 新增功能不需要大规模修改现有架构。
7. 人类和 AI 都能快速理解代码结构。

**架构是约束复杂度的工具，不是制造复杂度的理由。**
