import * as React from 'react';
import { cn } from '../../lib/utils';

/** The dot from the Talentrix wordmark. It only marks things that wait for someone on the team. */
export function WaitingDot({ className }: { className?: string }) {
  return (
    <span className={cn('inline-block h-2 w-2 shrink-0 rounded-full bg-primary', className)} role="img" aria-label="Waiting for your team" title="Waiting for your team" />
  );
}
