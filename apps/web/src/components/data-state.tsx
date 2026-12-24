'use client';

import { Button, EmptyState, LoadingSpinner } from '@talentrix/ui';
import { AlertCircle } from 'lucide-react';
import { ApiError } from '@/lib/api';

interface DataStateProps {
  error?: Error | undefined;
  retry?: () => void;
}

/** What to show while data loads, or when it could not be loaded. */
export function DataState({ error, retry }: DataStateProps) {
  if (!error) return <LoadingSpinner className="py-16" />;
  return (
    <EmptyState
      icon={<AlertCircle className="h-5 w-5" />}
      title="We could not load this"
      description={error.message}
      action={retry && !(error instanceof ApiError && error.status < 500) && <Button variant="outline" onClick={retry}>Try again</Button>}
    />
  );
}
