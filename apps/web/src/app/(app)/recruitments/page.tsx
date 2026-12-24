'use client';

import { ApplicationStatus } from '@talentrix/shared-types';
import { Avatar, AvatarFallback, Button, Card, cn, NativeSelect, PageHeader, WaitingDot } from '@talentrix/ui';
import { UserX } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { daysSince, fullName, initials, label } from '@/lib/format';
import type { PipelineCard } from '@/lib/types';

const COLUMNS = Object.values(ApplicationStatus);
const FINISHED: string[] = ['HIRED', 'REJECTED', 'WITHDRAWN'];
const STUCK_DAYS = 5;

export default function PipelinePage() {
  const can = useCan();
  const { run } = useAction();
  const { data: cards, error, mutate } = useApi<PipelineCard[]>('/applications');
  const [selected, setSelected] = React.useState<string[]>([]);
  const [over, setOver] = React.useState<ApplicationStatus | null>(null);
  const movable = can('applications:move_stage');

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected([]);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!cards) return <DataState error={error} retry={() => void mutate()} />;

  /** Shows the move at once, and puts the cards back if the server refuses it. */
  const move = async (ids: string[], status: ApplicationStatus) => {
    const moving = ids.filter((id) => cards.some((c) => c.id === id && c.status !== status));
    if (!moving.length) return;
    const now = new Date().toISOString();
    void mutate(
      cards.map((c) => moving.includes(c.id)
        ? { ...c, status, stageHistory: [...c.stageHistory, { stage: status, movedByName: '', movedAt: now }] }
        : c),
      { revalidate: false }
    );
    await run(
      () => api('/applications/move', 'POST', { ids: moving, status }),
      `${moving.length === 1 ? 'Candidate' : `${moving.length} candidates`} moved to ${label(status)}`
    );
    setSelected([]);
    void mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        className="border-b pb-4"
        title="Recruitments"
        description={`Drag a card to another stage, or use the list on the card. Candidates in one stage for more than ${STUCK_DAYS} days are marked with a dot.`}
        actions={movable && selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted p-2">
            <span className="px-2 text-sm font-medium tabular-nums">{selected.length} selected</span>
            <NativeSelect aria-label="Move selected candidates" className="h-9 w-40" value="" onChange={(e) => void move(selected, e.target.value as ApplicationStatus)}>
              <option value="" disabled>Move to</option>
              {COLUMNS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </NativeSelect>
            <Button size="sm" variant="outline" onClick={() => setSelected([])}>Clear</Button>
          </div>
        )}
      />

      <div className="flex gap-4 overflow-x-auto pb-6">
        {COLUMNS.map((status) => {
          const column = cards.filter((c) => c.status === status);
          return (
            <section
              key={status}
              aria-label={label(status)}
              className={cn('flex w-72 shrink-0 flex-col rounded-lg border bg-secondary p-3', over === status && 'border-primary bg-primary/5')}
              onDragOver={(e) => {
                if (!movable) return;
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData('text/plain');
                void move(selected.includes(id) ? selected : [id], status);
              }}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-medium">{label(status)}</h2>
                <span className="text-xs tabular-nums text-muted-foreground">{column.length}</span>
              </div>
              <div className="min-h-[300px] flex-1 space-y-3">
                {column.map((card) => {
                  const days = daysSince(card.stageHistory.at(-1)?.movedAt ?? card.createdAt);
                  const stuck = days > STUCK_DAYS && !FINISHED.includes(status);
                  const name = fullName(card.candidate);
                  return (
                    <Card
                      key={card.id}
                      draggable={movable}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', card.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      className={cn('space-y-2 p-3', movable && 'cursor-grab', selected.includes(card.id) && 'ring-2 ring-primary')}
                    >
                      <div className="flex items-center gap-2">
                        {movable && (
                          <input
                            type="checkbox" className="h-4 w-4 shrink-0 accent-primary" aria-label={`Select ${name}`}
                            checked={selected.includes(card.id)}
                            onChange={(e) => {
                              const { checked } = e.target;
                              setSelected((ids) => (checked ? [...ids, card.id] : ids.filter((id) => id !== card.id)));
                            }}
                          />
                        )}
                        <Avatar className="h-7 w-7"><AvatarFallback className="text-[11px]">{initials(name)}</AvatarFallback></Avatar>
                        <Link href={`/candidates/${card.candidate.id}`} draggable={false} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{name}</Link>
                        {card.matchScore !== null && <span className={cn('rounded-sm px-1 text-xs font-medium tabular-nums', card.matchScore >= 75 ? 'bg-marker text-marker-foreground' : 'text-muted-foreground')}>{card.matchScore}%</span>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{card.job.title}</p>
                      <div className={cn('flex items-center gap-2 text-xs', stuck ? 'font-medium' : 'text-muted-foreground')}>
                        {stuck && <WaitingDot />} {days} {days === 1 ? 'day' : 'days'} in stage
                      </div>
                      {movable && (
                        <div className="flex items-center gap-2">
                          <NativeSelect aria-label={`Stage for ${name}`} className="h-8 flex-1 px-2 text-xs" value={status} onChange={(e) => void move([card.id], e.target.value as ApplicationStatus)}>
                            {COLUMNS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                          </NativeSelect>
                          {!FINISHED.includes(status) && (
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Reject ${name}`} title="Reject" onClick={() => void move([card.id], ApplicationStatus.REJECTED)}>
                              <UserX className="text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
                {!column.length && <div className="flex h-24 items-center justify-center rounded border border-dashed text-xs text-muted-foreground">No candidates</div>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
