import { cn } from '@talentrix/ui';
import Link from 'next/link';
import { daysSince, fullName, initials, label } from '@/lib/format';
import type { PipelineCard } from '@/lib/types';

const STAGES = ['APPLIED', 'SCREENING', 'SHORTLISTED', 'INTERVIEW', 'OFFER'];
const SHOWN = 12;

/** Every active candidate as a sheet of paper, lying on the stage they are in. */
export function PipelineStrip({ cards, linked }: { cards: PipelineCard[]; linked: boolean }) {
  return (
    <section className="ink rounded-lg p-6" aria-labelledby="pipeline-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="pipeline-title" className="text-lg font-semibold">Who is where</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-2"><span className="h-3 w-2.5 rounded-sm bg-marker" /> 75% match or more</li>
          <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary" /> Over 5 days in one stage</li>
        </ul>
      </div>
      <ol className="mt-6 grid gap-x-4 gap-y-6 sm:grid-cols-5">
        {STAGES.map((stage) => {
          const here = cards.filter((c) => c.status === stage);
          return (
            <li key={stage} className="flex flex-col border-t pt-4">
              <p className="flex items-baseline justify-between gap-2 sm:block">
                <span className="block text-sm text-muted-foreground">{label(stage)}</span>
                <span className="block font-display text-4xl font-semibold tracking-tight sm:mt-1">{here.length}</span>
              </p>
              <ul className="mt-4 flex min-h-14 flex-wrap content-start gap-2">
                {here.slice(0, SHOWN).map((c) => {
                  const name = fullName(c.candidate);
                  const days = daysSince(c.stageHistory.at(-1)?.movedAt ?? c.createdAt);
                  const about = `${name}, ${c.job.title}, ${c.matchScore === null ? 'not scored' : `${c.matchScore}% match`}, ${days} ${days === 1 ? 'day' : 'days'} in stage`;
                  const sheet = cn(
                    'relative flex h-14 w-11 items-end rounded-sm p-1.5 text-xs font-medium transition-transform',
                    (c.matchScore ?? 0) >= 75 ? 'bg-marker text-marker-foreground' : 'bg-white text-marker-foreground'
                  );
                  const inside = (
                    <>
                      <span aria-hidden className="absolute inset-x-1.5 top-2 space-y-1">
                        <span className="block h-px bg-current opacity-30" />
                        <span className="block h-px w-2/3 bg-current opacity-30" />
                      </span>
                      <span aria-hidden>{initials(name)}</span>
                      {days > 5 && <span aria-hidden className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-background bg-primary" />}
                    </>
                  );
                  return (
                    <li key={c.id}>
                      {linked ? (
                        <Link href={`/candidates/${c.candidate.id}`} title={about} aria-label={about} className={cn(sheet, 'hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}>{inside}</Link>
                      ) : (
                        <span title={about} className={sheet}>{inside}<span className="sr-only">{about}</span></span>
                      )}
                    </li>
                  );
                })}
                {here.length > SHOWN && <li className="self-end text-xs text-muted-foreground">and {here.length - SHOWN} more</li>}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
