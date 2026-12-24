'use client';

import { Badge, Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Input, Label, Textarea } from '@talentrix/ui';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { PublicPage } from '@/components/layout/public-page';
import { api, useApi } from '@/lib/api';
import { employer, label, place, salary } from '@/lib/format';
import type { PublicJob } from '@/lib/types';

const MAX_BYTES = 4 * 1024 * 1024;

export default function ApplyPage() {
  const params = useParams<{ id: string }>();
  const { data: job, error } = useApi<PublicJob>(`/jobs/public/${params.id}`);
  const [file, setFile] = React.useState<File | null>(null);
  const [problem, setProblem] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const choose = (chosen: File | undefined) => {
    setProblem('');
    setFile(null);
    if (!chosen) return;
    if (!/\.(pdf|docx)$/i.test(chosen.name)) setProblem('Please choose a PDF or DOCX file.');
    else if (chosen.size > MAX_BYTES) setProblem('This file is too large. The limit is 4 MB.');
    else setFile(chosen);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) {
      setProblem((p) => p || 'Please attach your resume.');
      return;
    }
    const form = new FormData(e.currentTarget);
    form.set('jobId', params.id);
    form.set('resume', file);
    setProblem('');
    setSubmitting(true);
    try {
      await api('/candidates/apply', 'POST', form);
      setDone(true);
      window.scrollTo(0, 0);
    } catch (cause) {
      setProblem((cause as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name: string, text: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2"><Label htmlFor={name}>{text}</Label><Input id={name} name={name} {...props} /></div>
  );

  return (
    <PublicPage action={<Button variant="ghost" size="sm" asChild><Link href="/careers"><ArrowLeft /> All jobs</Link></Button>}>
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        {!job && (error
          ? <div className="space-y-4 py-16 text-center"><h1 className="text-xl font-semibold">This job is not available</h1><p className="text-sm text-muted-foreground">{error.message}</p><Button asChild><Link href="/careers">See open jobs</Link></Button></div>
          : <DataState />)}

        {job && done && (
          <Card className="space-y-4 p-6 text-center" role="status">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-6 w-6" /></div>
            <h1 className="text-xl font-semibold">Application sent</h1>
            <p className="text-sm text-muted-foreground">Thank you for applying for {job.title} at {job.tenant.name}. The hiring team can now read your resume.</p>
            <Button className="w-full" asChild><Link href="/careers">Back to open jobs</Link></Button>
          </Card>
        )}

        {job && !done && (
          <>
            <section className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-4xl font-semibold leading-tight tracking-tight">{job.title}</h1>
                <p className="text-sm text-muted-foreground">{[employer(job.tenant.name), place(job.location), label(job.workMode), label(job.employmentType), salary(job.salaryRange)].filter(Boolean).join(' • ')}</p>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p>
              {job.requirements.length > 0 && (
                <div className="space-y-2"><h2 className="text-sm font-semibold">What you need</h2><ul className="list-disc space-y-1 pl-5 text-sm">{job.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
              )}
              <div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
            </section>

            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Apply</CardTitle>
                <CardDescription>This is a public demo: anyone with the demo login can read what you send. Please use made-up details.</CardDescription>
              </CardHeader>
              <form onSubmit={(e) => void submit(e)}>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="resume">Resume (PDF or DOCX, up to 4 MB)</Label>
                    <div className="relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors focus-within:border-primary hover:border-primary/50">
                      <input id="resume" type="file" accept=".pdf,.docx" onChange={(e) => choose(e.target.files?.[0])} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                      <Upload className="mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="max-w-full truncate text-sm font-medium">{file ? file.name : 'Choose a file or drop it here'}</p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {field('firstName', 'First name', { required: true, maxLength: 100, autoComplete: 'given-name' })}
                    {field('lastName', 'Last name', { required: true, maxLength: 100, autoComplete: 'family-name' })}
                    {field('email', 'Email', { required: true, type: 'email', autoComplete: 'email' })}
                    {field('phone', 'Phone (optional)', { type: 'tel', maxLength: 40, autoComplete: 'tel' })}
                    {field('location', 'Where you live (optional)', { maxLength: 150 })}
                    {field('link', 'LinkedIn or portfolio (optional)', { type: 'url', maxLength: 300, placeholder: 'https://' })}
                    {field('availability', 'When you can start (optional)', { maxLength: 100 })}
                    {field('salaryExpectation', 'Salary expectation (optional)', { maxLength: 100 })}
                  </div>
                  <div className="space-y-2"><Label htmlFor="coverNote">Cover note (optional)</Label><Textarea id="coverNote" name="coverNote" rows={4} maxLength={5000} /></div>
                  {problem && <div role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{problem}</div>}
                </CardContent>
                <CardFooter><Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Reading your resume and sending' : 'Send application'}</Button></CardFooter>
              </form>
            </Card>
          </>
        )}
      </main>
    </PublicPage>
  );
}
