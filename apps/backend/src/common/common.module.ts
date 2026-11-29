import { Module, Global } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../../prisma/prisma.module';
import { AppLoggerService } from './services/logger.service';
import { HttpExceptionFilter, AllExceptionsFilter } from './filters/http-exception.filter';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { TraceIdMiddleware } from './middleware/trace-id.middleware';
import { PrismaConnectionMonitor } from './services/prisma-connection-monitor.service';
import { DevAuthGuard } from '../auth/guards/dev-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    AppLoggerService,
    TraceIdMiddleware,
    ResponseInterceptor,
    PrismaConnectionMonitor,
    DevAuthGuard,
    RolesGuard,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
  ],
  exports: [AppLoggerService, TraceIdMiddleware, ResponseInterceptor, PrismaConnectionMonitor, DevAuthGuard, RolesGuard]
})
export class CommonModule {}
