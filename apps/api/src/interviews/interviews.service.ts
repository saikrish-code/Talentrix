import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { InterviewStatus, Prisma } from '@prisma/client';
import { MatchingService } from '../ai/matching.service';
import { AuditService } from '../common/audit.service';
import type { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import type { FeedbackInput, ScheduleInput } from './interviews.controller';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OPEN: InterviewStatus[] = ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED', 'IN_PROGRESS'];
const SLOT_HOURS_UTC = [5, 7, 10, 14];
const SLOTS_OFFERED = 8;

const person = { select: { id: true, name: true } } as const;
const include = {
  application: {
    select: {
      id: true,
      candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
      job: { select: { id: true, title: true } },
    },
  },
  panel: { select: { interviewer: person } },
  feedbacks: { include: { interviewer: person } },
} satisfies Prisma.InterviewInclude;

@Injectable()
export class InterviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matching: MatchingService,
    private readonly audit: AuditService
  ) {}

  /** Interviewers see only the interviews they sit on. */
  private visibleTo(user: AuthUser): Prisma.InterviewWhereInput {
    return {
      tenantId: user.tenantId,
      ...(user.role === 'INTERVIEWER' ? { panel: { some: { interviewerId: user.id } } } : {}),
    };
  }

  findAll(user: AuthUser) {
    return this.prisma.interview.findMany({
      where: this.visibleTo(user),
      include,
      orderBy: [{ startAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
      take: 300,
    });
  }

  async findOne(user: AuthUser, id: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, ...this.visibleTo(user) },
      include,
    });
    if (!interview) throw new NotFoundException('Interview not found.');
    return interview;
  }

  async schedule(user: AuthUser, dto: ScheduleInput) {
    const interviewerIds = [...new Set(dto.interviewerIds)];
    const [application, panelSize] = await Promise.all([
      this.prisma.application.findFirst({
        where: { id: dto.applicationId, tenantId: user.tenantId },
        include: { candidate: true, job: true },
      }),
      this.prisma.user.count({
        where: { id: { in: interviewerIds }, tenantId: user.tenantId, status: 'ACTIVE' },
      }),
    ]);
    if (!application) throw new NotFoundException('Application not found.');
    if (panelSize !== interviewerIds.length) throw new BadRequestException('Interviewer not found.');

    const { startAt } = dto;
    if (startAt) await this.assertFree(startAt, dto.durationMinutes, interviewerIds);
    const proposedSlots = startAt ? [] : await this.freeSlots(dto.durationMinutes, interviewerIds);

    const early = ['APPLIED', 'SCREENING', 'SHORTLISTED'].includes(application.status);
    const [interview] = await this.prisma.$transaction([
      this.prisma.interview.create({
        data: {
          applicationId: application.id,
          tenantId: user.tenantId,
          scheduledById: user.id,
          type: dto.type,
          round: dto.round,
          durationMinutes: dto.durationMinutes,
          meetingUrl: dto.meetingUrl || null,
          startAt: startAt ?? null,
          endAt: startAt ? new Date(startAt.getTime() + dto.durationMinutes * MINUTE) : null,
          proposedSlots,
          scheduleToken: startAt ? null : randomBytes(24).toString('base64url'),
          panel: { create: interviewerIds.map((interviewerId) => ({ interviewerId })) },
        },
        include,
      }),
      ...(early
        ? [
            this.prisma.application.update({
              where: { id: application.id },
              data: {
                status: 'INTERVIEW' as const,
                stageHistory: {
                  push: { stage: 'INTERVIEW', movedByName: user.name, movedAt: new Date().toISOString() },
                },
              },
            }),
          ]
        : []),
    ]);
    await this.audit.record(user, 'Scheduled interview', {
      candidateId: application.candidateId,
      subject: `${application.candidate.firstName} ${application.candidate.lastName}`,
      detail: application.job.title,
    });
    return interview;
  }

  async reschedule(user: AuthUser, id: string, startAt: Date) {
    const interview = await this.findOne(user, id);
    this.assertOpen(interview.status);
    await this.assertFree(startAt, interview.durationMinutes, interview.panel.map((p) => p.interviewer.id), id);
    return this.prisma.interview.update({
      where: { id },
      data: {
        startAt,
        endAt: new Date(startAt.getTime() + interview.durationMinutes * MINUTE),
        status: 'RESCHEDULED',
        scheduleToken: null,
        proposedSlots: [],
      },
      include,
    });
  }

  async cancel(user: AuthUser, id: string) {
    const interview = await this.findOne(user, id);
    this.assertOpen(interview.status);
    const { candidate, job } = interview.application;
    const updated = await this.prisma.interview.update({
      where: { id },
      data: { status: 'CANCELLED', scheduleToken: null, proposedSlots: [] },
      include,
    });
    await this.audit.record(user, 'Cancelled interview', {
      candidateId: candidate.id,
      subject: `${candidate.firstName} ${candidate.lastName}`,
      detail: job.title,
    });
    return updated;
  }

  async generateQuestions(user: AuthUser, id: string, competencies: string[]) {
    const interview = await this.findOne(user, id);
    const application = await this.prisma.application.findUniqueOrThrow({
      where: { id: interview.applicationId },
      include: {
        job: true,
        candidate: {
          include: { documents: { select: { text: true }, orderBy: { uploadedAt: 'desc' }, take: 1 } },
        },
      },
    });
    const { questions, method } = await this.matching.interviewQuestions({
      job: application.job,
      resume: application.candidate.documents[0]?.text ?? application.candidate.summary ?? '',
      type: interview.type,
      competencies,
    });
    await this.prisma.interview.update({
      where: { id },
      data: { questions: questions as unknown as Prisma.InputJsonValue },
    });
    return { questions, method };
  }

  async submitFeedback(user: AuthUser, id: string, dto: FeedbackInput) {
    const interview = await this.findOne(user, id);
    if (interview.status === 'CANCELLED') throw new BadRequestException('This interview was cancelled.');
    if (!interview.panel.some((p) => p.interviewer.id === user.id)) {
      throw new BadRequestException('Only interviewers on this panel can submit a scorecard.');
    }
    const data = {
      ...dto,
      overallRating: Math.round(
        (dto.technicalRating + dto.communicationRating + dto.cultureFitRating) / 3
      ),
      submittedAt: new Date(),
    };
    await this.prisma.interviewFeedback.upsert({
      where: { interviewId_interviewerId: { interviewId: id, interviewerId: user.id } },
      create: { ...data, interviewId: id, interviewerId: user.id },
      update: data,
    });

    const submitted = await this.prisma.interviewFeedback.count({ where: { interviewId: id } });
    if (submitted >= interview.panel.length) {
      await this.prisma.interview.update({ where: { id }, data: { status: 'COMPLETED' } });
    }
    const feedbacks = await this.prisma.interviewFeedback.findMany({
      where: { interview: { applicationId: interview.applicationId, status: { not: 'CANCELLED' } } },
      include: { interviewer: person },
    });
    const summary = await this.matching.panelSummary(
      feedbacks.map((f) => ({
        interviewer: f.interviewer.name,
        decision: f.decision,
        ratings: {
          'Technical depth': f.technicalRating,
          Communication: f.communicationRating,
          'Culture and leadership': f.cultureFitRating,
        },
        strengths: f.strengths,
        weaknesses: f.weaknesses,
      }))
    );
    await this.prisma.application.update({
      where: { id: interview.applicationId },
      data: { panelSummary: summary as unknown as Prisma.InputJsonValue },
    });
    return this.findOne(user, id);
  }

  // ─── Candidate self-scheduling ─────────────────────────────

  async openLink(token: string) {
    const interview = await this.prisma.interview.findUnique({
      where: { scheduleToken: token },
      include: {
        application: {
          select: { candidate: { select: { firstName: true } }, job: { select: { title: true, tenant: { select: { name: true } } } } },
        },
        panel: true,
      },
    });
    if (!interview || !OPEN.includes(interview.status)) {
      throw new NotFoundException('This scheduling link is no longer valid.');
    }
    const { candidate, job } = interview.application;
    const slots = interview.startAt
      ? []
      : await this.stillFree(
          interview.proposedSlots,
          interview.durationMinutes,
          interview.panel.map((p) => p.interviewerId)
        );
    return {
      firstName: candidate.firstName,
      jobTitle: job.title,
      company: job.tenant.name,
      type: interview.type,
      durationMinutes: interview.durationMinutes,
      startAt: interview.startAt,
      meetingUrl: interview.startAt ? interview.meetingUrl : null,
      slots,
    };
  }

  async pickSlot(token: string, startAt: Date) {
    const interview = await this.prisma.interview.findUnique({
      where: { scheduleToken: token },
      include: { panel: true },
    });
    if (!interview || !OPEN.includes(interview.status)) {
      throw new NotFoundException('This scheduling link is no longer valid.');
    }
    if (interview.startAt) throw new ConflictException('You have already picked a time.');
    if (!interview.proposedSlots.some((slot) => slot.getTime() === startAt.getTime())) {
      throw new BadRequestException('Please pick one of the offered times.');
    }
    await this.assertFree(startAt, interview.durationMinutes, interview.panel.map((p) => p.interviewerId));
    // Only the first of two simultaneous clicks matches startAt: null
    const { count } = await this.prisma.interview.updateMany({
      where: { id: interview.id, startAt: null },
      data: {
        startAt,
        endAt: new Date(startAt.getTime() + interview.durationMinutes * MINUTE),
        status: 'CONFIRMED',
      },
    });
    if (!count) throw new ConflictException('You have already picked a time.');
    return this.openLink(token);
  }

  // ─── Availability ──────────────────────────────────────────

  private assertOpen(status: InterviewStatus) {
    if (!OPEN.includes(status)) throw new BadRequestException('This interview is already finished or cancelled.');
  }

  private busy(interviewerIds: string[], from: Date, to: Date, exceptId?: string) {
    return this.prisma.interview.findMany({
      where: {
        status: { in: OPEN },
        startAt: { lt: to },
        endAt: { gt: from },
        panel: { some: { interviewerId: { in: interviewerIds } } },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { startAt: true, endAt: true },
    });
  }

  private async assertFree(startAt: Date, minutes: number, interviewerIds: string[], exceptId?: string) {
    if (startAt.getTime() < Date.now()) throw new BadRequestException('Choose a time in the future.');
    const clashes = await this.busy(
      interviewerIds,
      startAt,
      new Date(startAt.getTime() + minutes * MINUTE),
      exceptId
    );
    if (clashes.length) throw new ConflictException('An interviewer already has an interview at that time.');
  }

  private async stillFree(slots: Date[], minutes: number, interviewerIds: string[]) {
    const future = slots.filter((slot) => slot.getTime() > Date.now());
    if (!future.length) return [];
    const last = Math.max(...future.map((slot) => slot.getTime()));
    const busy = await this.busy(interviewerIds, new Date(), new Date(last + minutes * MINUTE));
    return future.filter((slot) => {
      const end = slot.getTime() + minutes * MINUTE;
      return !busy.some((b) => b.startAt!.getTime() < end && b.endAt!.getTime() > slot.getTime());
    });
  }

  /** The next free weekday times, from tomorrow. */
  private async freeSlots(minutes: number, interviewerIds: string[]) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const slots: Date[] = [];
    for (let day = 1; day <= 14; day++) {
      const date = new Date(today.getTime() + day * DAY);
      if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
      for (const hour of SLOT_HOURS_UTC) slots.push(new Date(date.getTime() + hour * 60 * MINUTE));
    }
    const free = (await this.stillFree(slots, minutes, interviewerIds)).slice(0, SLOTS_OFFERED);
    if (!free.length) throw new ConflictException('The panel has no free times in the next two weeks.');
    return free;
  }
}
