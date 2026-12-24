import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AiService } from '../ai/ai.service';
import { Public } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService
  ) {}

  @Public()
  @Get()
  liveness() {
    return { status: 'ok' };
  }

  /** Ready only when the database answers. */
  @Public()
  @Get('ready')
  async readiness() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is not reachable');
    }
    return { status: 'ready', ai: this.ai.enabled };
  }
}
