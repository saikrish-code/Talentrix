'use client';

import { EmploymentType, SeniorityLevel, WorkMode } from '@talentrix/shared-types';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, NativeSelect, Textarea, toast } from '@talentrix/ui';
import { Sparkles } from 'lucide-react';
import * as React from 'react';
import { api, useAction, useCan } from '@/lib/api';
import { label } from '@/lib/format';
import type { Job } from '@/lib/types';

const lines = (text: string) => text.split('\n').map((s) => s.trim()).filter(Boolean);
const commas = (text: string) => text.split(',').map((s) => s.trim()).filter(Boolean);

interface JobFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job?: Job;
  onSaved: (job: Job) => void;
}

export function JobForm({ open, onOpenChange, job, onSaved }: JobFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{job ? 'Edit job' : 'New job'}</DialogTitle>
          <DialogDescription>
            {job ? 'Changes to an open job appear on the career page at once.' : 'The job is saved as a draft. Publish it when it is ready.'}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted with the dialog, so it always starts from the saved job */}
        <Fields job={job} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}

function Fields({ job, onSaved }: { job: Job | undefined; onSaved: (job: Job) => void }) {
  const can = useCan();
  const { busy, run } = useAction();
  const [form, setForm] = React.useState({
    title: job?.title ?? '',
    department: job?.department ?? '',
    city: job?.location.city ?? '',
    country: job?.location.country ?? '',
    workMode: job?.workMode ?? WorkMode.HYBRID,
    employmentType: job?.employmentType ?? EmploymentType.FULL_TIME,
    seniority: job?.seniority ?? SeniorityLevel.MID,
    openings: String(job?.openings ?? 1),
    min: job?.salaryRange ? String(job.salaryRange.min) : '',
    max: job?.salaryRange ? String(job.salaryRange.max) : '',
    currency: job?.salaryRange?.currency ?? 'USD',
    skills: job?.skills.join(', ') ?? '',
    description: job?.description ?? '',
    requirements: job?.requirements.join('\n') ?? '',
  });
  const set = (key: keyof typeof form) => ({
    id: `job-${key}`,
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const draft = () =>
    run(async () => {
      const out = await api<{ description: string; requirements: string[]; skills: string[]; method: string }>('/jobs/draft', 'POST', {
        title: form.title, department: form.department, seniority: form.seniority, skills: commas(form.skills),
      });
      setForm((f) => ({
        ...f,
        description: out.description,
        requirements: out.requirements.join('\n') || f.requirements,
        skills: out.skills.join(', ') || f.skills,
      }));
      if (out.method === 'rules') {
        toast({ title: 'Filled in a basic outline', description: 'No AI model is connected, so please add the details yourself.' });
      }
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const saved = await api<Job>(job ? `/jobs/${job.id}` : '/jobs', job ? 'PUT' : 'POST', {
        title: form.title,
        department: form.department,
        location: { city: form.city, country: form.country },
        workMode: form.workMode,
        employmentType: form.employmentType,
        seniority: form.seniority,
        openings: Number(form.openings),
        salaryRange: form.min && form.max ? { min: Number(form.min), max: Number(form.max), currency: form.currency.toUpperCase() } : null,
        skills: commas(form.skills),
        description: form.description,
        requirements: lines(form.requirements),
      });
      onSaved(saved);
    }, job ? 'Job saved' : 'Draft saved');
  };

  const field = (key: keyof typeof form, text: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`job-${key}`}>{text}</Label>
      <Input {...set(key)} {...props} />
    </div>
  );
  const choice = (key: keyof typeof form, text: string, options: string[]) => (
    <div className="space-y-2">
      <Label htmlFor={`job-${key}`}>{text}</Label>
      <NativeSelect {...set(key)}>
        {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
      </NativeSelect>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      {field('title', 'Job title', { required: true, maxLength: 150, placeholder: 'Staff Backend Engineer' })}
      <div className="grid gap-4 sm:grid-cols-3">
        {field('department', 'Department', { required: true, placeholder: 'Engineering' })}
        {field('city', 'City', { placeholder: 'Bengaluru' })}
        {field('country', 'Country', { required: true, placeholder: 'India' })}
        {choice('workMode', 'Work mode', Object.values(WorkMode))}
        {choice('employmentType', 'Employment type', Object.values(EmploymentType))}
        {choice('seniority', 'Level', Object.values(SeniorityLevel))}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {field('min', 'Lowest salary', { type: 'number', min: 0, required: Boolean(form.max) })}
        {field('max', 'Highest salary', { type: 'number', min: form.min || 0, required: Boolean(form.min) })}
        {field('currency', 'Currency', { pattern: '[A-Za-z]{3}', maxLength: 3, title: 'A three-letter code such as USD or INR', required: true })}
        {field('openings', 'Openings', { type: 'number', min: 1, max: 1000, required: true })}
      </div>
      {field('skills', 'Skills, separated by commas', { placeholder: 'React, TypeScript, PostgreSQL' })}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="job-description">Description</Label>
          {can('ai:jd_generate') && (
            <Button type="button" variant="outline" size="sm" disabled={busy || !form.title} onClick={() => void draft()}>
              <Sparkles /> Draft for me
            </Button>
          )}
        </div>
        <Textarea {...set('description')} rows={6} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="job-requirements">Requirements, one per line</Label>
        <Textarea {...set('requirements')} rows={4} />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={busy}>{busy ? 'Working' : job ? 'Save changes' : 'Save draft'}</Button>
      </DialogFooter>
    </form>
  );
}
