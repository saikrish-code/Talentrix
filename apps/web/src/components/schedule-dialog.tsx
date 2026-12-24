'use client';

import { InterviewType } from '@talentrix/shared-types';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, NativeSelect } from '@talentrix/ui';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { ScheduleLink } from '@/components/schedule-link';
import { api, useAction, useApi } from '@/lib/api';
import { fullName, label, localInput } from '@/lib/format';
import type { Interview, PipelineCard, TeamMember } from '@/lib/types';

interface ScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to let the user pick a candidate. */
  applicationId?: string;
  onScheduled: () => void;
}

export function ScheduleDialog({ open, onOpenChange, ...props }: ScheduleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule interview</DialogTitle>
          <DialogDescription>Choose a time yourself, or let the candidate pick one from the panel&apos;s free slots.</DialogDescription>
        </DialogHeader>
        <Fields {...props} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function tomorrowAtTen() {
  const date = new Date(Date.now() + 86_400_000);
  date.setHours(10, 0, 0, 0);
  return localInput(date);
}

function Fields({ applicationId, onScheduled, close }: Omit<ScheduleDialogProps, 'open' | 'onOpenChange'> & { close: () => void }) {
  const { busy, run } = useAction();
  const { data: team, error } = useApi<TeamMember[]>('/users');
  const { data: applications } = useApi<PipelineCard[]>(applicationId ? null : '/applications');
  const [application, setApplication] = React.useState(applicationId ?? '');
  const [mode, setMode] = React.useState<'time' | 'link'>('time');
  const [type, setType] = React.useState<string>(InterviewType.TECHNICAL);
  const [round, setRound] = React.useState('1');
  const [duration, setDuration] = React.useState('60');
  const [startAt, setStartAt] = React.useState(tomorrowAtTen);
  const [meetingUrl, setMeetingUrl] = React.useState('');
  const [panel, setPanel] = React.useState<string[]>([]);
  const [created, setCreated] = React.useState<Interview | null>(null);

  if (created) {
    return (
      <div className="space-y-4">
        <ScheduleLink interview={created} />
        <DialogFooter><Button onClick={close}>Done</Button></DialogFooter>
      </div>
    );
  }
  if (!team) return <DataState error={error} />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const interview = await api<Interview>('/interviews', 'POST', {
        applicationId: application, type, round: Number(round), durationMinutes: Number(duration), meetingUrl, interviewerIds: panel,
        ...(mode === 'time' ? { startAt: new Date(startAt).toISOString() } : {}),
      });
      onScheduled();
      if (interview.scheduleToken) setCreated(interview);
      else close();
    }, mode === 'time' ? 'Interview scheduled' : 'Scheduling link created');
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!applicationId && (
        <div className="space-y-2">
          <Label htmlFor="s-app">Candidate</Label>
          <NativeSelect id="s-app" value={application} onChange={(e) => setApplication(e.target.value)} required>
            <option value="">Choose a candidate</option>
            {applications?.filter((a) => !['HIRED', 'REJECTED', 'WITHDRAWN'].includes(a.status)).map((a) => (
              <option key={a.id} value={a.id}>{fullName(a.candidate)}, {a.job.title}</option>
            ))}
          </NativeSelect>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="col-span-2 space-y-2">
          <Label htmlFor="s-type">Type</Label>
          <NativeSelect id="s-type" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.values(InterviewType).map((t) => <option key={t} value={t}>{label(t)}</option>)}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="s-round">Round</Label>
          <Input id="s-round" type="number" min={1} max={20} value={round} onChange={(e) => setRound(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="s-duration">Minutes</Label>
          <Input id="s-duration" type="number" min={15} max={480} step={15} value={duration} onChange={(e) => setDuration(e.target.value)} required />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Interviewers</legend>
        <div className="max-h-36 space-y-2 overflow-y-auto rounded-md border p-3">
          {team.filter((m) => m.status === 'ACTIVE').map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox" className="h-4 w-4 accent-primary" checked={panel.includes(m.id)}
                onChange={(e) => {
                  const { checked } = e.target;
                  setPanel((ids) => (checked ? [...ids, m.id] : ids.filter((id) => id !== m.id)));
                }}
              />
              {m.name} <span className="text-xs text-muted-foreground">{label(m.role)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="sm" variant={mode === 'time' ? 'default' : 'outline'} aria-pressed={mode === 'time'} onClick={() => setMode('time')}>I pick the time</Button>
        <Button type="button" size="sm" variant={mode === 'link' ? 'default' : 'outline'} aria-pressed={mode === 'link'} onClick={() => setMode('link')}>Candidate picks</Button>
      </div>
      {mode === 'time' && (
        <div className="space-y-2">
          <Label htmlFor="s-time">Date and time, in your time zone</Label>
          <Input id="s-time" type="datetime-local" min={localInput(new Date())} value={startAt} onChange={(e) => setStartAt(e.target.value)} required />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="s-url">Meeting link (optional)</Label>
        <Input id="s-url" type="url" placeholder="https://meet.google.com/..." value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={busy || !panel.length || !application}>
          {busy ? 'Working' : mode === 'time' ? 'Schedule' : 'Create link'}
        </Button>
      </DialogFooter>
      {!panel.length && <p className="text-xs text-muted-foreground sm:text-right">Choose at least one interviewer.</p>}
    </form>
  );
}
