import type { InterviewStatus } from '@talentrix/shared-types';
import { Badge } from '@talentrix/ui';
import { label } from '@/lib/format';

export function InterviewStatusBadge({ interview }: { interview: { status: InterviewStatus; startAt: string | null } }) {
  const { status, startAt } = interview;
  if (!startAt && status === 'SCHEDULED') return <Badge variant="warning">Waiting for candidate</Badge>;
  const variant = status === 'COMPLETED' ? 'success' : status === 'CANCELLED' ? 'destructive' : 'info';
  return <Badge variant={variant}>{label(status)}</Badge>;
}

export const isOpen = (status: InterviewStatus) => ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED', 'IN_PROGRESS'].includes(status);
