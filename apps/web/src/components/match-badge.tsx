import { Badge } from '@talentrix/ui';

export function MatchBadge({ score }: { score: number | null }) {
  if (score === null) return <Badge variant="outline">Not scored</Badge>;
  return (
    <Badge variant={score >= 75 ? 'success' : 'secondary'} className="tabular-nums">
      {score}% match
    </Badge>
  );
}
