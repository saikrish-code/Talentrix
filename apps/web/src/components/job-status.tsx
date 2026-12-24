import type { JobStatus } from '@talentrix/shared-types';
import { Badge } from '@talentrix/ui';
import { label } from '@/lib/format';

const VARIANTS = { OPEN: 'success', DRAFT: 'secondary', PAUSED: 'warning', CLOSED: 'destructive', ARCHIVED: 'outline' } as const;

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge variant={VARIANTS[status]}>{label(status)}</Badge>;
}
