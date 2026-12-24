'use client';

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DataTable, PageHeader, StatusBadge } from '@talentrix/ui';
import { Briefcase, CalendarCheck, Clock, Sparkles, Users } from 'lucide-react';
import Link from 'next/link';
import { DataState } from '@/components/data-state';
import { MatchBadge } from '@/components/match-badge';
import { useApi, useCan } from '@/lib/api';
import { fullName } from '@/lib/format';
import type { Dashboard, PipelineCard } from '@/lib/types';

const FINISHED = ['HIRED', 'REJECTED', 'WITHDRAWN'];

export default function DashboardPage() {
  const can = useCan();
  const { data, error, mutate } = useApi<Dashboard>('/analytics/dashboard');
  const { data: applications } = useApi<PipelineCard[]>('/applications');
  if (!data) return <DataState error={error} retry={() => void mutate()} />;

  const active = (applications ?? []).filter((a) => !FINISHED.includes(a.status));
  const early = active
    .filter((a) => ['APPLIED', 'SCREENING'].includes(a.status) && (a.matchScore ?? 0) >= 75)
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    .slice(0, 3);

  const stats = [
    { title: 'Open jobs', value: data.openJobs, note: 'Shown on the career page', icon: Briefcase },
    { title: 'Active candidates', value: data.activeCandidates, note: `${data.newThisWeek} applied this week`, icon: Users },
    { title: 'Upcoming interviews', value: data.upcomingInterviews, note: `${data.awaitingScorecards} waiting for a scorecard`, icon: CalendarCheck },
    { title: 'Average time to hire', value: data.timeToHireDays === null ? 'No hires yet' : `${data.timeToHireDays} days`, note: 'From application to hire', icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <PageHeader className="border-b pb-4" title="Talent Acquisition Dashboard" description="Open jobs, active candidates and what needs attention." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title, value, note, icon: Icon }) => (
          <Card key={title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
              <Icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle className="text-xl">Active applications</CardTitle>
              <CardDescription>Most recently updated first</CardDescription>
            </div>
            {can('applications:update') && (
              <Button variant="outline" size="sm" asChild><Link href="/recruitments">View all</Link></Button>
            )}
          </CardHeader>
          <CardContent>
            {applications ? (
              <DataTable
                keyField="id"
                data={active.slice(0, 6)}
                emptyMessage="No active applications."
                columns={[
                  {
                    key: 'candidate', header: 'Candidate',
                    cell: (a) => <Link href={`/candidates/${a.candidate.id}`} className="font-medium text-primary hover:underline">{fullName(a.candidate)}</Link>,
                  },
                  { key: 'job', header: 'Job', cell: (a) => a.job.title },
                  { key: 'status', header: 'Stage', cell: (a) => <StatusBadge status={a.status} /> },
                  { key: 'score', header: 'Match', cell: (a) => <MatchBadge score={a.matchScore} /> },
                ]}
              />
            ) : (
              <DataState />
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/50 bg-primary/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Worth a look</CardTitle>
            </div>
            <CardDescription>Strong matches that are still waiting for review</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {early.map((a) => (
              <Link key={a.id} href={`/candidates/${a.candidate.id}`} className="block space-y-1 rounded-lg border bg-background p-3 hover:border-primary/50">
                <p className="text-sm font-semibold">{fullName(a.candidate)}</p>
                <p className="text-xs text-muted-foreground">{a.matchScore}% match for {a.job.title}</p>
              </Link>
            ))}
            {!early.length && <p className="text-sm text-muted-foreground">No strong matches are waiting for review.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
