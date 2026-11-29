// apps/backend/src/device/device.controller.ts
import { Controller, Post, Body, UseGuards, Req, Logger, Param, HttpCode, HttpStatus, BadRequestException } from "@nestjs/common";
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { DeviceService } from "./device.service";
import { User } from "@prisma/client";
import { ApiCommonResponses } from "../common/decorators/api-common-responses.decorator";
import { DevAuthGuard } from "../auth/guards/dev-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { Role } from "@freemonitor/types";
import { CreateAlertDto } from './dto/create-alert.dto';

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
}