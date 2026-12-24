import { Card } from '@talentrix/ui';

interface StatCardProps {
  title: string;
  /** Leave out when there is nothing to count yet, and `empty` is shown instead. */
  value: string | number | null;
  empty?: string;
  note: React.ReactNode;
}

export function StatCard({ title, value, empty, note }: StatCardProps) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className={`mt-2 flex h-8 items-center ${value === null ? 'text-base text-muted-foreground' : 'text-2xl font-semibold'}`}>{value ?? empty}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </Card>
  );
}
