import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { EmploymentType, JobStatus, SeniorityLevel, WorkMode } from '@prisma/client';
import { z } from 'zod';
import { Allow, type AuthUser, CurrentUser, Public } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { JobsService } from './jobs.service';

const items = z.array(z.string().trim().min(1).max(300)).max(30);
const money = z.number().int().min(0).max(1_000_000_000);

const jobSchema = z.object({
  title: z.string().trim().min(1).max(150),
  department: z.string().trim().min(1).max(100),
  location: z.object({ city: z.string().trim().max(100), country: z.string().trim().min(1).max(100) }),
  workMode: z.nativeEnum(WorkMode),
  employmentType: z.nativeEnum(EmploymentType),
  seniority: z.nativeEnum(SeniorityLevel),
  description: z.string().trim().min(1).max(20_000),
  requirements: items.default([]),
  skills: items.default([]),
  salaryRange: z
    .object({ min: money, max: money, currency: z.string().length(3) })
    .refine((s) => s.max >= s.min, 'The highest salary must be at least the lowest.')
    .nullable()
    .default(null),
  openings: z.number().int().min(1).max(1000).default(1),
});
export type JobInput = z.infer<typeof jobSchema>;

const statusSchema = z.object({ status: z.nativeEnum(JobStatus) });
const draftSchema = z.object({
  title: z.string().trim().min(1).max(150),
  department: z.string().trim().max(100).default(''),
  seniority: z.nativeEnum(SeniorityLevel),
  skills: items.default([]),
});

@ApiTags('jobs')
@ApiBearerAuth()
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Public()
  @Get('public')
  findPublic() {
    return this.jobs.findPublic();
  }

  @Public()
  @Get('public/:id')
  findPublicOne(@Param('id') id: string) {
    return this.jobs.findPublicOne(id);
  }

  @Get()
  @Allow('jobs:read')
  findAll(@CurrentUser() user: AuthUser) {
    return this.jobs.findAll(user.tenantId);
  }

  @Post('draft')
  @Allow('ai:jd_generate')
  draft(@Body(new ZodPipe(draftSchema)) dto: z.infer<typeof draftSchema>) {
    return this.jobs.draftDescription(dto);
  }

  @Post()
  @Allow('jobs:create')
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(jobSchema)) dto: JobInput) {
    return this.jobs.create(user, dto);
  }

  @Get(':id')
  @Allow('jobs:read')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.jobs.findOne(user.tenantId, id);
  }

  @Get(':id/shortlist')
  @Allow('applications:read')
  shortlist(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.jobs.shortlist(user.tenantId, id);
  }

  @Post(':id/rescore')
  @Allow('ai:match_score')
  rescore(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.jobs.rescore(user, id);
  }

  @Put(':id')
  @Allow('jobs:update')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(jobSchema)) dto: JobInput
  ) {
    return this.jobs.update(user, id, dto);
  }

  @Put(':id/status')
  @Allow('jobs:update')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(statusSchema)) dto: z.infer<typeof statusSchema>
  ) {
    return this.jobs.updateStatus(user, id, dto.status);
  }
}
