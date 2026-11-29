import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { User } from '@prisma/client';
import { JwtConfig } from '../../config/jwt.config';
import { PrismaService } from '../../../prisma/prisma.service';

const DEFAULT_JWT_SECRET = 'ivDMPB8l0IWo/veUZne93BTEv4mCxVq4jDc11yXwHPc=';

type SessionTokenPayload = {
  sub: string;
  email: string;
  exp?: number;
};

@Injectable()
export class DevAuthGuard implements CanActivate {
  private readonly logger = new Logger(DevAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    if (this.isPublicRoute(context)) {
      return true;
    }

    if (this.isDevelopmentEnvironment()) {
      if (!request.user) {
        request.user = this.buildDevUser();
      }
      return true;
    }

    request.user = await this.authenticateBySessionToken(request);
    return true;
  }

  private isPublicRoute(context: ExecutionContext): boolean {
    return this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
  }

  private isDevelopmentEnvironment(): boolean {
    return process.env.NODE_ENV === 'development';
  }

  private buildDevUser(): User {
    const config = this.configService.get('devUser', { infer: true });

    return {
      id: config.id,
      email: config.email,
      name: config.name,
      role: config.role || 'USER',
      isActive: config.isActive,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as User;
  }

  private extractSessionToken(request: any): string | null {
    const cookieToken = request?.cookies?.accessToken;
    if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      return cookieToken;
    }

    const authHeader = request?.headers?.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    return null;
  }

  private getJwtSecret(): string {
    const jwtConfig = this.configService.get<JwtConfig>('jwt');
    return jwtConfig?.secret || DEFAULT_JWT_SECRET;
  }

  private verifySessionToken(token: string): SessionTokenPayload {
    const [headerPart, payloadPart, signaturePart] = token.split('.');
    if (!headerPart || !payloadPart || !signaturePart) {
      throw new Error('Malformed token');
    }

    const expectedSignature = createHmac('sha256', this.getJwtSecret())
      .update(`${headerPart}.${payloadPart}`)
      .digest();
    const actualSignature = Buffer.from(signaturePart, 'base64url');
    if (
      expectedSignature.length !== actualSignature.length ||
      !timingSafeEqual(expectedSignature, actualSignature)
    ) {
      throw new Error('Invalid token signature');
    }

    const payload = JSON.parse(
      Buffer.from(payloadPart, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;
    if (!payload.sub || !payload.email) {
      throw new Error('Incomplete token payload');
    }
    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
      throw new Error('Token expired');
    }

    return payload;
  }

  private async authenticateBySessionToken(request: any): Promise<User> {
    const token = this.extractSessionToken(request);
    if (!token) {
      throw new UnauthorizedException('Invalid or missing authentication token.');
    }

    let payload: SessionTokenPayload;
    try {
      payload = this.verifySessionToken(token);
    } catch (error) {
      this.logger.debug(`Token verification failed: ${error.message}`);
      throw new UnauthorizedException('Invalid or missing authentication token.');
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
        deletedAt: null,
        isActive: true,
      },
    });

    if (!user || user.email !== payload.email) {
      this.logger.debug('User not found or email mismatch');
      throw new UnauthorizedException('Invalid or missing authentication token.');
    }

    return user;
  }
}
