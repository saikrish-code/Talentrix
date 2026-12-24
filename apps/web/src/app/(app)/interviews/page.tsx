'use client';

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, PageHeader } from '@talentrix/ui';
import { CalendarDays, Clock, Plus, Video } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { InterviewStatusBadge, isOpen } from '@/components/interview-status';
import { ScheduleDialog } from '@/components/schedule-dialog';
import { useApi, useCan } from '@/lib/api';
import { dateTime, fullName, label } from '@/lib/format';
import type { Interview } from '@/lib/types';

export default function InterviewsPage() {
  const can = useCan();
  const { data, error, mutate } = useApi<Interview[]>('/interviews');
  const [scheduling, setScheduling] = React.useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        className="border-b pb-4"
        title="Interviews"
        description="Scheduled and finished interviews. Times are shown in your time zone."
        actions={can('interviews:schedule') && <Button onClick={() => setScheduling(true)}><Plus /> Schedule interview</Button>}
      />
      {data ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Upcoming and past</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              className="rounded-none border-x-0 border-b-0"
              keyField="id"
              data={data}
              emptyMessage="No interviews yet."
              columns={[
                {
                  key: 'candidate', header: 'Candidate',
                  cell: (i) => (
                    <div>
                      <Link href={`/interviews/${i.id}`} className="font-semibold text-primary hover:underline">{fullName(i.application.candidate)}</Link>
                      <p className="text-xs text-muted-foreground">{i.application.job.title}</p>
                    </div>
                  ),
                },
                {
                  key: 'type', header: 'Type',
                  cell: (i) => (
                    <div>
                      <Badge variant="outline">{label(i.type)}, round {i.round}</Badge>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> {i.durationMinutes} minutes</p>
                    </div>
                  ),
                },
                { key: 'time', header: 'Time', cell: (i) => <span className="text-xs">{i.startAt ? dateTime(i.startAt) : 'Not picked yet'}</span> },
                { key: 'panel', header: 'Panel', cell: (i) => <span className="text-xs">{i.panel.map((p) => p.interviewer.name).join(', ')}</span> },
                { key: 'status', header: 'Status', cell: (i) => <InterviewStatusBadge interview={i} /> },
                {
                  key: 'actions', header: '',
                  cell: (i) => i.meetingUrl && isOpen(i.status) ? (
                    <Button variant="outline" size="sm" asChild><a href={i.meetingUrl} target="_blank" rel="noreferrer"><Video /> Join</a></Button>
                  ) : null,
                },
              ]}
            />
          </CardContent>
        </Card>
      ) : (
        <DataState error={error} retry={() => void mutate()} />
      )}
      <ScheduleDialog open={scheduling} onOpenChange={setScheduling} onScheduled={() => void mutate()} />
    </div>
  );
}
