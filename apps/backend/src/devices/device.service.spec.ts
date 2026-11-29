import { Test, TestingModule } from '@nestjs/testing';
import { DeviceService } from './device.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '../common/exceptions/app.exception';
import { BadRequestException } from '@nestjs/common';
import { CreateAlertDto } from './dto/create-alert.dto';
import { NotificationService } from '../notification/notification.service';

// Mock PrismaService
const mockPrismaService = {
  $transaction: jest.fn(),
  alert: {
    findMany: jest.fn(),
    count: jest.fn(),
    groupBy: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
  },
  device: {
    findFirst: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  metric: {
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  },
  metricHistory: {
    findMany: jest.fn(),
    count: jest.fn(),
  },
  deviceGroup: {
    findUnique: jest.fn(),
  },
};

// Mock NotificationService
const mockNotificationService = {
  sendNotification: jest.fn(),
};

describe('DeviceService', () => {
  let service: DeviceService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeviceService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
      ],
    }).compile();

    service = module.get<DeviceService>(DeviceService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
