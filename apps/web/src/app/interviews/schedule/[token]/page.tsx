'use client';

import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@talentrix/ui';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { PublicPage } from '@/components/layout/public-page';
import { api, useAction, useApi } from '@/lib/api';
import { dateTime, label } from '@/lib/format';

interface Offer {
  firstName: string;
  jobTitle: string;
  company: string;
  type: string;
  durationMinutes: number;
  startAt: string | null;
  meetingUrl: string | null;
  slots: string[];
}

export default function SelfSchedulePage() {
  const params = useParams<{ token: string }>();
  const { busy, run } = useAction();
  const path = `/interviews/self-schedule/${params.token}`;
  const { data: offer, error, mutate } = useApi<Offer>(path);
  const [slot, setSlot] = React.useState('');

  const confirm = () =>
    run(async () => {
      await api(path, 'POST', { startAt: slot });
    }).then(() => {
      setSlot('');
      return mutate(); // also after a failure, because the slot may be gone
    });

  return (
    <PublicPage>
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-12 sm:px-6">
        {!offer && <div className="w-full"><DataState error={error} /></div>}
        {offer?.startAt && (
          <Card className="w-full space-y-4 p-6 text-center" role="status">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-6 w-6" /></div>
            <h1 className="text-xl font-semibold">Your interview is booked</h1>
            <p className="font-medium">{dateTime(offer.startAt)}</p>
            <p className="text-sm text-muted-foreground">
              {offer.jobTitle} at {offer.company}, {offer.durationMinutes} minutes. Please write this down: no email is sent. You can open this page again at any time.
            </p>
            {offer.meetingUrl && <Button asChild><a href={offer.meetingUrl} target="_blank" rel="noreferrer">Open meeting link</a></Button>}
          </Card>
        )}
        {offer && !offer.startAt && (
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="text-xl">Pick a time, {offer.firstName}</CardTitle>
              <CardDescription>{label(offer.type)} interview for {offer.jobTitle} at {offer.company}, {offer.durationMinutes} minutes. Times are in your time zone.</CardDescription>
            </CardHeader>
            <CardContent>
              <fieldset className="space-y-3">
                <legend className="sr-only">Available times</legend>
                {offer.slots.map((s) => (
                  <label key={s} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 focus-within:ring-2 focus-within:ring-ring ${slot === s ? 'border-primary bg-primary/5' : 'hover:border-primary/50'}`}>
                    <input type="radio" name="slot" value={s} checked={slot === s} onChange={() => setSlot(s)} className="sr-only" />
                    <CalendarDays className="h-5 w-5 shrink-0 text-muted-foreground" />
                    <span className="text-sm font-medium">{dateTime(s)}</span>
                  </label>
                ))}
                {!offer.slots.length && <p className="text-sm text-muted-foreground">None of the offered times are free any more. Please reply to the person who sent you this link.</p>}
              </fieldset>
            </CardContent>
            {offer.slots.length > 0 && (
              <CardFooter><Button className="w-full" disabled={!slot || busy} onClick={() => void confirm()}>{busy ? 'Booking' : 'Confirm this time'}</Button></CardFooter>
            )}
          </Card>
        )}
      </main>
    </PublicPage>
  );
}
