import { Body, Controller, Get, NotFoundException, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import type { MatchScoreBreakdown } from '@talentrix/shared-types';
import { z } from 'zod';
import { AiService } from '../ai/ai.service';
import { overallScore } from '../ai/matching.service';
import { AuditService } from '../common/audit.service';
import { Allow, type AuthUser, CurrentUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { readSettings, settingsUpdateSchema, TEMPLATE_TYPES } from './tenant-settings';

const draftSchema = z.object({
  type: z.enum(TEMPLATE_TYPES),
  applicationId: z.string(),
  subject: z.string().max(300),
  body: z.string().max(10_000),
});

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ai: AiService
  ) {}

  /** Company name and color for the page frame. Every signed-in role needs these. */
  @Get('branding')
  async branding(@CurrentUser() user: AuthUser) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    return { companyName: tenant.name, accentColor: readSettings(tenant.settings).accentColor };
  }

  @Get()
  @Allow('settings:read')
  async read(@CurrentUser() user: AuthUser) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    return {
      companyName: tenant.name,
      ...readSettings(tenant.settings),
      ai: { enabled: this.ai.enabled, provider: this.ai.provider, model: this.ai.model },
    };
  }

  @Put()
  @Allow('settings:write')
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(settingsUpdateSchema)) dto: z.infer<typeof settingsUpdateSchema>
  ) {
    const { companyName, ...changes } = dto;
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    const settings = { ...(tenant.settings as object), ...changes };
    await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { settings: settings as Prisma.InputJsonValue, ...(companyName ? { name: companyName } : {}) },
    });
    if (dto.weights) await this.reweigh(user.tenantId, dto.weights);
    await this.audit.record(user, 'Changed settings', { detail: Object.keys(dto).join(', ') });
    return this.read(user);
  }

  /** New weights apply to every stored score without asking the model again. */
  private async reweigh(tenantId: string, weights: Parameters<typeof overallScore>[1]) {
    const applications = await this.prisma.application.findMany({
      where: { tenantId, matchScore: { not: null } },
      select: { id: true, matchScoreBreakdown: true },
    });
    await this.prisma.$transaction(
      applications.map(({ id, matchScoreBreakdown }) => {
        const parts = matchScoreBreakdown as unknown as MatchScoreBreakdown;
        const score = overallScore(parts, weights);
        return this.prisma.application.update({
          where: { id },
          data: { matchScore: score, matchScoreBreakdown: { ...parts, overallScore: score } },
        });
      })
    );
  }

  /** Recruiters write to candidates, but only administrators change the shared templates. */
  @Get('templates')
  @Allow('applications:update')
  async templates(@CurrentUser() user: AuthUser) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    return { templates: readSettings(tenant.settings).templates, aiEnabled: this.ai.enabled };
  }

  /** Fills a template for one application. A model, when connected, also personalises it. */
  @Post('templates/draft')
  @Allow('applications:update')
  async draft(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(draftSchema)) dto: z.infer<typeof draftSchema>
  ) {
    const application = await this.prisma.application.findFirst({
      where: { id: dto.applicationId, tenantId: user.tenantId },
      include: { candidate: true, job: { include: { tenant: true } } },
    });
    if (!application) throw new NotFoundException('Application not found.');
    const values: Record<string, string> = {
      candidate: application.candidate.firstName,
      job: application.job.title,
      company: application.job.tenant.name,
    };
    const fill = (text: string) =>
      text.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key: string) => values[key] ?? whole);
    const draft = { subject: fill(dto.subject), body: fill(dto.body) };

    const out = await this.ai.json(
      `You personalise a recruiting email. Keep its meaning and length, and mention one relevant detail from the candidate's background where it fits. Never add promises, dates or pay. Use this shape: {"subject": string, "body": string}`,
      { ...draft, type: dto.type, background: application.candidate.summary }
    );
    const personalised =
      typeof out?.['subject'] === 'string' && typeof out['body'] === 'string' && out['body'];
    return {
      to: application.candidate.email,
      ...(personalised ? { subject: out['subject'] as string, body: out['body'] as string } : draft),
      personalised: Boolean(personalised),
    };
  }
}
