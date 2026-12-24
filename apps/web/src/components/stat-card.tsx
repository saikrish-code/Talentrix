import { Card } from '@talentrix/ui';

export interface Stat {
  title: string;
  /** Null when there is nothing to count yet, and `empty` is shown instead. */
  value: string | number | null;
  empty?: string;
  note: React.ReactNode;
}

/** The figures of a page, side by side in one panel. */
export function StatRow({ stats }: { stats: Stat[] }) {
  return (
    <Card className="grid gap-px overflow-hidden bg-border sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {stats.map(({ title, value, empty, note }) => (
        <div key={title} className="bg-card px-6 py-5">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={`mt-2 flex h-10 items-center font-display ${value === null ? 'text-lg text-muted-foreground' : 'text-4xl font-semibold tracking-tight'}`}>
            {value ?? empty}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
      ))}
    </Card>
  );
}
