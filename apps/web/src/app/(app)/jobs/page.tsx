'use client';

import { JobStatus } from '@talentrix/shared-types';
import { Badge, Button, Card, DataTable, Input, PageHeader } from '@talentrix/ui';
import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { JobForm } from '@/components/job-form';
import { JobStatusBadge } from '@/components/job-status';
import { useApi, useCan } from '@/lib/api';
import { label, place } from '@/lib/format';
import type { Job } from '@/lib/types';

export default function JobsPage() {
  const router = useRouter();
  const can = useCan();
  const { data: jobs, error, mutate } = useApi<Job[]>('/jobs');
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<JobStatus | 'ALL'>('ALL');
  const [creating, setCreating] = React.useState(false);

  const term = search.trim().toLowerCase();
  const shown = jobs?.filter(
    (job) =>
      (status === 'ALL' || job.status === status) &&
      `${job.title} ${job.department}`.toLowerCase().includes(term)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        className="border-b pb-4"
        title="Job Requisitions"
        description="Create jobs, publish them to the career page and see who applied."
        actions={can('jobs:create') && <Button onClick={() => setCreating(true)}><Plus /> New job</Button>}
      />

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Filter jobs" placeholder="Filter by title or department" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', ...Object.values(JobStatus)] as const).map((s) => (
            <Button key={s} variant={status === s ? 'default' : 'outline'} size="sm" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {label(s)}
            </Button>
          ))}
        </div>
      </div>

      {shown ? (
        <Card>
          <DataTable
            className="border-0"
            keyField="id"
            data={shown}
            emptyMessage={jobs?.length ? 'No jobs match this filter.' : 'No jobs yet.'}
            columns={[
              {
                key: 'title', header: 'Job',
                cell: (job) => (
                  <div>
                    <Link href={`/jobs/${job.id}`} className="font-semibold text-primary hover:underline">{job.title}</Link>
                    <p className="text-xs text-muted-foreground">{job.department}, {label(job.seniority)}</p>
                  </div>
                ),
              },
              {
                key: 'location', header: 'Location',
                cell: (job) => (
                  <div className="text-xs">
                    <p>{place(job.location)}</p>
                    <Badge variant="outline" className="mt-1">{label(job.workMode)}</Badge>
                  </div>
                ),
              },
              { key: 'status', header: 'Status', cell: (job) => <JobStatusBadge status={job.status} /> },
              { key: 'applicants', header: 'Applicants', cell: (job) => <span className="font-mono">{job._count?.applications ?? 0}</span> },
              { key: 'openings', header: 'Openings', cell: (job) => <span className="font-mono">{job.openings}</span> },
            ]}
          />
        </Card>
      ) : (
        <DataState error={error} retry={() => void mutate()} />
      )}

      <JobForm
        open={creating}
        onOpenChange={setCreating}
        onSaved={(job) => {
          setCreating(false);
          void mutate();
          router.push(`/jobs/${job.id}`);
        }}
      />
    </div>
  );
}
