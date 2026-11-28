# @freemonitor/types

前后端共享的类型与响应工具。两端通过 `workspace:*` 依赖本包。

## 内容

| 文件 | 作用 |
|---|---|
| `response.types.ts` | 响应结构：成功、错误、分页、批量 |
| `response.utils.ts` | 构造响应与类型守卫 |
| `response.handler.ts` | 前端响应处理 |
| `api-handler.ts` | 前端请求封装 |
| `device.types.ts`、`metric.types.ts`、`alert.types.ts`、`dashboard.types.ts` | 领域类型 |
| `error-codes.constants.ts` | 错误码 |
| `roles.ts`、`session.ts` | 角色与会话 |

## 响应结构

成功响应含 `success`、`statusCode`、`message`、`data`、`timestamp`、`path`。

错误响应为 `{ success: false, error: { code, message, traceId } }`，与项目规则的错误格式一致。

## 后端用法

控制器直接返回数据。`apps/backend/src/common/interceptors/response.interceptor.ts` 负责包装。

抛出的异常由 `apps/backend/src/common/filters/http-exception.filter.ts` 转换为错误响应。

需要自定义字段时调用 `createSuccessResponse`。

## 前端用法

用 `ApiHandlers` 发起请求，返回值已剥离外层包装。

判断响应类型时用 `isSuccessResponse`、`isErrorResponse`、`isPaginatedResponse`。

## 已知不一致

`ResponseMeta.pagination` 仍为页码制，含 `page`、`limit`、`total`。

列表接口按 ADR-0004 使用游标分页。该类型未被游标接口使用，待清理。
