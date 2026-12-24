'use client';

import { ApplicationStatus } from '@talentrix/shared-types';
import { Avatar, AvatarFallback, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label, NativeSelect, StatusBadge, WaitingDot } from '@talentrix/ui';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, DollarSign, PauseCircle, ThumbsUp, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { Marked } from '@/components/marked';
import { MatchBadge } from '@/components/match-badge';
import { ResumeViewer } from '@/components/resume-viewer';
import { ScheduleDialog } from '@/components/schedule-dialog';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { date, dateTime, fullName, initials, label } from '@/lib/format';
import type { Candidate, Decision, Job } from '@/lib/types';

const DECISIONS: Array<{ value: Decision; text: string; icon: typeof ThumbsUp }> = [
  { value: 'RECOMMEND', text: 'Recommend', icon: ThumbsUp },
  { value: 'HOLD', text: 'Hold', icon: PauseCircle },
  { value: 'REJECT', text: 'Reject', icon: XCircle },
];

const heading = 'text-sm font-medium';

function Points({ title, items, good }: { title: string; items: string[]; good?: boolean }) {
  if (!items.length) return null;
  const Icon = good ? CheckCircle2 : AlertCircle;
  return (
    <div className="space-y-2">
      <p className={heading}>{title}</p>
      <ul className="space-y-1.5 text-sm text-muted-foreground">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${good ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`} /> {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CandidateProfilePage() {
  const params = useParams<{ id: string }>();
  const can = useCan();
  const { busy, run } = useAction();
  const { data: c, error, mutate } = useApi<Candidate>(`/candidates/${params.id}`);
  const [applicationId, setApplicationId] = React.useState('');
  const [scheduling, setScheduling] = React.useState(false);
  const application = c?.applications.find((a) => a.id === applicationId) ?? c?.applications[0];
  const { data: job } = useApi<Job>(application && can('jobs:read') ? `/jobs/${application.job.id}` : null);
  if (!c) return <DataState error={error} retry={() => void mutate()} />;

  const prescreen = application?.prescreenSummary;
  const panel = application?.panelSummary;
  const breakdown = application?.matchScoreBreakdown;
  const wanted = new Set(job?.skills.map((s) => s.toLowerCase()));
  const isWanted = (skill: string) => wanted.has(skill.toLowerCase());

  const change = (path: string, body: unknown, done: string) =>
    void run(async () => {
      await api(path, 'POST', body);
      await mutate();
    }, done);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="h-14 w-14"><AvatarFallback className="text-lg">{initials(fullName(c))}</AvatarFallback></Avatar>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-semibold tracking-tight">{fullName(c)}</h1>
              {application && <MatchBadge score={application.matchScore} />}
              {application && <StatusBadge status={application.status} />}
            </div>
            <p className="text-sm text-muted-foreground">
              {[[c.currentTitle, c.currentCompany].filter(Boolean).join(' at '), c.location].filter(Boolean).join(' • ')}
            </p>
            <p className="flex flex-wrap gap-x-4 text-sm">
              <a href={`mailto:${c.email}`} className="text-primary hover:underline">{c.email}</a>
              {c.phone && <a href={`tel:${c.phone}`} className="text-primary hover:underline">{c.phone}</a>}
              {c.linkedinUrl && <a href={c.linkedinUrl} target="_blank" rel="noreferrer nofollow" className="text-primary hover:underline">Profile link</a>}
            </p>
          </div>
        </div>
        {application && (
          <div className="flex flex-wrap items-end gap-3">
            {c.applications.length > 1 && (
              <div className="space-y-1">
                <Label htmlFor="application" className="text-xs">Application</Label>
                <NativeSelect id="application" className="h-9" value={application.id} onChange={(e) => setApplicationId(e.target.value)}>
                  {c.applications.map((a) => <option key={a.id} value={a.id}>{a.job.title}</option>)}
                </NativeSelect>
              </div>
            )}
            {can('applications:move_stage') && (
              <div className="space-y-1">
                <Label htmlFor="stage" className="text-xs">Stage</Label>
                <NativeSelect
                  id="stage" className="h-9" value={application.status} disabled={busy}
                  onChange={(e) => change('/applications/move', { ids: [application.id], status: e.target.value }, 'Stage updated')}
                >
                  {Object.values(ApplicationStatus).map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </NativeSelect>
              </div>
            )}
            {can('interviews:schedule') && <Button size="sm" onClick={() => setScheduling(true)}>Schedule interview</Button>}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          {panel && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Panel summary</CardTitle>
                  <Badge variant="outline">{label(panel.overallRecommendation)}</Badge>
                </div>
                <CardDescription>From {panel.interviewers} {panel.interviewers === 1 ? 'scorecard' : 'scorecards'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {panel.disagreements.length > 0 && (
                  <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
                    <p className="text-sm">The interviewers disagree. Talk it through before you decide.</p>
                  </div>
                )}
                <Points title="Disagreement" items={panel.disagreements} />
                <Points title="Agreement" items={panel.agreements} good />
                <Points title="Strengths" items={panel.strengths} good />
                <Points title="Concerns" items={panel.concerns} />
              </CardContent>
            </Card>
          )}

          {application && prescreen && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>First review for {application.job.title}</CardTitle>
                <CardDescription>A suggestion from the resume. A person makes the decision.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {breakdown && (
                  <div className="flex flex-col gap-5 border-y py-5 sm:flex-row sm:items-start">
                    <p className="shrink-0 font-display text-5xl font-semibold tracking-tight">
                      {breakdown.overallScore >= 75 ? <Marked>{breakdown.overallScore}%</Marked> : `${breakdown.overallScore}%`}
                    </p>
                    <div className="min-w-0 flex-1 space-y-3">
                      <p className="text-sm leading-relaxed">{breakdown.rationale}</p>
                      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                        {[['Skills', breakdown.skillsMatch], ['Experience', breakdown.experienceMatch], ['Seniority', breakdown.seniorityMatch]].map(([name, value]) => (
                          <div key={name} className="flex gap-2"><dt className="text-muted-foreground">{name}</dt><dd className="font-medium tabular-nums">{value}%</dd></div>
                        ))}
                      </dl>
                    </div>
                  </div>
                )}
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  {[
                    { name: 'Availability', value: prescreen.availability, icon: Clock },
                    { name: 'Salary expectation', value: prescreen.salaryExpectation, icon: DollarSign },
                  ].map(({ name, value, icon: Icon }) => (
                    <div key={name} className="flex items-center gap-2 rounded-md border p-3">
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">{name}</p>
                        <p className="font-medium">{value ?? 'Not given'}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Points title="Strengths" items={prescreen.keyStrengths} good />
                <Points title="Concerns" items={prescreen.concerns} />
                <div className="space-y-2 border-t pt-4">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    {!application.recruiterDecision && <WaitingDot />}
                    Suggested: {label(prescreen.suggestion)}. {application.recruiterDecision ? `Decided: ${label(application.recruiterDecision)}` : 'No decision yet'}
                  </p>
                  {can('applications:update') && (
                    <div className="flex flex-wrap gap-2">
                      {DECISIONS.map(({ value, text, icon: Icon }) => (
                        <Button
                          key={value} size="sm" className="flex-1" disabled={busy}
                          variant={application.recruiterDecision !== value ? 'outline' : value === 'REJECT' ? 'destructive' : 'default'}
                          aria-pressed={application.recruiterDecision === value}
                          onClick={() => change(`/applications/${application.id}/decision`, { decision: value }, `Decision saved: ${text}`)}
                        >
                          <Icon /> {text}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Profile from the resume</CardTitle>
              {c.totalExperienceYears !== null && <CardDescription>{c.totalExperienceYears} years of experience</CardDescription>}
            </CardHeader>
            <CardContent className="space-y-6">
              {c.summary && <div className="space-y-2"><h3 className={heading}>Summary</h3><p className="text-sm leading-relaxed">{c.summary}</p></div>}
              <div className="space-y-2">
                <h3 className={heading}>Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {c.skills.map((s) => <Badge key={s} variant={isWanted(s) ? 'marker' : 'secondary'}>{s}</Badge>)}
                  {!c.skills.length && <p className="text-sm text-muted-foreground">No known skills found. Please read the resume.</p>}
                </div>
                {c.skills.some(isWanted) && <p className="text-xs text-muted-foreground">Highlighted skills are ones the job asks for</p>}
              </div>
              {!!c.parsedResume?.experience.length && (
                <div className="space-y-3">
                  <h3 className={heading}>Work experience</h3>
                  {c.parsedResume.experience.map((e, i) => (
                    <div key={i} className="space-y-1 border-l pl-4">
                      <p className="text-sm font-medium">{[e.title, e.company].filter(Boolean).join(', ')}</p>
                      {e.startDate && <p className="tabular-nums text-xs text-muted-foreground">{e.startDate} to {e.endDate ?? 'present'}</p>}
                      <p className="text-sm leading-relaxed text-muted-foreground">{e.description}</p>
                    </div>
                  ))}
                </div>
              )}
              {!!c.parsedResume?.education.length && (
                <div className="space-y-2">
                  <h3 className={heading}>Education</h3>
                  {c.parsedResume.education.map((e, i) => (
                    <p key={i} className="text-sm">{[e.degree, e.field, e.institution].filter(Boolean).join(', ')}</p>
                  ))}
                </div>
              )}
              {application?.coverLetterText && (
                <div className="space-y-2">
                  <h3 className={heading}>Cover note</h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed">{application.coverLetterText}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {application && (
            <Card>
              <CardHeader>
                <CardTitle>Interviews and history</CardTitle>
                <CardDescription>Applied {date(application.createdAt)}{application.source ? ` through ${application.source}` : ''}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {application.interviews.map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                    <div>
                      <Link href={`/interviews/${i.id}`} className="font-medium hover:underline">{label(i.type)}, round {i.round}</Link>
                      <p className="text-xs text-muted-foreground">{i.startAt ? dateTime(i.startAt) : 'Waiting for the candidate to pick a time'}</p>
                    </div>
                    <Badge variant="outline">{label(i.status)}</Badge>
                  </div>
                ))}
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {[...application.stageHistory].reverse().map((s, i) => (
                    <li key={i}>{label(s.stage)}: {date(s.movedAt)}, {s.movedByName}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="min-w-0"><ResumeViewer candidateId={c.id} document={c.documents[0]} /></div>
      </div>

      {application && (
        <ScheduleDialog open={scheduling} onOpenChange={setScheduling} applicationId={application.id} onScheduled={() => void mutate()} />
      )}
    </div>
  );
}
