// apps/backend/src/device/device.controller.ts
import { Controller, Post, Body, UseGuards, Req, Logger, Get, Param, HttpCode, HttpStatus, BadRequestException, Query } from "@nestjs/common";
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { QueryAlertCursorDto, QueryMetricCursorDto } from './dto/query-cursor.dto';
import { DeviceService } from "./device.service";
import { User } from "@prisma/client";
import { ApiCommonResponses } from "../common/decorators/api-common-responses.decorator";
import { DevAuthGuard } from "../auth/guards/dev-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { Role } from "@freemonitor/types";
import { CreateMetricDto } from './dto/create-metric.dto';
import { CreateAlertDto } from './dto/create-alert.dto';
import { QueryAlertDto } from './dto/query-alert.dto';
import { QueryMetricDto } from './dto/query-metric.dto';
import { AcknowledgeAlertDto, BulkAcknowledgeAlertDto, ResolveAlertDto, BulkResolveAlertDto } from './dto/acknowledge-alert.dto';

interface RequestWithUser extends Request {
  user?: User;
}

@ApiTags("devices")
@ApiBearerAuth()
@Controller("devices")
@UseGuards(DevAuthGuard, RolesGuard)
export class DeviceController {
  private readonly logger = new Logger(DeviceController.name);

  constructor(private readonly deviceService: DeviceService) {}

  @Post(":id/metrics")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "上报设备指标" })
  @ApiCommonResponses()
  @Roles(Role.ADMIN, Role.OPERATOR, Role.USER) // 所有认证用户都可以上报设备指标
  async createMetric(
    @Param("id") id: string,
    @Body() dto: CreateMetricDto,
    @Req() req: RequestWithUser
  ) {
    // 验证设备ID与DTO中的设备ID是否一致
    if (id !== dto.deviceId) {
      throw new BadRequestException('设备ID不匹配');
    }
    
    this.logger.log(`设备 ${id} 正在上报指标`);
    
    const metric = await this.deviceService.createMetric(dto, req.user?.id);
    
    this.logger.log(`设备 ${id} 指标上报成功`);
    return metric;
  }

  @Post(":id/alerts")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "上报设备告警" })
  @ApiCommonResponses()
  @Roles(Role.ADMIN, Role.OPERATOR, Role.USER) // 所有认证用户都可以上报告警
  async createAlert(
    @Param("id") id: string,
    @Body() dto: CreateAlertDto,
    @Req() req: RequestWithUser
  ) {
    // 验证设备ID与DTO中的设备ID是否一致
    if (id !== dto.deviceId) {
      throw new BadRequestException('设备ID不匹配');
    }
    
    this.logger.log(`设备 ${id} 正在上报告警`);
    
    const alert = await this.deviceService.createAlert(dto, req.user?.id);
    
    this.logger.log(`设备 ${id} 告警上报成功`);
    return alert;
  }

  @Get('alerts/list')
  @ApiOperation({ summary: '查询告警列表' })
  @ApiCommonResponses()
  @Roles(Role.ADMIN, Role.OPERATOR, Role.USER) // 所有认证用户都可以查询告警列表
  async queryAlerts(
    @Query() query: QueryAlertDto,
    @Req() req: RequestWithUser
  ) {
    this.logger.log('查询告警列表', { query, userId: req.user?.id });
    
    const result = await this.deviceService.queryAlerts(query, req.user?.id);
    
    this.logger.log('告警列表查询成功', { 
      count: result.data.length, 
      total: result.total,
      page: query.page,
      limit: query.limit
    });
    
    return result;
  }

  @Get('alerts/cursor')
  @ApiOperation({ summary: '使用游标分页查询告警列表' })
  @ApiCommonResponses()
  @Roles(Role.ADMIN, Role.OPERATOR, Role.USER) // 所有认证用户都可以查询告警列表
  async queryAlertsByCursor(
    @Query() query: QueryAlertCursorDto,
    @Req() req: RequestWithUser
  ) {
    this.logger.log('使用游标分页查询告警列表', { query, userId: req.user?.id });
    
    const result = await this.deviceService.queryAlertsByCursor(query, req.user?.id);
    
    this.logger.log('告警游标列表查询成功', { 
      count: result.items.length, 
      hasMore: result.hasMore,
      limit: query.limit
    });
    
    return result;
  }

  @Get('alerts/recent')
  @ApiOperation({ summary: '获取最近告警' })
  @ApiCommonResponses()
  @Roles(Role.ADMIN, Role.OPERATOR, Role.USER) // 所有认证用户都可以获取最近告警
  async getRecentAlerts(
    @Query('limit') limit: number = 10,
    @Req() req: RequestWithUser
  ) {
    this.logger.log('获取最近告警', { userId: req.user?.id, limit });
    
    // 使用现有的queryAlerts方法，预设参数以获取最近的告警
    const query: QueryAlertDto = {
      page: 1,
      limit: Math.min(limit, 50), // 限制最大返回50条记录
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };
    
    const result = await this.deviceService.queryAlerts(query, req.user?.id);
    
    this.logger.log('最近告警获取成功', { 
      count: result.data.length, 
      total: result.total,
      limit: query.limit
    });
    
    return result;
  }

  @Post('alerts/:alertId/acknowledge')
  @ApiOperation({ summary: '确认告警' })
  @ApiCommonResponses()
  async acknowledgeAlert(
    @Param('alertId') alertId: string,
    @Body() dto: AcknowledgeAlertDto,
    @Req() req: RequestWithUser,
  ) {
    this.logger.log('确认告警', { alertId, userId: req.user?.id });

    const result = await this.deviceService.acknowledgeAlert(
      alertId,
      dto,
      req.user?.id,
    );

    this.logger.log('告警确认成功', { alertId, userId: req.user?.id });
    return result;
  }

  @Post('alerts/acknowledge/bulk')
  @ApiOperation({ summary: '批量确认告警' })
  @ApiCommonResponses()
  async bulkAcknowledgeAlerts(
    @Body() dto: BulkAcknowledgeAlertDto,
    @Req() req: RequestWithUser,
  ) {
    this.logger.log('批量确认告警', { alertCount: dto.alertIds.length, userId: req.user?.id });

    const result = await this.deviceService.bulkAcknowledgeAlerts(
      dto,
      req.user?.id,
    );

    this.logger.log('批量告警确认成功', { 
      acknowledgedCount: result.length, 
      userId: req.user?.id 
    });
    
    return result;
  }

  @Post('alerts/:alertId/resolve')
  @ApiOperation({ summary: '解决告警' })
  @ApiCommonResponses()
  async resolveAlert(
    @Param('alertId') alertId: string,
    @Body() dto: ResolveAlertDto,
    @Req() req: RequestWithUser,
  ) {
    this.logger.log('解决告警', { alertId, userId: req.user?.id });

    const result = await this.deviceService.resolveAlert(
      alertId,
      dto,
      req.user?.id,
    );

    this.logger.log('告警解决成功', { alertId, userId: req.user?.id });
    return result;
  }

  @Post('alerts/resolve/bulk')
  @ApiOperation({ summary: '批量解决告警' })
  @ApiCommonResponses()
  async bulkResolveAlerts(
    @Body() dto: BulkResolveAlertDto,
    @Req() req: RequestWithUser,
  ) {
    this.logger.log('批量解决告警', { alertCount: dto.alertIds.length, userId: req.user?.id });

    const result = await this.deviceService.bulkResolveAlerts(
      dto,
      req.user?.id,
    );

    this.logger.log('批量告警解决成功', { 
      resolvedCount: result.length, 
      userId: req.user?.id 
    });
    
    return result;
  }

  @Get('metrics/list')
  @ApiOperation({ summary: '查询指标列表' })
  @ApiCommonResponses()
  async queryMetrics(
    @Query() query: QueryMetricDto,
    @Req() req: RequestWithUser
  ) {
    this.logger.log('查询指标列表', { query, userId: req.user?.id });
    
    const result = await this.deviceService.queryMetrics(query, req.user?.id);
    
    this.logger.log('指标列表查询成功', { 
      count: result.data.length, 
      total: result.total,
      page: query.page,
      limit: query.limit
    });
    
    return result;
  }

  @Get('metrics/cursor')
  @ApiOperation({ summary: '使用游标分页查询指标列表' })
  @ApiCommonResponses()
  async queryMetricsByCursor(
    @Query() query: QueryMetricCursorDto,
    @Req() req: RequestWithUser
  ) {
    this.logger.log('使用游标分页查询指标列表', { query, userId: req.user?.id });
    
    const result = await this.deviceService.queryMetricsByCursor(query, req.user?.id);
    
    this.logger.log('指标游标列表查询成功', { 
      count: result.items.length, 
      hasMore: result.hasMore,
      limit: query.limit
    });
    
    return result;
  }
}