'use client';

import { Button, Card, CardDescription, CardHeader, Input } from '@talentrix/ui';
import { ArrowRight, Briefcase, Building2, MapPin, Search, Wallet } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { PublicPage } from '@/components/layout/public-page';
import { useApi } from '@/lib/api';
import { label, place, salary } from '@/lib/format';
import type { PublicJob } from '@/lib/types';

export default function CareersPage() {
  const { data, error, mutate } = useApi<PublicJob[]>('/jobs/public');
  const [search, setSearch] = React.useState('');
  const term = search.trim().toLowerCase();
  const jobs = data?.filter((j) => `${j.title} ${j.department} ${place(j.location)}`.toLowerCase().includes(term));

  return (
    <PublicPage action={<Button variant="outline" size="sm" asChild><Link href="/auth/login">Employee sign in</Link></Button>}>
      <section className="border-b bg-muted/30 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl space-y-4 px-4 text-center sm:px-6">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Find your next job</h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">See what is open, then apply with your resume in a few minutes</p>
          <div className="relative mx-auto max-w-xl pt-4">
            <Search className="absolute left-4 top-7 h-5 w-5 text-muted-foreground" />
            <Input aria-label="Search open jobs" placeholder="Title, department or place" value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 pl-12 text-base " />
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        {jobs ? (
          <>
            <h2 className="text-xl font-semibold tracking-tight">Open positions ({jobs.length})</h2>
            <div className="space-y-4">
              {jobs.map((job) => (
                <Card key={job.id} className="transition-colors hover:border-foreground/25">
                  <CardHeader className="flex flex-col gap-4 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-2">
                      <h3 className="text-lg font-semibold leading-tight">
                        <Link href={`/careers/${job.id}/apply`} className="hover:text-primary">{job.title}</Link>
                      </h3>
                      <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {job.tenant.name}, {job.department}</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {place(job.location)} ({label(job.workMode)})</span>
                        <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {label(job.employmentType)}</span>
                        {job.salaryRange && <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> {salary(job.salaryRange)}</span>}
                      </CardDescription>
                    </div>
                    <Button variant="outline" size="sm" className="shrink-0 self-start sm:self-center" asChild>
                      <Link href={`/careers/${job.id}/apply`}>View and apply <ArrowRight /></Link>
                    </Button>
                  </CardHeader>
                </Card>
              ))}
              {!jobs.length && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{term ? 'No open jobs match your search' : 'There are no open jobs right now'}</p>}
            </div>
          </>
        ) : (
          <DataState error={error} retry={() => void mutate()} />
        )}
      </main>
    </PublicPage>
  );
}
