'use client';

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from '@talentrix/ui';
import { Download, ExternalLink, FileText } from 'lucide-react';
import * as React from 'react';
import { apiFile, useAction } from '@/lib/api';
import { date } from '@/lib/format';
import type { CandidateDocument } from '@/lib/types';

export function ResumeViewer({ candidateId, document }: { candidateId: string; document: CandidateDocument | undefined }) {
  const { busy, run } = useAction();
  const [url, setUrl] = React.useState<string | null>(null);
  const isPdf = document?.mimeType === 'application/pdf';
  const path = document && `/candidates/${candidateId}/documents/${document.id}`;

  React.useEffect(() => {
    if (!path || !isPdf) return;
    let current: string | null = null;
    let left = false;
    apiFile(path).then(
      (blob) => {
        if (left) return;
        current = URL.createObjectURL(blob);
        setUrl(current);
      },
      () => undefined // the text below still shows
    );
    return () => {
      left = true;
      setUrl(null);
      if (current) URL.revokeObjectURL(current);
    };
  }, [path, isPdf]);

  if (!document || !path) {
    return <EmptyState icon={<FileText className="h-5 w-5" />} title="No resume" description="This candidate has no file." />;
  }

  const download = () =>
    run(async () => {
      const link = window.document.createElement('a');
      link.href = URL.createObjectURL(await apiFile(path));
      link.download = document.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    });

  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-3 space-y-0 border-b">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
            <CardTitle className="truncate text-base leading-normal">{document.name}</CardTitle>
          </div>
          <Badge variant="outline" className="shrink-0">{isPdf ? 'PDF' : 'DOCX'}, {Math.max(1, Math.round(document.sizeBytes / 1024))} KB</Badge>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Uploaded {date(document.uploadedAt)}</p>
          <div className="flex gap-2">
            {url && (
              <Button variant="outline" size="sm" asChild>
                <a href={url} target="_blank" rel="noreferrer"><ExternalLink /> Full screen</a>
              </Button>
            )}
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void download()}><Download /> Download</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {url ? (
          <iframe src={url} title={`Resume: ${document.name}`} className="h-[70vh] w-full" />
        ) : (
          <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap p-6 font-sans text-sm leading-relaxed">{document.text}</pre>
        )}
      </CardContent>
    </Card>
  );
}
