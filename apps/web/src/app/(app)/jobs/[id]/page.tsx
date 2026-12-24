'use client';

import type { JobStatus } from '@talentrix/shared-types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, EmptyState, StatusBadge } from '@talentrix/ui';
import { ExternalLink, Sparkles, Users } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { JobForm } from '@/components/job-form';
import { JobStatusBadge } from '@/components/job-status';
import { MatchBadge } from '@/components/match-badge';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { fullName, label, place, salary } from '@/lib/format';
import type { Job, Shortlist } from '@/lib/types';

const NEXT: Record<JobStatus, Array<{ to: string; text: string }>> = {
  DRAFT: [{ to: 'OPEN', text: 'Publish' }, { to: 'ARCHIVED', text: 'Archive' }],
  OPEN: [{ to: 'PAUSED', text: 'Pause' }, { to: 'CLOSED', text: 'Close' }],
  PAUSED: [{ to: 'OPEN', text: 'Reopen' }, { to: 'CLOSED', text: 'Close' }],
  CLOSED: [{ to: 'OPEN', text: 'Reopen' }, { to: 'ARCHIVED', text: 'Archive' }],
  ARCHIVED: [{ to: 'DRAFT', text: 'Restore as draft' }],
};
const DONE: Record<string, string> = {
  OPEN: 'The job is on the career page', PAUSED: 'Job paused', CLOSED: 'Job closed', ARCHIVED: 'Job archived', DRAFT: 'Job restored',
};

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const can = useCan();
  const { busy, run } = useAction();
  const { data: job, error, mutate } = useApi<Job>(`/jobs/${params.id}`);
  const { data: list, error: listError, mutate: reload } = useApi<Shortlist>(`/jobs/${params.id}/shortlist`);
  const [editing, setEditing] = React.useState(false);
  const [explained, setExplained] = React.useState<Shortlist['applicants'][number] | null>(null);
  if (!job) return <DataState error={error} retry={() => void mutate()} />;

  const breakdown = explained?.matchScoreBreakdown;
  const pay = salary(job.salaryRange);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
            <JobStatusBadge status={job.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {[job.department, place(job.location), label(job.workMode), label(job.employmentType), pay].filter(Boolean).join(' • ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {job.status === 'OPEN' && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/careers/${job.id}/apply`} target="_blank"><ExternalLink /> Public page</Link>
            </Button>
          )}
          {can('jobs:update') && (
            <>
              {NEXT[job.status].map(({ to, text }) => (
                <Button
                  key={to} variant="outline" size="sm" disabled={busy}
                  onClick={() => void run(async () => {
                    await api(`/jobs/${job.id}/status`, 'PUT', { status: to });
                    await mutate();
                  }, DONE[to])}
                >
                  {text}
                </Button>
              ))}
              <Button size="sm" onClick={() => setEditing(true)}>Edit job</Button>
            </>
          )}
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">About the job</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="whitespace-pre-line leading-relaxed">{job.description}</p>
          {job.requirements.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {job.requirements.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap gap-1.5">
            {job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight">Applicants, best match first</h2>
        </div>
        {can('ai:match_score') && !!list?.applicants.length && (
          <Button
            variant="outline" size="sm" disabled={busy}
            onClick={() => void run(async () => {
              await api(`/jobs/${job.id}/rescore`, 'POST');
              await reload();
            }, 'Match scores updated')}
          >
            {busy ? 'Working' : 'Recalculate scores'}
          </Button>
        )}
      </div>

      {!list && <DataState error={listError} retry={() => void reload()} />}
      {list && !list.applicants.length && (
        <EmptyState icon={<Users className="h-5 w-5" />} title="No applicants yet" description={job.status === 'OPEN' ? 'People can apply from the career page.' : 'Publish the job so people can apply.'} />
      )}
      <div className="space-y-4">
        {list?.applicants.map((a) => (
          <Card key={a.id}>
            <CardHeader className="flex flex-col gap-3 space-y-0 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/candidates/${a.candidate.id}`} className="font-semibold text-primary hover:underline">{fullName(a.candidate)}</Link>
                  <MatchBadge score={a.matchScore} />
                  <StatusBadge status={a.status} />
                </div>
                <CardDescription>{[a.candidate.currentTitle, a.candidate.currentCompany].filter(Boolean).join(' at ')}</CardDescription>
              </div>
              {a.matchScoreBreakdown && (
                <Button variant="outline" size="sm" className="self-start" onClick={() => setExplained(a)}>Why this score?</Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {a.candidate.skills.slice(0, 10).map((s) => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}
            </CardContent>
          </Card>
        ))}
      </div>

      {!!list?.similar.length && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Others in your database</CardTitle>
            <CardDescription>People who have not applied for this job, ordered by how closely their resume matches it</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {list.similar.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <Link href={`/candidates/${c.id}`} className="font-medium text-primary hover:underline">{fullName(c)}</Link>
                  <p className="truncate text-xs text-muted-foreground">{c.currentTitle}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{Math.round(c.similarity * 100)}% similar</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <JobForm open={editing} onOpenChange={setEditing} job={job} onSaved={() => { setEditing(false); void mutate(); }} />

      <Dialog open={!!explained} onOpenChange={() => setExplained(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Match for {explained && fullName(explained.candidate)}</DialogTitle>
            <DialogDescription>
              {breakdown?.method === 'ai' ? 'Scored by the connected AI model. Check it against the resume.' : 'Scored by rules: listed skills, stated years and job level.'}
            </DialogDescription>
          </DialogHeader>
          {breakdown && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Overall', breakdown.overallScore], ['Skills', breakdown.skillsMatch],
                  ['Experience', breakdown.experienceMatch], ['Seniority', breakdown.seniorityMatch],
                ].map(([name, value]) => (
                  <div key={name} className="rounded-lg border bg-card p-3">
                    <p className="text-xs text-muted-foreground">{name}</p>
                    <p className="font-mono text-xl font-bold">{value}%</p>
                  </div>
                ))}
              </div>
              <p className="rounded-lg border bg-muted/30 p-3 text-sm leading-relaxed">{breakdown.rationale}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
