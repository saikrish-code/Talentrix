import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';
import { AuditService } from '../common/audit.service';
import { Allow, type AuthUser, CurrentUser } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { PrismaService } from '../prisma/prisma.service';

const moveSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
  status: z.nativeEnum(ApplicationStatus),
});
const decisionSchema = z.object({ decision: z.enum(['RECOMMEND', 'HOLD', 'REJECT']) });

const include = {
  candidate: { select: { id: true, firstName: true, lastName: true } },
  job: { select: { id: true, title: true } },
} as const;

@ApiTags('applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  @Get()
  @Allow('applications:read')
  findAll(@CurrentUser() user: AuthUser) {
    return this.prisma.application.findMany({
      where: { tenantId: user.tenantId },
      select: {
        id: true, status: true, matchScore: true, stageHistory: true, createdAt: true, updatedAt: true,
        ...{ candidate: include.candidate, job: include.job },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    });
  }

  /** Moves one or many applications. All of them move, or none do. */
  @Post('move')
  @Allow('applications:move_stage')
  async move(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(moveSchema)) dto: z.infer<typeof moveSchema>
  ) {
    const ids = [...new Set(dto.ids)];
    const applications = await this.prisma.application.findMany({
      where: { id: { in: ids }, tenantId: user.tenantId },
      include,
    });
    if (applications.length !== ids.length) throw new NotFoundException('Application not found.');
    const moving = applications.filter((a) => a.status !== dto.status);
    await this.prisma.$transaction(
      moving.map((a) =>
        this.prisma.application.update({
          where: { id: a.id },
          data: {
            status: dto.status,
            stageHistory: {
              push: { stage: dto.status, movedByName: user.name, movedAt: new Date().toISOString() },
            },
          },
        })
      )
    );
    for (const a of moving) {
      await this.audit.record(user, `Moved to ${dto.status}`, {
        candidateId: a.candidate.id,
        subject: `${a.candidate.firstName} ${a.candidate.lastName}`,
        detail: a.job.title,
      });
    }
    return { moved: moving.length };
  }

  /** Records a person's decision next to the suggestion. The stage follows from it. */
  @Post(':id/decision')
  @Allow('applications:update')
  async decide(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(decisionSchema)) dto: z.infer<typeof decisionSchema>
  ) {
    const application = await this.prisma.application.findFirst({
      where: { id, tenantId: user.tenantId },
      include,
    });
    if (!application) throw new NotFoundException('Application not found.');
    const suggestion = (application.prescreenSummary as { suggestion?: string } | null)?.suggestion;
    const early = application.status === 'APPLIED' || application.status === 'SCREENING';
    const status =
      dto.decision === 'REJECT'
        ? 'REJECTED'
        : dto.decision === 'RECOMMEND' && (early || application.status === 'REJECTED')
          ? 'SHORTLISTED'
          : application.status;
    await this.prisma.application.update({
      where: { id },
      data: {
        recruiterDecision: dto.decision,
        ...(status !== application.status
          ? {
              status,
              stageHistory: {
                push: { stage: status, movedByName: user.name, movedAt: new Date().toISOString() },
              },
            }
          : {}),
      },
    });
    await this.audit.record(
      user,
      !suggestion
        ? `Decided ${dto.decision}`
        : suggestion === dto.decision
          ? 'Accepted suggestion'
          : 'Overrode suggestion',
      {
        candidateId: application.candidate.id,
        subject: `${application.candidate.firstName} ${application.candidate.lastName}`,
        detail: `${application.job.title}: ${suggestion ? `suggested ${suggestion}, ` : ''}decided ${dto.decision}`,
      }
    );
    return { decision: dto.decision, status };
  }
}
