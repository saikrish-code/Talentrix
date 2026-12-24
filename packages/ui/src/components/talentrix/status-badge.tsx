import * as React from 'react';
import { Badge, type BadgeProps } from '../badge';
import { ApplicationStatus } from '@talentrix/shared-types';

interface StatusBadgeProps {
  status: ApplicationStatus;
  className?: string;
}

// Color marks an outcome. Stages on the way there stay neutral.
const STATUS_CONFIG: Record<ApplicationStatus, { label: string; variant: BadgeProps['variant'] }> = {
  [ApplicationStatus.APPLIED]:     { label: 'Applied',     variant: 'secondary' },
  [ApplicationStatus.SCREENING]:   { label: 'Screening',   variant: 'secondary' },
  [ApplicationStatus.SHORTLISTED]: { label: 'Shortlisted', variant: 'secondary' },
  [ApplicationStatus.INTERVIEW]:   { label: 'Interview',   variant: 'secondary' },
  [ApplicationStatus.OFFER]:       { label: 'Offer',       variant: 'info' },
  [ApplicationStatus.HIRED]:       { label: 'Hired',       variant: 'success' },
  [ApplicationStatus.REJECTED]:    { label: 'Rejected',    variant: 'destructive' },
  [ApplicationStatus.WITHDRAWN]:   { label: 'Withdrawn',   variant: 'outline' },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, variant: 'secondary' };
  return <Badge variant={config.variant} className={className}>{config.label}</Badge>;
}
