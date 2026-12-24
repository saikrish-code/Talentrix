import type { JobStatus } from '@talentrix/shared-types';
import { Badge } from '@talentrix/ui';
import { label } from '@/lib/format';

const VARIANTS = { OPEN: 'success', DRAFT: 'outline', PAUSED: 'warning', CLOSED: 'secondary', ARCHIVED: 'outline' } as const;

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge variant={VARIANTS[status]}>{label(status)}</Badge>;
}
