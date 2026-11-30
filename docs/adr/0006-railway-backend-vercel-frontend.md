# 后端部署 Railway，前端部署 Vercel

后端由 Railway 构建并启动，前端由 Vercel 托管，两端通过公开域名与 Cookie 通信。仓库未使用容器编排。

配置见 `railway.json`。前端使用 Vercel 默认构建设置，仓库内无部署配置。`docker/production` 下有 Dockerfile、compose 与 nginx 配置，未接入持续集成。

后果：部署依赖两家平台的构建环境，本地无法复现同一构建。跨域 Cookie 依赖 `CORS_ORIGIN` 与 `BETTER_AUTH_URL` 正确配置。

**考虑过的方案**

- 自建容器编排：控制力强，运维成本高，个人项目不划算。
- 单平台同时托管前后端：配置简单，但前端静态托管与后端常驻进程需求不同。
