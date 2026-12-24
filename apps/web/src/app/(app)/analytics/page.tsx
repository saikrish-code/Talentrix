'use client';

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader } from '@talentrix/ui';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { StatCard } from '@/components/stat-card';
import { api, useAction, useApi } from '@/lib/api';
import type { Summary } from '@/lib/types';

function Bars({ rows, empty, main }: { rows: Array<{ name: string; value: string; width: number }>; empty: string; main?: boolean }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.name} className="space-y-1">
          <div className="flex justify-between gap-4 text-sm"><span>{row.name}</span><span className="tabular-nums text-muted-foreground">{row.value}</span></div>
          <div className={`w-full overflow-hidden rounded bg-secondary ${main ? 'h-3' : 'h-1.5'}`}><div className={`h-full rounded ${main ? 'bg-primary' : 'bg-muted-foreground/60'}`} style={{ width: `${row.width}%` }} /></div>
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
    { title: 'Applications', value: s.applications, note: 'Since the start' },
    { title: 'Hired', value: s.hired, note: 'Since the start' },
    { title: 'Average time to hire', value: s.timeToHireDays === null ? null : `${s.timeToHireDays} days`, empty: 'No hires yet', note: 'From application to hire' },
    { title: 'Suggestions accepted', value: s.suggestionsAcceptedPct === null ? null : `${s.suggestionsAcceptedPct}%`, empty: 'No decisions yet', note: `${s.decisions} recruiter ${s.decisions === 1 ? 'decision' : 'decisions'}` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader className="border-b pb-4" title="Analytics" description="Calculated from the applications, interviews and decisions in Talentrix" />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <CardTitle>Summary</CardTitle>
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
        {stats.map((x) => <StatCard key={x.title} {...x} />)}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Pipeline funnel</CardTitle><CardDescription>How many candidates reached each stage</CardDescription></CardHeader>
          <CardContent><Bars main empty="No applications yet" rows={s.funnel.map((f) => ({ name: f.stage, value: `${f.count} (${f.percentage}%)`, width: f.percentage }))} /></CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Where applications come from</CardTitle></CardHeader>
            <CardContent><Bars empty="No applications yet" rows={s.sources.map((x) => ({ name: x.source, value: `${x.count} (${x.percentage}%)`, width: x.percentage }))} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Interviews per person</CardTitle></CardHeader>
            <CardContent><Bars empty="No interviews yet" rows={s.interviewers.map((x) => ({ name: x.name, value: String(x.interviews), width: (x.interviews / most) * 100 }))} /></CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
