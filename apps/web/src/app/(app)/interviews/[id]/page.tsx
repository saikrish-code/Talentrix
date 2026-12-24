'use client';

import { InterviewDecision } from '@talentrix/shared-types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, NativeSelect, Textarea, toast } from '@talentrix/ui';
import { Briefcase, CalendarDays, Save, Sparkles, User, Video } from 'lucide-react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { InterviewStatusBadge, isOpen } from '@/components/interview-status';
import { ScheduleLink } from '@/components/schedule-link';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { dateTime, fullName, label, localInput } from '@/lib/format';
import type { Interview } from '@/lib/types';

const RATINGS = [
  ['technicalRating', 'Technical depth'],
  ['communicationRating', 'Communication'],
  ['cultureFitRating', 'Culture and leadership'],
] as const;

export default function InterviewPage() {
  const params = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { data, error, mutate } = useApi<Interview>(`/interviews/${params.id}`);
  if (!data || !session) return <DataState error={error} retry={() => void mutate()} />;
  return <InterviewKit interview={data} userId={session.user.id} reload={() => mutate()} />;
}

function InterviewKit({ interview, userId, reload }: { interview: Interview; userId: string; reload: () => Promise<unknown> }) {
  const can = useCan();
  const { busy, run } = useAction();
  const { candidate, job } = interview.application;
  const mine = interview.feedbacks.find((f) => f.interviewer.id === userId);
  const open = isOpen(interview.status);
  const mayScore = interview.status !== 'CANCELLED' && interview.panel.some((p) => p.interviewer.id === userId);
  // Interviewers score before they read what others wrote
  const others = mayScore && !mine ? [] : interview.feedbacks.filter((f) => f.interviewer.id !== userId);

  const [ratings, setRatings] = React.useState({
    technicalRating: mine?.technicalRating ?? 0,
    communicationRating: mine?.communicationRating ?? 0,
    cultureFitRating: mine?.cultureFitRating ?? 0,
  });
  const [strengths, setStrengths] = React.useState(mine?.strengths ?? '');
  const [weaknesses, setWeaknesses] = React.useState(mine?.weaknesses ?? '');
  const [notes, setNotes] = React.useState(mine?.notes ?? '');
  const [decision, setDecision] = React.useState<string>(mine?.decision ?? '');
  const [questionNotes, setQuestionNotes] = React.useState<Record<string, string>>(mine?.questionNotes ?? {});
  const [topics, setTopics] = React.useState('');
  const [newTime, setNewTime] = React.useState(() => localInput(interview.startAt ? new Date(interview.startAt) : new Date(Date.now() + 86_400_000)));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (RATINGS.some(([key]) => !ratings[key])) {
      toast({ title: 'Please give all three ratings first', variant: 'destructive' });
      return;
    }
    void run(async () => {
      await api(`/interviews/${interview.id}/feedback`, 'POST', { ...ratings, strengths, weaknesses, notes, decision, questionNotes });
      await reload();
    }, 'Scorecard saved');
  };

  const generate = () =>
    run(async () => {
      const { method } = await api<{ method: string }>(`/interviews/${interview.id}/questions`, 'POST', {
        competencies: topics.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8),
      });
      await reload();
      toast(method === 'ai'
        ? { title: 'Questions ready' }
        : { title: 'Standard questions added', description: "No AI model is connected, so these come from the job's skills." });
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{label(interview.type)}, round {interview.round}</h1>
            <InterviewStatusBadge interview={interview} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" /> <Link href={`/candidates/${candidate.id}`} className="text-primary hover:underline">{fullName(candidate)}</Link></span>
            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {job.title}</span>
            <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {interview.startAt ? dateTime(interview.startAt) : 'Time not picked yet'}, {interview.durationMinutes} minutes</span>
          </div>
          <p className="text-sm text-muted-foreground">Panel: {interview.panel.map((p) => p.interviewer.name).join(', ')}</p>
        </div>
        {interview.meetingUrl && open && (
          <Button variant="outline" size="sm" asChild><a href={interview.meetingUrl} target="_blank" rel="noreferrer"><Video /> Join meeting</a></Button>
        )}
      </div>

      {open && can('interviews:schedule') && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Scheduling</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {interview.scheduleToken && !interview.startAt && <ScheduleLink interview={interview} />}
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-2">
                <Label htmlFor="new-time">{interview.startAt ? 'New time' : 'Or set the time yourself'}</Label>
                <Input id="new-time" type="datetime-local" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
              </div>
              <Button
                variant="outline" disabled={busy || !newTime}
                onClick={() => void run(async () => {
                  await api(`/interviews/${interview.id}/reschedule`, 'POST', { startAt: new Date(newTime).toISOString() });
                  await reload();
                }, 'Interview time saved')}
              >
                {interview.startAt ? 'Reschedule' : 'Set time'}
              </Button>
              <Button
                variant="ghost" className="text-destructive" disabled={busy}
                onClick={() => window.confirm('Cancel this interview? This cannot be undone.') && void run(async () => {
                  await api(`/interviews/${interview.id}/cancel`, 'POST');
                  await reload();
                }, 'Interview cancelled')}
              >
                Cancel interview
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Please tell the candidate and the panel about any change. Talentrix does not send emails.</p>
          </CardContent>
        </Card>
      )}

      {can('ai:interview_questions') && (
        <Card className="bg-muted/30">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Interview questions</CardTitle>
            </div>
            <CardDescription>Based on the job, the resume and the topics you name</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <Input aria-label="Topics" placeholder="Topics, separated by commas (optional)" value={topics} onChange={(e) => setTopics(e.target.value)} />
            <Button className="shrink-0" onClick={() => void generate()} disabled={busy}>{busy ? 'Working' : interview.questions ? 'Write new questions' : 'Write questions'}</Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <h2 className="text-lg font-bold tracking-tight">Questions</h2>
          {interview.questions?.map((q, i) => (
            <Card key={q.question}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{q.category}</Badge>
                  <span className="font-mono text-xs text-muted-foreground">{i + 1} of {interview.questions?.length}</span>
                </div>
                <CardTitle className="pt-1 text-base font-semibold leading-snug">{q.question}</CardTitle>
                <CardDescription>Listen for: {q.expectedAnswerGuide}</CardDescription>
              </CardHeader>
              {mayScore && (
                <CardContent className="space-y-1">
                  <Label htmlFor={`q-${i}`} className="text-xs">Your notes</Label>
                  {/* Kept by question text, so new questions never inherit old notes */}
                  <Textarea id={`q-${i}`} rows={2} maxLength={5000} value={questionNotes[q.question.slice(0, 200)] ?? ''} onChange={(e) => setQuestionNotes((old) => ({ ...old, [q.question.slice(0, 200)]: e.target.value }))} />
                </CardContent>
              )}
            </Card>
          ))}
          {!interview.questions && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No questions yet.</p>}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight">Scorecard</h2>
          {mayScore ? (
            <Card>
              <CardHeader><CardTitle className="text-base">Your ratings, 1 to 5</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={save} className="space-y-4">
                  {RATINGS.map(([key, name]) => (
                    <fieldset key={key} className="space-y-1.5">
                      <legend className="text-sm font-medium">{name}</legend>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n} type="button" aria-pressed={ratings[key] === n} aria-label={`${name}: ${n} out of 5`}
                            onClick={() => setRatings((r) => ({ ...r, [key]: n }))}
                            className={`h-9 flex-1 rounded border text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${ratings[key] >= n ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground'}`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                  <div className="space-y-2 border-t pt-4"><Label htmlFor="strengths">Strengths</Label><Textarea id="strengths" rows={2} maxLength={3000} value={strengths} onChange={(e) => setStrengths(e.target.value)} /></div>
                  <div className="space-y-2"><Label htmlFor="weaknesses">Concerns</Label><Textarea id="weaknesses" rows={2} maxLength={3000} value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} /></div>
                  <div className="space-y-2"><Label htmlFor="notes">Other notes</Label><Textarea id="notes" rows={2} maxLength={10000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
                  <div className="space-y-2">
                    <Label htmlFor="decision">Recommendation</Label>
                    <NativeSelect id="decision" value={decision} onChange={(e) => setDecision(e.target.value)} required>
                      <option value="" disabled>Choose one</option>
                      {Object.values(InterviewDecision).map((d) => <option key={d} value={d}>{label(d)}</option>)}
                    </NativeSelect>
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}><Save /> {mine ? 'Update scorecard' : 'Save scorecard'}</Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <p className="text-sm text-muted-foreground">{interview.status === 'CANCELLED' ? 'This interview was cancelled.' : 'Only interviewers on this panel can fill in a scorecard.'}</p>
          )}
          {mayScore && !mine && interview.feedbacks.length > 0 && (
            <p className="text-sm text-muted-foreground">Other scorecards appear after you save yours.</p>
          )}
          {others.map((f) => (
            <Card key={f.interviewer.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{f.interviewer.name}</CardTitle>
                  <Badge variant="outline">{label(f.decision)}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {RATINGS.map(([key, name]) => (
                  <p key={key} className="flex justify-between"><span className="text-muted-foreground">{name}</span><span className="font-mono">{f[key]}/5</span></p>
                ))}
                {f.strengths && <p><span className="font-medium">Strengths:</span> {f.strengths}</p>}
                {f.weaknesses && <p><span className="font-medium">Concerns:</span> {f.weaknesses}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
