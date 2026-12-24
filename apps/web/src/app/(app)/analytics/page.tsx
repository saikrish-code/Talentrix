'use client';

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader } from '@talentrix/ui';
import { CheckCircle2, Clock, Sparkles, UserCheck, Users } from 'lucide-react';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { api, useAction, useApi } from '@/lib/api';
import type { Summary } from '@/lib/types';

function Bars({ rows, empty }: { rows: Array<{ name: string; value: string; width: number }>; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.name} className="space-y-1">
          <div className="flex justify-between gap-4 text-xs font-medium"><span>{row.name}</span><span className="font-mono">{row.value}</span></div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{ width: `${row.width}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const { busy, run } = useAction();
  const { data: s, error, mutate } = useApi<Summary>('/analytics/summary');
  const [insight, setInsight] = React.useState<string | null>(null);
  if (!s) return <DataState error={error} retry={() => void mutate()} />;

  const most = Math.max(1, ...s.interviewers.map((i) => i.interviews));
  const stats = [
    { title: 'Applications', value: s.applications, note: 'Since the start', icon: Users },
    { title: 'Hired', value: s.hired, note: 'Since the start', icon: UserCheck },
    { title: 'Average time to hire', value: s.timeToHireDays === null ? 'No hires yet' : `${s.timeToHireDays} days`, note: 'From application to hire', icon: Clock },
    { title: 'Suggestions accepted', value: s.suggestionsAcceptedPct === null ? 'No decisions yet' : `${s.suggestionsAcceptedPct}%`, note: `${s.decisions} recruiter ${s.decisions === 1 ? 'decision' : 'decisions'}`, icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader className="border-b pb-4" title="Recruitment Analytics" description="Calculated from the applications, interviews and decisions in Talentrix." />

      <Card className="border-primary/50 bg-primary/5">
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /><CardTitle className="text-lg">Summary</CardTitle></div>
          {s.aiEnabled && (
            <Button
              variant="outline" size="sm" disabled={busy}
              onClick={() => void run(async () => setInsight((await api<{ insight: string }>('/analytics/insights', 'POST')).insight))}
            >
              {busy ? 'Writing' : 'Write with AI'}
            </Button>
          )}
        </CardHeader>
        <CardContent><p className="whitespace-pre-line text-sm leading-relaxed">{insight ?? s.insight}</p></CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title, value, note, icon: Icon }) => (
          <Card key={title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
              <Icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{value}</div><p className="mt-1 text-xs text-muted-foreground">{note}</p></CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-xl">Pipeline funnel</CardTitle><CardDescription>How many candidates reached each stage</CardDescription></CardHeader>
          <CardContent><Bars empty="No applications yet." rows={s.funnel.map((f) => ({ name: f.stage, value: `${f.count} (${f.percentage}%)`, width: f.percentage }))} /></CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-xl">Where applications come from</CardTitle></CardHeader>
            <CardContent><Bars empty="No applications yet." rows={s.sources.map((x) => ({ name: x.source, value: `${x.count} (${x.percentage}%)`, width: x.percentage }))} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-xl">Interviews per person</CardTitle></CardHeader>
            <CardContent><Bars empty="No interviews yet." rows={s.interviewers.map((x) => ({ name: x.name, value: String(x.interviews), width: (x.interviews / most) * 100 }))} /></CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
