import { Injectable } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60_000;
const STAGES = ['APPLIED', 'SCREENING', 'SHORTLISTED', 'INTERVIEW', 'OFFER', 'HIRED'] as const;
const LABELS = {
  APPLIED: 'Applied',
  SCREENING: 'Screened',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  HIRED: 'Hired',
};
const FINISHED = ['HIRED', 'REJECTED', 'WITHDRAWN'];

type History = Array<{ stage: string; movedAt: string }>;
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService
  ) {}

  async dashboard(tenantId: string) {
    const now = new Date();
    const [openJobs, applications, upcomingInterviews, awaitingScorecards] = await Promise.all([
      this.prisma.job.count({ where: { tenantId, status: 'OPEN' } }),
      this.prisma.application.findMany({
        where: { tenantId },
        select: { status: true, createdAt: true, stageHistory: true },
      }),
      this.prisma.interview.count({
        where: { tenantId, startAt: { gt: now }, status: { in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] } },
      }),
      this.prisma.interview.count({
        where: { tenantId, endAt: { lt: now }, status: { in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] } },
      }),
    ]);
    const active = applications.filter((a) => !FINISHED.includes(a.status));
    return {
      openJobs,
      activeCandidates: active.length,
      newThisWeek: applications.filter((a) => a.createdAt.getTime() > now.getTime() - 7 * DAY).length,
      upcomingInterviews,
      awaitingScorecards,
      timeToHireDays: this.timeToHire(applications),
      waitingOverFiveDays: active.filter((a) => this.lastMove(a) < now.getTime() - 5 * DAY).length,
    };
  }

  async summary(tenantId: string) {
    const [applications, decided, interviews] = await Promise.all([
      this.prisma.application.findMany({
        where: { tenantId },
        select: { status: true, source: true, createdAt: true, stageHistory: true, recruiterDecision: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where: { tenantId, action: { in: ['Accepted suggestion', 'Overrode suggestion'] } },
        _count: true,
      }),
      this.prisma.interviewPanel.findMany({
        where: { interview: { tenantId, status: { not: 'CANCELLED' } } },
        select: { interviewer: { select: { name: true } } },
      }),
    ]);
    const total = applications.length;

    // Someone who reached "Offer" also passed every stage before it
    const furthest = applications.map((a) =>
      Math.max(
        0,
        STAGES.indexOf(a.status as (typeof STAGES)[number]),
        ...(a.stageHistory as unknown as History).map((h) => STAGES.indexOf(h.stage as (typeof STAGES)[number]))
      )
    );
    const count = (values: string[]) =>
      Object.entries(
        values.reduce<Record<string, number>>((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {})
      ).sort((a, b) => b[1] - a[1]);
    const accepted = decided.find((d) => d.action === 'Accepted suggestion')?._count ?? 0;
    const overrode = decided.find((d) => d.action === 'Overrode suggestion')?._count ?? 0;

    const summary = {
      applications: total,
      timeToHireDays: this.timeToHire(applications),
      hired: applications.filter((a) => a.status === 'HIRED').length,
      decisions: accepted + overrode,
      suggestionsAcceptedPct: accepted + overrode ? percent(accepted, accepted + overrode) : null,
      funnel: STAGES.map((stage, i) => {
        const reached = furthest.filter((f) => f >= i).length;
        return { stage: LABELS[stage], count: reached, percentage: percent(reached, total) };
      }),
      sources: count(applications.map((a) => a.source ?? 'Unknown')).map(([source, n]) => ({
        source,
        count: n,
        percentage: percent(n, total),
      })),
      interviewers: count(interviews.map((i) => i.interviewer.name)).map(([name, n]) => ({ name, interviews: n })),
    };
    return { ...summary, insight: this.describe(summary), aiEnabled: this.ai.enabled };
  }

  async insights(tenantId: string) {
    const { insight, ...summary } = await this.summary(tenantId);
    const text = await this.ai.text(
      'You explain hiring metrics to an HR lead. Write 3-4 plain sentences: the main trend, the biggest drop-off and one thing to look at. Use only the numbers given, and say so if there are too few to judge. No headings or lists.',
      summary
    );
    return { insight: text ?? insight, method: text ? 'ai' : 'rules' };
  }

  auditLog(tenantId: string) {
    return this.prisma.auditLog.findMany({
      where: { tenantId },
      select: { id: true, actorName: true, action: true, subject: true, detail: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private describe(s: { applications: number; hired: number; funnel: Array<{ stage: string; count: number }>; sources: Array<{ source: string; percentage: number }> }) {
    if (!s.applications) return 'No applications yet. Numbers appear here once people apply.';
    let drop = { from: '', to: '', lost: 0 };
    s.funnel.slice(1).forEach((step, i) => {
      const before = s.funnel[i]!;
      const lost = before.count - step.count;
      if (lost > drop.lost) drop = { from: before.stage, to: step.stage, lost };
    });
    const top = s.sources[0]!;
    return [
      `${s.applications} applications so far, with ${s.hired} hired.`,
      ...(drop.lost ? [`The largest drop is from ${drop.from} to ${drop.to}, where ${drop.lost} have not moved on.`] : []),
      `${top.source} brings in the most people, at ${top.percentage}%.`,
    ].join(' ');
  }

  private lastMove(a: { createdAt: Date; stageHistory: unknown }) {
    const last = (a.stageHistory as History).at(-1);
    return last ? new Date(last.movedAt).getTime() : a.createdAt.getTime();
  }

  private timeToHire(applications: Array<{ status: string; createdAt: Date; stageHistory: unknown }>) {
    const days = applications
      .filter((a) => a.status === 'HIRED')
      .map((a) => (this.lastMove(a) - a.createdAt.getTime()) / DAY);
    return days.length ? Math.round((days.reduce((x, y) => x + y, 0) / days.length) * 10) / 10 : null;
  }
}
