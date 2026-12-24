import { Global, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from './auth';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    user: AuthUser,
    action: string,
    about: { candidateId?: string; subject?: string; detail?: string } = {}
  ) {
    return this.prisma.auditLog.create({
      data: { tenantId: user.tenantId, actorId: user.id, actorName: user.name, action, ...about },
    });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
