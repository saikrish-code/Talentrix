'use client';

import { Avatar, AvatarFallback, Badge, Card, DataTable, Input, PageHeader } from '@talentrix/ui';
import { Search } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { MatchBadge } from '@/components/match-badge';
import { useApi } from '@/lib/api';
import { fullName, initials } from '@/lib/format';
import type { CandidateRow } from '@/lib/types';

export default function CandidatesPage() {
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const { data, error, mutate } = useApi<CandidateRow[]>(term ? `/candidates?search=${encodeURIComponent(term)}` : '/candidates');

  return (
    <div className="space-y-6">
      <PageHeader className="border-b pb-4" title="Candidate Directory" description="Everyone who has applied, with the details read from their resume." />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input aria-label="Search candidates" placeholder="Name, title, skill or any word in the resume" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {data ? (
        <Card>
          <DataTable
            className="border-0"
            keyField="id"
            data={data}
            emptyMessage={term ? 'Nobody matches this search.' : 'No candidates yet.'}
            columns={[
              {
                key: 'name', header: 'Candidate',
                cell: (c) => (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9"><AvatarFallback>{initials(fullName(c))}</AvatarFallback></Avatar>
                    <div>
                      <Link href={`/candidates/${c.id}`} className="font-semibold text-primary hover:underline">{fullName(c)}</Link>
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'title', header: 'Title and experience',
                cell: (c) => (
                  <div>
                    <p>{c.currentTitle ?? 'Title not found'}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.totalExperienceYears === null ? 'Experience not stated' : `${c.totalExperienceYears} years`}
                    </p>
                  </div>
                ),
              },
              {
                key: 'skills', header: 'Skills',
                cell: (c) => (
                  <div className="flex max-w-xs flex-wrap gap-1">
                    {c.skills.slice(0, 4).map((s) => <Badge key={s} variant="secondary" className="px-1.5 py-0 text-[10px]">{s}</Badge>)}
                    {c.skills.length > 4 && <span className="text-xs text-muted-foreground">+{c.skills.length - 4}</span>}
                  </div>
                ),
              },
              {
                key: 'match', header: 'Best match',
                cell: (c) => c.applications[0] ? (
                  <div className="space-y-1">
                    <MatchBadge score={c.applications[0].matchScore} />
                    <p className="text-xs text-muted-foreground">{c.applications[0].job.title}</p>
                  </div>
                ) : null,
              },
            ]}
          />
        </Card>
      ) : (
        <DataState error={error} retry={() => void mutate()} />
      )}
    </div>
  );
}
