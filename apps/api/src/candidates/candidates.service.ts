import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { MatchingService } from '../ai/matching.service';
import { AuditService } from '../common/audit.service';
import type { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import { readSettings } from '../settings/tenant-settings';
import type { ApplyInput } from './candidates.controller';
import { readResume } from './resume-file';

const documentFields = { id: true, name: true, mimeType: true, sizeBytes: true, uploadedAt: true } as const;

@Injectable()
export class CandidatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly matching: MatchingService,
    private readonly audit: AuditService
  ) {}

  async apply(dto: ApplyInput, file: { buffer: Buffer; originalname: string; size: number }) {
    const job = await this.prisma.job.findFirst({
      where: { id: dto.jobId, status: 'OPEN' },
      include: { tenant: true },
    });
    if (!job) throw new NotFoundException('This job is no longer open.');
    const { tenantId } = job;
    const existing = await this.prisma.candidateProfile.findUnique({
      where: { tenantId_email: { tenantId, email: dto.email } },
      include: { applications: { where: { jobId: job.id } } },
    });
    if (existing?.applications.length) {
      throw new ConflictException('You have already applied for this job with this email address.');
    }

    const { text, mimeType } = await readResume(file.buffer);
    const profile = await this.matching.parseResume(text, job.skills);
    const forMatching = {
      text,
      skills: profile.resume.skills,
      years: profile.years,
      currentTitle: profile.currentTitle,
    };
    const [score, embedding] = await Promise.all([
      this.matching.score(forMatching, job, readSettings(job.tenant.settings).weights),
      this.ai.embed(text),
    ]);
    const prescreen = this.matching.prescreen(forMatching, job, score, {
      ...(dto.availability ? { availability: dto.availability } : {}),
      ...(dto.salaryExpectation ? { salaryExpectation: dto.salaryExpectation } : {}),
    });

    try {
      await this.prisma.$transaction(async (tx) => {
        // Email addresses are not verified, so a new application never changes an existing profile
        const candidate =
          existing ??
          (await tx.candidateProfile.create({
            data: {
              tenantId,
              email: dto.email,
              firstName: dto.firstName,
              lastName: dto.lastName,
              phone: dto.phone || null,
              location: dto.location || null,
              linkedinUrl: dto.link || null,
              summary: profile.resume.summary || null,
              skills: profile.resume.skills,
              totalExperienceYears: profile.years,
              currentTitle: profile.currentTitle,
              currentCompany: profile.currentCompany,
              parsedResume: profile.resume as unknown as Prisma.InputJsonValue,
            },
          }));
        if (!existing) {
          await tx.$executeRaw`
            UPDATE candidate_profiles SET embedding = ${embedding.vector}::vector, "embeddingModel" = ${embedding.model}
            WHERE id = ${candidate.id}`;
        }
        await tx.candidateDocument.create({
          data: {
            candidateId: candidate.id,
            type: 'RESUME',
            // multer reads file names as latin1
            name: Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 200),
            mimeType,
            sizeBytes: file.size,
            data: file.buffer,
            text,
          },
        });
        await tx.application.create({
          data: {
            jobId: job.id,
            candidateId: candidate.id,
            tenantId,
            matchScore: score.overallScore,
            matchScoreBreakdown: { ...score },
            prescreenSummary: { ...prescreen },
            coverLetterText: dto.coverNote || null,
            source: 'Career Page',
            stageHistory: [{ stage: 'APPLIED', movedByName: 'Career page', movedAt: new Date().toISOString() }],
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already applied with this email address.');
      }
      throw error;
    }
    return { submitted: true };
  }

  findAll(tenantId: string, search?: string) {
    const contains = { contains: search, mode: 'insensitive' as const };
    return this.prisma.candidateProfile.findMany({
      where: {
        tenantId,
        ...(search
          ? {
              OR: [
                { firstName: contains },
                { lastName: contains },
                { email: contains },
                { currentTitle: contains },
                { documents: { some: { text: contains } } },
              ],
            }
          : {}),
      },
      select: {
        id: true, firstName: true, lastName: true, email: true, currentTitle: true,
        totalExperienceYears: true, skills: true, createdAt: true,
        applications: {
          select: { id: true, status: true, matchScore: true, job: { select: { title: true } } },
          orderBy: { matchScore: { sort: 'desc', nulls: 'last' } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async findOne(tenantId: string, id: string) {
    const candidate = await this.prisma.candidateProfile.findFirst({
      where: { id, tenantId },
      include: {
        documents: { select: { ...documentFields, text: true }, orderBy: { uploadedAt: 'desc' } },
        applications: {
          include: {
            job: { select: { id: true, title: true } },
            interviews: { select: { id: true, type: true, round: true, status: true, startAt: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!candidate) throw new NotFoundException('Candidate not found.');
    return candidate;
  }

  async document(tenantId: string, candidateId: string, id: string) {
    const document = await this.prisma.candidateDocument.findFirst({
      where: { id, candidateId, candidate: { tenantId } },
    });
    if (!document) throw new NotFoundException('File not found.');
    return document;
  }

  async purge(user: AuthUser, email: string) {
    const candidate = await this.prisma.candidateProfile.findUnique({
      where: { tenantId_email: { tenantId: user.tenantId, email } },
    });
    if (!candidate) throw new NotFoundException('No candidate has this email address.');
    await this.prisma.$transaction([
      // Keep the record of decisions, but not whose they were
      this.prisma.auditLog.updateMany({
        where: { tenantId: user.tenantId, candidateId: candidate.id },
        data: { subject: 'Deleted candidate', candidateId: null, detail: null },
      }),
      this.prisma.candidateProfile.delete({ where: { id: candidate.id } }),
    ]);
    await this.audit.record(user, 'Deleted candidate data');
    return { deleted: true };
  }
}
