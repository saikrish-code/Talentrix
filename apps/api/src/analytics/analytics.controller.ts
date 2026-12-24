import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Allow, type AuthUser, CurrentUser } from '../common/auth';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Counts for the dashboard. Interviewers get them too. */
  @Get('dashboard')
  @Allow('interviews:read')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.analytics.dashboard(user.tenantId);
  }

  @Get('summary')
  @Allow('reports:read')
  summary(@CurrentUser() user: AuthUser) {
    return this.analytics.summary(user.tenantId);
  }

  @Post('insights')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Allow('reports:read')
  insights(@CurrentUser() user: AuthUser) {
    return this.analytics.insights(user.tenantId);
  }

  @Get('audit-log')
  @Allow('settings:read')
  auditLog(@CurrentUser() user: AuthUser) {
    return this.analytics.auditLog(user.tenantId);
  }
}
