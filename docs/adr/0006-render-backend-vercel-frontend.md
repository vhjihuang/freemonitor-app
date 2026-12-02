# 后端部署 Render，前端部署 Vercel

后端由 Render 托管，前端由 Vercel 托管。两端通过公开域名与跨站 Cookie 通信。

后端以容器部署，镜像由 `docker/production/Dockerfile.backend` 构建，蓝图见 `render.yaml`。不用平台原生 Node 构建，是因为 pnpm workspace 需要根目录安装、子目录启动，容器内的路径与权限更可控。该镜像已在本地构建并跑通 `/health`。

实例为免费档。代价有三条：服务闲置 15 分钟后休眠，冷启动约 1 分钟；数据库 30 天后过期，过期后 14 天内未升级会被删除；免费实例有月度运行小时上限。作品集演示可接受，正式使用需换付费档。

免费档不支持 `preDeployCommand`。演示数据由人工执行 `pnpm --filter api seed` 灌入，不进入部署流程。

跨站通信要求 Cookie 带 `SameSite=None; Secure`。`auth/adapter.ts` 按 `NODE_ENV` 切换属性，开发环境用 `lax`。部署时必须显式填写 `CORS_ORIGIN` 与 `BETTER_AUTH_URL`，两者不设会导致登录失败。

前端的 `NEXT_PUBLIC_API_URL` 与 `NEXT_PUBLIC_WS_URL` 在构建期内联。改动后必须重新部署，只改环境变量不生效。

**考虑过的方案**

- Railway：曾采用的方案。没有长期免费档，成本是放弃它的唯一原因。
- Vercel Functions 托管后端：无长驻进程。WebSocket 与 5 秒定时采集都依赖常驻内存，无法运行。
- 自建 VPS：完全可控。代价是证书、反向代理与进程守护的运维成本。
- Fly.io：免费额度可用。需要绑定支付方式，注册成本高于 Render。
