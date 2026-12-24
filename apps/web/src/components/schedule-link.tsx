'use client';

import { Button, Input, toast } from '@talentrix/ui';
import { Copy, Mail } from 'lucide-react';
import { mailto } from '@/lib/format';
import type { Interview } from '@/lib/types';

/** The private link a candidate uses to pick a time. The recruiter sends it. */
export function ScheduleLink({ interview }: { interview: Interview }) {
  const { candidate, job } = interview.application;
  const url = `${window.location.origin}/interviews/schedule/${interview.scheduleToken}`;
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => toast({ title: 'Link copied' }),
      () => toast({ title: 'Please select and copy the link yourself', variant: 'destructive' })
    );
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Send this link to {candidate.firstName}. Anyone with it can pick the time.</p>
      <Input readOnly value={url} aria-label="Scheduling link" onFocus={(e) => e.target.select()} className="font-mono text-xs" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void copy()}><Copy /> Copy link</Button>
        <Button type="button" variant="outline" size="sm" asChild>
          <a href={mailto(candidate.email, `Pick a time for your ${job.title} interview`, `Dear ${candidate.firstName},\n\nPlease choose a time for your interview for the ${job.title} role:\n${url}\n\nKind regards`)}>
            <Mail /> Open in email app
          </a>
        </Button>
      </div>
    </div>
  );
}
