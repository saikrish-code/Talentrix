'use client';

import { Button, Card, Input } from '@talentrix/ui';
import { ArrowRight, Search } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { PublicPage } from '@/components/layout/public-page';
import { SampleResume } from '@/components/sample-resume';
import { useApi } from '@/lib/api';
import { employer, label, place, salary } from '@/lib/format';
import type { PublicJob } from '@/lib/types';

export default function CareersPage() {
  const { data, error, mutate } = useApi<PublicJob[]>('/jobs/public');
  const [search, setSearch] = React.useState('');
  const term = search.trim().toLowerCase();
  const jobs = data?.filter((j) => `${j.title} ${j.department} ${place(j.location)}`.toLowerCase().includes(term));

  return (
    <PublicPage action={<Button variant="secondary" size="sm" asChild><Link href="/auth/login">Employee sign in</Link></Button>}>
      <section className="ink overflow-hidden">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 sm:px-6 lg:grid-cols-2 lg:pt-16">
          <div className="space-y-6 pb-12 lg:pb-24 lg:pt-8">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl sm:leading-none">Find your next job</h1>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              Apply with your resume in a few minutes. A match score helps the hiring team, and a person makes the decision.
            </p>
            <div className="paper relative max-w-md rounded-md">
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-muted-foreground" />
              <Input aria-label="Search open jobs" placeholder="Title, department or place" value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 border-transparent pl-12 text-base" />
            </div>
          </div>
          <SampleResume className="-mb-24 hidden self-end lg:block" />
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-12 sm:px-6">
        {jobs ? (
          <>
            <h2 className="text-2xl font-semibold tracking-tight">{jobs.length} open {jobs.length === 1 ? 'job' : 'jobs'}</h2>
            {jobs.length > 0 && (
              <Card className="divide-y overflow-hidden">
                {jobs.map((job) => (
                  <Link
                    key={job.id} href={`/careers/${job.id}/apply`}
                    className="group grid gap-x-6 gap-y-3 p-6 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-center"
                  >
                    <div>
                      <h3 className="text-xl font-semibold leading-tight tracking-tight">{job.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{[employer(job.tenant.name), job.department].filter(Boolean).join(', ')}</p>
                    </div>
                    <p className="text-sm">{place(job.location)}<span className="block text-muted-foreground">{label(job.workMode)}</span></p>
                    <p className="text-sm tabular-nums">{salary(job.salaryRange) ?? 'Pay not stated'}<span className="block text-muted-foreground">{label(job.employmentType)}</span></p>
                    <span className="flex items-center gap-2 text-sm font-medium text-primary">View and apply <ArrowRight className="h-4 w-4" /></span>
                  </Link>
                ))}
              </Card>
            )}
            {!jobs.length && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{term ? 'No open jobs match your search' : 'There are no open jobs right now'}</p>}
          </>
        ) : (
          <DataState error={error} retry={() => void mutate()} />
        )}
      </main>
    </PublicPage>
  );
}
