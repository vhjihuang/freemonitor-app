# 项目配置：HONO-NEXT-STACK v4

## 技术栈
- **后端**：Hono、Drizzle ORM、better-auth、TypeScript。
- **前端**：Next.js 14、React Query、TypeScript。
- **工具**：Docker、PNPM Workspaces。

## 架构硬约束（必须遵守）
1. **分层**：Route → Service → Repository。
2. **API 路径**：统一加 `/api/v1/` 前缀。`/api/` 由全局路由设置。
3. **分页**：只能使用游标分页，写法为 `take: limit + 1` 加 `cursor`。
4. **错误响应**：格式为 `{ success: false, error: { code, message, traceId } }`。
5. **日志**：必须输出 JSON，并带 `traceId`。
6. **代码质量**：单一职责、简洁、可读、易维护。

## 安全与合规
1. **认证**：会话凭据只存 `httpOnly` Cookie，禁用 `localStorage`。
2. **测试**：新增或修改 API 时，必须同步更新契约基线（`scripts/contract/baseline.json`）。
3. **限流**：登录、注册等关键认证端点必须限流。

## 关键路径参考
- **服务层**：`apps/api/src/services/`
- **工具目录**：`apps/api/src/lib/`
- **数据模型**：`apps/api/src/db/schema.ts`

## 禁用与替代
- **禁用**：`OFFSET` 分页、用 `localStorage` 存 Token、`bcrypt`。
- **使用**：`date-fns`、`lodash-es`。
- **存量偏差**：现有 `bcrypt` 实现保留，权威声明见 `docs/ARCHITECTURE-RULES.md` 1.6 节。密码哈希由 better-auth 默认实现（scrypt）负责，新代码不引入 `argon2`。

## 文档
1. 事实以代码、配置、git 历史为准。文档不得描述未实现的行为。
2. 一个事实只允许一处权威描述。其他文件用链接引用。
3. 生成的统计、报告、索引不得入库。构建产物由 `.gitignore` 排除。
4. 领域词只在 `CONTEXT.md` 定义。架构决策写在 `docs/adr/`。
5. 新增文档前先删除一份同主题旧文档。文档总数不得增加。拆分同一主题的文档不算新增。

## 表达规范
本节优先级最高。仓库内其他文档与本节冲突时，以本节为准。
本节适用于新增和修改的内容。存量的违规内容不要求一次清理，但被触碰的文件必须当次清理干净。

### E1 禁止在代码中添加注释
- 适用范围：全仓。存量豁免与触碰清理要求见本节引言。
- 禁止 `//`、`/* */`、`/** */`、行尾注释，以及 `TODO`、`FIXME`、`NOTE` 标记。
- 只允许三类例外：
  1. 工具指令：`eslint-disable*`、`@ts-expect-error`、`@ts-ignore`、`prettier-ignore`、`@ts-nocheck`。
  2. 构建必需指令：`/// <reference ... />`、`#!` shebang。
  3. 自动生成文件：Drizzle 迁移产物、lock 文件、`migration.sql`。
- 意图只能通过四处表达：命名、类型、测试用例名、`docs/` 文档。
- 校验命令（仓库根目录执行），输出必须为空：
  ```bash
  git grep -nE '^\s*(//|/\*|\*)|[;{)]\s*//' -- 'apps/api/**/*.ts' 'apps/api/**/*.tsx' 2>/dev/null | grep -vE 'eslint-disable|@ts-expect-error|@ts-ignore|prettier-ignore|@ts-nocheck|<reference'
  ```
- 该校验只覆盖 `apps/api`。`apps/frontend` 存量违规不纳入该命令。前端违规按「被触碰的文件必须当次清理干净」处理。

### E2 命名必须表明用途
- 适用范围：全仓。存量豁免与触碰清理要求见本节引言。
- 读者只看名称就能知道用途。禁止用注释补充语义。
- 变量和函数用 camelCase，长度 3–30 字符。函数名以动词开头，例如 `createAlert`、`isTokenExpired`、`toDeviceResponse`。
- 布尔值加 `is`、`has`、`can`、`should`、`needs` 前缀。
- 常量用 UPPER_SNAKE_CASE。类、接口、DTO 用 PascalCase。
- 缩写白名单：`id`、`url`、`uri`、`api`、`http`、`https`、`dto`、`uuid`、`json`、`html`、`sql`、`ws`、`ui`。其他缩写必须写全，例如 `avg` 写 `average`、`sum` 写 `total`、`msg` 写 `message`。
- 循环下标只允许 `i`、`j`。其他单字母变量禁止。
- 文件名必须与主导出符号一致。`device.service.ts` 导出 `DeviceService`，`create-device.dto.ts` 导出 `CreateDeviceDto`。一个文件只放一个主导出。
- 禁止同目录存在语义重复的模块文件。例如 `device.module.ts` 与 `devices.module.ts` 同时声明 `DevicesModule`。
- 禁止提交备份文件和临时文件，包括 `*.bak`、`*.old`、`*.tmp`、`* copy*`。
- 上限：单文件 400 行、单函数 50 行、嵌套 3 层。达到上限必须拆分，禁止用注释分区。
- 校验命令，输出必须为空：
  ```bash
  find . \( -name node_modules -o -name .next -o -name dist -o -name .turbo \) -prune -o -type f \( -name '*.bak' -o -name '*.old' -o -name '*.tmp' \) -print
  git ls-files 'apps/api/**/*.ts' 'apps/api/**/*.tsx' | xargs -r wc -l | awk '$1 > 400 && $2 != "total"'
  ```
- 行数校验只覆盖 `apps/api`。`apps/frontend` 存量超标文件不纳入该命令。前端超标文件按「被触碰的文件必须当次清理干净」处理。

### E3 指令与回复使用 ASD-STE100
适用范围：Agent 指令文件、`docs/`、commit message、PR 描述、代码审查意见、AI 回复。

- 一句只表达一个意思。英文单句不超过 20 词，描述性句子不超过 25 词。中文单句不超过 30 字。
- 使用主动语态。指令写成三段式：动作、对象、判据。
- 禁止没有判据的评价词，例如「合理」「健壮」「优化一下」「更好」。
- 同一概念全仓库只用一个词。设备不得写成机器或终端。术语以本节和 `docs/` 为准。
- 禁止从句套从句、三重否定、比喻、拟人。禁止「可能」「大概」「或许」「建议考虑」等模糊限定词。
- 段落不超过 4 句，每段只讲一个主题。
- 英文文本可以标注「符合 ASD-STE100」。中文文本只能标注「STE100 等效中文写法」，不得声称符合 STE100。
