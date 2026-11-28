// apps/backend/src/main.ts
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe, BadRequestException, VersioningType } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AppLoggerService } from "./common/services/logger.service";

async function bootstrap() {
  // 创建应用实例
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    logger: ['error', 'warn', 'log'], // 初始日志级别
  });

  // 获取配置服务和日志服务
  const configService = app.get(ConfigService);
  const logger = app.get(AppLoggerService).createLogger("Bootstrap");

  // 设置应用使用自定义日志服务
  app.useLogger(logger);

  // 记录应用启动信息
  logger.log("🚀 开始启动应用...", undefined, {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT,
    timestamp: new Date().toISOString(),
  });

  // 在生产环境启动时运行数据库迁移
  if (process.env.NODE_ENV === "production") {
    try {
      logger.log("🔧 运行数据库迁移...");

      // 使用Prisma的安全迁移命令
      const { execSync } = require("child_process");
      execSync("npx prisma migrate deploy", {
        stdio: "inherit",
        cwd: process.cwd(),
      });

      logger.log("✅ 数据库迁移完成");
    } catch (error) {
      logger.error("❌ 数据库迁移失败:", error.stack, undefined, {
        errorType: error.constructor.name,
        errorMessage: error.message,
      });
      logger.warn("⚠️ 应用将继续启动，但某些功能可能不可用");
      // 不阻止应用启动，让应用在降级模式下运行
    }
  }

  // ✅ 1. 首先启用 CORS，确保在所有中间件之前执行
  const isProduction = process.env.NODE_ENV === 'production';
  const corsOrigins = process.env.CORS_ORIGIN?.split(",") || (
    isProduction
      ? ["https://freemonitor-app-frontend.vercel.app"]  // 生产环境必须有这个
      : ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"]
  );

  app.enableCors({
    origin: corsOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "XSRF-Token",
      "CSRF-Token",
      "X-Requested-With",
      "Accept",
      "Origin",
      "X-Request-ID"
    ],
    credentials: true,
    maxAge: 3600,
  });

  // ✅ 2. 安全增强 - 使用helmet设置HTTP安全头
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  // ✅ 3. 启用cookie解析中间件
  app.use(cookieParser());

  // ✅ 4. 启用全局 DTO 验证
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const validationLogger = app.get(AppLoggerService).createLogger("Validation");
        const messages = errors.map((error) => {
          const constraints = Object.values(error.constraints || {});
          return `${error.property}: ${constraints.join(", ")}`;
        });

        validationLogger.warn(`400- 验证失败: ${messages.join("; ")}`);
        return new BadRequestException(messages);
      },
    })
  );

  // ✅ 5. 注册全局异常过滤器
  // HttpExceptionFilter已经在CommonModule中通过APP_FILTER提供，无需在此处手动注册

  // ✅ 6. 注册全局响应拦截器
  // ResponseInterceptor将通过依赖注入自动注册

  // ✅ 6. 设置全局API前缀
  const globalPrefix = configService.get("API_PREFIX", "api");
  app.setGlobalPrefix(globalPrefix);
  logger.log(`全局API前缀已设置: /${globalPrefix}`);

  // ✅ 7. 启用API版本控制
  app.enableVersioning({
    type: VersioningType.URI, // URI版本控制类型
    defaultVersion: '1',
  });
  logger.log('API版本控制已启用: v1');

  // ✅ 8. 启动服务器
  const port = process.env.PORT || 3001;
  const host = process.env.HOST || "0.0.0.0";

  await app.listen(port, host);

  const appUrl = `http://${host === "0.0.0.0" ? "localhost" : host}:${port}`;
  logger.log(`🚀 后端服务器已启动`, undefined, {
    url: appUrl,
    environment: process.env.NODE_ENV,
    corsOrigins: corsOrigins,
    frontendUrl: process.env.FRONTEND_URL,
    timestamp: new Date().toISOString(),
  });

  // 记录开发环境信息
  if (process.env.NODE_ENV === 'development') {
    logger.debug("🔧 开发环境已启用", undefined, {
      skipAuth: process.env.DEV_SKIP_AUTH,
      detailedLogs: process.env.DEV_DETAILED_LOGS,
      debugEnabled: process.env.DEBUG_ENABLED,
    });
  }

  // 记录安全配置信息
  if (process.env.NODE_ENV === "development") {
    logger.debug("安全配置已应用", undefined, {
      helmetEnabled: true,
      validationPipeEnabled: true,
      globalExceptionFilterEnabled: true,
      globalResponseInterceptorEnabled: true,
      corsEnabled: true,
    });
  }

  // ✅ 优雅关闭逻辑（关键！）
  const shutdown = async () => {
    console.log("🛑 正在优雅关闭 NestJS 服务...");
    await app.close();
    process.exit(0);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown); // Ctrl + C 时触发
}

// 启动应用并处理可能的错误
bootstrap().catch((error) => {
  const configService = new ConfigService();
  const logger = new AppLoggerService(configService);
  const bootstrapLogger = logger.createLogger("Bootstrap");
  bootstrapLogger.error("应用启动失败", error.stack, undefined, {
    errorType: error.constructor.name,
    errorMessage: error.message,
    environment: process.env.NODE_ENV,
  });
  process.exit(1);
});
