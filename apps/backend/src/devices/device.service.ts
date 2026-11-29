import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryDeviceCursorDto } from './dto/query-cursor.dto';
import { User, AlertSeverity, AlertType, DeviceStatus, DeviceType, AlertStatus } from '@prisma/client';
import { NotFoundException, BusinessException } from '../common/exceptions/app.exception';
import { DatabaseFilters } from '@freemonitor/types';
import { CreateAlertDto } from './dto/create-alert.dto';
import { Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationQueueService } from '../notification/notification-queue.service';
import { QueueService } from '../queue/queue.service';

@Injectable()
export class DeviceService {
  private readonly logger = new Logger(DeviceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationQueueService: NotificationQueueService,
    private readonly queueService: QueueService
  ) {}

  async createAlert(createAlertDto: CreateAlertDto, userId: string) {
    this.logger.log(`开始处理设备 ${createAlertDto.deviceId} 的告警`, {
      deviceId: createAlertDto.deviceId,
      userId,
    });

    try {
      // 验证设备是否存在且属于当前用户
      const device = await this.prisma.device.findFirst({
        where: {
          id: createAlertDto.deviceId,
          userId: userId,
          isActive: true,
        },
      });

      if (!device) {
        throw new NotFoundException('设备不存在或无权访问');
      }

      // 创建告警
      const alert = await this.prisma.alert.create({
        data: {
          deviceId: createAlertDto.deviceId,
          message: createAlertDto.message,
          severity: createAlertDto.severity as AlertSeverity,
          ...(createAlertDto.type && { type: createAlertDto.type as AlertType }),
          status: AlertStatus.UNACKNOWLEDGED,
        },
      });

      this.logger.log(`设备 ${createAlertDto.deviceId} 的告警创建成功`, {
        alertId: alert.id,
        deviceId: createAlertDto.deviceId,
        userId,
      });

      // 发送通知
      try {
        const alertWithDevice = {
          ...alert,
          device: device
        };
        
        const notificationResult = await this.notificationQueueService.queueNotification(
          alertWithDevice, 
          createAlertDto.severity as AlertSeverity
        );
        
        this.logger.log(`告警通知发送完成`, {
          alertId: alert.id,
          results: [notificationResult],
        });
      } catch (notificationError) {
        this.logger.error(`告警通知发送失败: ${notificationError.message}`, {
          alertId: alert.id,
          error: notificationError.message,
        });
      }

      return alert;
    } catch (error) {
      this.logger.error(`设备 ${createAlertDto.deviceId} 的告警创建失败`, {
        error: error.message,
        deviceId: createAlertDto.deviceId,
        userId,
      });
      throw error;
    }
  }

  async heartbeat(id: string, userId: string): Promise<void> {
    try {
      await this.prisma.device.update({
        where: { id, userId, ...DatabaseFilters.activeDevice()  },
        data: {
          lastSeen: new Date(),
          status: "ONLINE",
        },
        select: {
          id: true,
          status: true,
          lastSeen: true,
        },
      });
    } catch (error) {
      if (error.code === "P2025") {
        throw new NotFoundException("Device", id);
      }
      throw error;
    }
  }


  /**
   * 归档历史数据
   * 将超过7天的指标数据从metric表迁移到metric_history表
   * 现在使用消息队列异步处理
   */
  async archiveMetrics() {
    this.logger.log('开始调度指标数据归档任务到消息队列');
    
    try {
      // 计算7天前的时间
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);
      
      // 添加归档任务到队列
      const job = await this.queueService.addArchiveMetricsJob(cutoffDate, {
        batchSize: 1000, // 每批处理1000条记录
      });
      
      this.logger.log(`指标数据归档任务已添加到队列，任务ID: ${job.id}`);
      return { jobId: job.id, status: 'queued' };
    } catch (error) {
      this.logger.error('添加指标数据归档任务到队列失败', error);
      throw new BusinessException('数据归档任务调度失败');
    }
  }

  /**
   * 压缩历史数据
   * 将超过30天的历史数据按小时聚合压缩
   * 现在使用消息队列异步处理
   */
  async compressHistoricalMetrics() {
    this.logger.log('开始调度历史数据压缩任务到消息队列');
    
    try {
      // 计算30天前的时间
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 30);
      
      // 添加压缩任务到队列
      const job = await this.queueService.addCompressMetricsJob(cutoffDate, {
        batchSize: 1000, // 每批处理1000条记录
      });
      
      this.logger.log(`历史数据压缩任务已添加到队列，任务ID: ${job.id}`);
      return { jobId: job.id, status: 'queued' };
    } catch (error) {
      this.logger.error('添加历史数据压缩任务到队列失败', error);
      throw new BusinessException('数据压缩任务调度失败');
    }
  }

  /**
   * 定时调度数据归档任务到消息队列
   * 每天凌晨2点执行
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async scheduleArchiveMetricsJob() {
    this.logger.log('开始定时调度数据归档任务');
    
    try {
      // 计算7天前的时间
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);
      
      // 添加归档任务到队列，延迟1小时执行，避免高峰期
      const job = await this.queueService.addArchiveMetricsJob(cutoffDate, {
        batchSize: 1000,
        delay: 3600000, // 延迟1小时，单位毫秒
      });
      
      this.logger.log(`数据归档任务已定时调度到队列，任务ID: ${job.id}`);
      return { jobId: job.id, status: 'scheduled' };
    } catch (error) {
      this.logger.error('定时调度数据归档任务失败', error);
      // 不抛出异常，避免影响后续定时任务
    }
  }

  /**
   * 定时调度数据压缩任务到消息队列
   * 每天凌晨3点执行
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async scheduleCompressMetricsJob() {
    this.logger.log('开始定时调度数据压缩任务');
    
    try {
      // 计算30天前的时间
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 30);
      
      // 添加压缩任务到队列，延迟1小时执行，避免高峰期
      const job = await this.queueService.addCompressMetricsJob(cutoffDate, {
        batchSize: 1000,
        delay: 3600000, // 延迟1小时，单位毫秒
      });
      
      this.logger.log(`数据压缩任务已定时调度到队列，任务ID: ${job.id}`);
      return { jobId: job.id, status: 'scheduled' };
    } catch (error) {
      this.logger.error('定时调度数据压缩任务失败', error);
      // 不抛出异常，避免影响后续定时任务
    }
  }

  /**
   * 按设备和小时对指标数据进行分组
   */
  private groupMetricsByHour(metrics: any[]) {
    const grouped: Record<string, any[]> = {};
    
    for (const metric of metrics) {
      // 创建小时级别的时间戳作为分组键
      const hourTimestamp = new Date(metric.timestamp);
      hourTimestamp.setMinutes(0, 0, 0);
      
      const key = `${metric.deviceId}-${hourTimestamp.getTime()}`;
      
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(metric);
    }
    
    return grouped;
  }

  /**
   * 对一组指标数据进行压缩（计算平均值）
   */
  private compressMetrics(metrics: any[]) {
    if (metrics.length === 0) return null;
    
    // 取第一个指标作为基础结构
    const baseMetric = { ...metrics[0] };
    
    // 计算数值字段的平均值
    const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
    const avg = (arr: number[]) => arr.length > 0 ? sum(arr) / arr.length : 0;
    
    // 收集所有数值字段的值
    const cpuValues = metrics.map(m => m.cpu).filter(v => v !== undefined);
    const memoryValues = metrics.map(m => m.memory).filter(v => v !== undefined);
    const diskValues = metrics.map(m => m.disk).filter(v => v !== undefined);
    
    // 更新基础指标
    if (cpuValues.length > 0) baseMetric.cpu = avg(cpuValues);
    if (memoryValues.length > 0) baseMetric.memory = avg(memoryValues);
    if (diskValues.length > 0) baseMetric.disk = avg(diskValues);
    
    // 对于其他可选字段，保留第一个值或计算平均值
    if (metrics.some(m => m.networkIn !== undefined)) {
      const networkInValues = metrics.map(m => m.networkIn).filter(v => v !== undefined);
      if (networkInValues.length > 0) baseMetric.networkIn = avg(networkInValues);
    }
    
    if (metrics.some(m => m.networkOut !== undefined)) {
      const networkOutValues = metrics.map(m => m.networkOut).filter(v => v !== undefined);
      if (networkOutValues.length > 0) baseMetric.networkOut = avg(networkOutValues);
    }
    
    if (metrics.some(m => m.uptime !== undefined)) {
      const uptimeValues = metrics.map(m => m.uptime).filter(v => v !== undefined);
      if (uptimeValues.length > 0) baseMetric.uptime = Math.round(avg(uptimeValues));
    }
    
    if (metrics.some(m => m.temperature !== undefined)) {
      const temperatureValues = metrics.map(m => m.temperature).filter(v => v !== undefined);
      if (temperatureValues.length > 0) baseMetric.temperature = avg(temperatureValues);
    }
    
    return baseMetric;
  }
}
