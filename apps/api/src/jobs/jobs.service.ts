import { Injectable, NotFoundException } from '@nestjs/common';
import { type Job, type JobStatus, Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { MatchingService } from '../ai/matching.service';
import { AuditService } from '../common/audit.service';
import type { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import { readSettings } from '../settings/tenant-settings';
import type { JobInput } from './jobs.controller';

const publicFields = {
  id: true, title: true, department: true, location: true, workMode: true, employmentType: true,
  seniority: true, description: true, requirements: true, skills: true, salaryRange: true,
  publishedAt: true, tenant: { select: { name: true } },
} satisfies Prisma.JobSelect;

const RESCORE_LIMIT = 20;

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly matching: MatchingService,
    private readonly audit: AuditService
  ) {}

  findPublic() {
    return this.prisma.job.findMany({
      where: { status: 'OPEN' },
      select: publicFields,
      orderBy: { publishedAt: 'desc' },
    });
  }

  async findPublicOne(id: string) {
    const job = await this.prisma.job.findFirst({
      where: { id, status: 'OPEN' },
      select: publicFields,
    });
    if (!job) throw new NotFoundException('This job is no longer open.');
    return job;
  }

  findAll(tenantId: string) {
    return this.prisma.job.findMany({
      where: { tenantId },
      include: { _count: { select: { applications: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const job = await this.prisma.job.findFirst({
      where: { id, tenantId },
      include: { hiringManager: { select: { id: true, name: true } } },
    });
    if (!job) throw new NotFoundException('Job not found.');
    return job;
  }

  async create(user: AuthUser, dto: JobInput) {
    const job = await this.prisma.job.create({
      data: { ...this.toData(dto), tenantId: user.tenantId, hiringManagerId: user.id },
    });
    await this.saveEmbedding(job);
    await this.audit.record(user, 'Created job', { subject: job.title });
    return job;
  }

  async update(user: AuthUser, id: string, dto: JobInput) {
    await this.findOne(user.tenantId, id);
    const job = await this.prisma.job.update({ where: { id }, data: this.toData(dto) });
    await this.saveEmbedding(job);
    await this.audit.record(user, 'Edited job', { subject: job.title });
    return job;
  }

  async updateStatus(user: AuthUser, id: string, status: JobStatus) {
    const job = await this.findOne(user.tenantId, id);
    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        status,
        ...(status === 'OPEN' ? { publishedAt: job.publishedAt ?? new Date(), closedAt: null } : {}),
        ...(status === 'CLOSED' ? { closedAt: new Date() } : {}),
      },
    });
    await this.audit.record(user, `Set job to ${status}`, { subject: job.title });
    return updated;
  }

  async draftDescription(input: { title: string; department: string; seniority: string; skills: string[] }) {
    const out = await this.ai.json(
      `You write clear, specific job descriptions. Use this shape: {"description": string, "requirements": string[], "skills": string[]}. The description is 2-3 short paragraphs of plain text. Give 4-6 requirements and 5-8 short skill names. Do not invent company facts, pay or benefits.`,
      input
    );
    const strings = (value: unknown) =>
      Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string').map((v) => v.slice(0, 300)).slice(0, 10) : [];
    if (out && typeof out['description'] === 'string') {
      return {
        description: out['description'].slice(0, 20_000),
        requirements: strings(out['requirements']),
        skills: strings(out['skills']),
        method: 'ai',
      };
    }
    const skills = input.skills.join(', ');
    return {
      description: `We are looking for a ${input.title}${input.department ? ` to join our ${input.department} team` : ''}. You will own work from the first idea to the result, and work closely with the people who use it.${skills ? `\n\nYou will work with ${skills}.` : ''}`,
      requirements: input.skills.map((skill) => `Practical experience with ${skill}`),
      skills: input.skills,
      method: 'rules',
    };
  }

  /** People who applied, best score first, then similar people who have not applied. */
  async shortlist(tenantId: string, jobId: string) {
    const job = await this.findOne(tenantId, jobId);
    const [applicants, similar] = await Promise.all([
      this.prisma.application.findMany({
        where: { jobId, tenantId },
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true, currentTitle: true, currentCompany: true, skills: true },
          },
        },
        orderBy: [{ matchScore: { sort: 'desc', nulls: 'last' } }, { createdAt: 'asc' }],
      }),
      this.prisma.$queryRaw<
        Array<{ id: string; firstName: string; lastName: string; currentTitle: string | null; skills: string[]; similarity: number }>
      >`
        SELECT c.id, c."firstName", c."lastName", c."currentTitle", c.skills,
               1 - (c.embedding <=> j.embedding) AS similarity
        FROM candidate_profiles c
        JOIN jobs j ON j.id = ${job.id} AND j."embeddingModel" = c."embeddingModel"
        WHERE c."tenantId" = ${tenantId}
          AND NOT EXISTS (SELECT 1 FROM applications a WHERE a."candidateId" = c.id AND a."jobId" = j.id)
        ORDER BY similarity DESC
        LIMIT 5`,
    ]);
    return { applicants, similar: similar.filter((c) => c.similarity > 0.1) };
  }

  async rescore(user: AuthUser, jobId: string) {
    const job = await this.findOne(user.tenantId, jobId);
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    const { weights } = readSettings(tenant.settings);
    const applications = await this.prisma.application.findMany({
      where: { jobId, tenantId: user.tenantId, status: { notIn: ['REJECTED', 'WITHDRAWN', 'HIRED'] } },
      include: {
        candidate: {
          include: { documents: { select: { text: true }, orderBy: { uploadedAt: 'desc' }, take: 1 } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: RESCORE_LIMIT,
    });
    // A few at a time, so a free model plan is not flooded
    for (let i = 0; i < applications.length; i += 4) {
      await Promise.all(
        applications.slice(i, i + 4).map(async ({ id, candidate }) => {
          const breakdown = await this.matching.score(
            {
              text: candidate.documents[0]?.text ?? candidate.summary ?? '',
              skills: candidate.skills,
              years: candidate.totalExperienceYears,
              currentTitle: candidate.currentTitle,
            },
            job,
            weights
          );
          await this.prisma.application.update({
            where: { id },
            data: { matchScore: breakdown.overallScore, matchScoreBreakdown: { ...breakdown } },
          });
        })
      );
    }
    await this.audit.record(user, 'Recalculated match scores', { subject: job.title });
    return { scored: applications.length };
  }

  private toData(dto: JobInput) {
    return { ...dto, salaryRange: dto.salaryRange ?? Prisma.DbNull };
  }

  private async saveEmbedding(job: Job) {
    const { vector, model } = await this.ai.embed(
      [job.title, job.department, job.description, ...job.requirements, ...job.skills].join('\n')
    );
    await this.prisma.$executeRaw`
      UPDATE jobs SET embedding = ${vector}::vector, "embeddingModel" = ${model} WHERE id = ${job.id}`;
  }
}
