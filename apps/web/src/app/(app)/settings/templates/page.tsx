'use client';

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, NativeSelect, PageHeader, Tabs, TabsList, TabsTrigger, Textarea, toast } from '@talentrix/ui';
import { Copy, Mail, Save, Sparkles } from 'lucide-react';
import * as React from 'react';
import { DataState } from '@/components/data-state';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { fullName, mailto } from '@/lib/format';
import type { PipelineCard, Templates, TemplateType } from '@/lib/types';

const TYPES: Array<{ value: TemplateType; text: string }> = [
  { value: 'received', text: 'Application received' },
  { value: 'interview', text: 'Interview' },
  { value: 'offer', text: 'Offer' },
  { value: 'rejection', text: 'Rejection' },
];

export default function EmailTemplatesPage() {
  const { data, error, mutate } = useApi<{ templates: Templates; aiEnabled: boolean }>('/settings/templates');
  if (!data) return <DataState error={error} retry={() => void mutate()} />;
  return <Editor saved={data.templates} aiEnabled={data.aiEnabled} reload={() => mutate()} />;
}

function Editor({ saved, aiEnabled, reload }: { saved: Templates; aiEnabled: boolean; reload: () => Promise<unknown> }) {
  const can = useCan();
  const { busy, run } = useAction();
  const { data: applications } = useApi<PipelineCard[]>('/applications');
  const [type, setType] = React.useState<TemplateType>('received');
  const [templates, setTemplates] = React.useState(saved);
  const [applicationId, setApplicationId] = React.useState('');
  const [message, setMessage] = React.useState<{ to: string; subject: string; body: string } | null>(null);
  const editable = can('settings:write');
  const current = templates[type];
  const edit = (change: Partial<typeof current>) => setTemplates({ ...templates, [type]: { ...current, ...change } });

  const copy = () =>
    message && navigator.clipboard.writeText(`${message.subject}\n\n${message.body}`).then(
      () => toast({ title: 'Email copied' }),
      () => toast({ title: 'Please select and copy the text yourself', variant: 'destructive' })
    );

  return (
    <div className="space-y-6">
      <PageHeader
        className="border-b pb-4"
        title="Emails"
        description="Keep standard emails here, fill one in for a candidate, then send it from your own email app."
        actions={editable && (
          <Button disabled={busy} onClick={() => void run(async () => { await api('/settings', 'PUT', { templates }); await reload(); }, 'Templates saved')}>
            <Save /> Save templates
          </Button>
        )}
      />

      <Tabs value={type} onValueChange={(v) => { setType(v as TemplateType); setMessage(null); }}>
        <TabsList className="max-w-2xl">
          {TYPES.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.text}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Template</CardTitle>
            <CardDescription>{'{{candidate}}, {{job}} and {{company}} are filled in for you.'}{!editable && ' Only admins can change templates.'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2"><Label htmlFor="subject">Subject</Label><Input id="subject" readOnly={!editable} maxLength={300} value={current.subject} onChange={(e) => edit({ subject: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="body">Message</Label><Textarea id="body" rows={12} readOnly={!editable} maxLength={10000} value={current.body} onChange={(e) => edit({ body: e.target.value })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Write to a candidate</CardTitle>
            <CardDescription>Talentrix does not send emails. Check the text, then send it yourself.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="to">Candidate</Label>
              <NativeSelect id="to" value={applicationId} onChange={(e) => { setApplicationId(e.target.value); setMessage(null); }}>
                <option value="">Choose a candidate</option>
                {applications?.map((a) => <option key={a.id} value={a.id}>{fullName(a.candidate)}, {a.job.title}</option>)}
              </NativeSelect>
            </div>
            <Button
              variant="outline" disabled={busy || !applicationId}
              onClick={() => void run(async () => setMessage(await api('/settings/templates/draft', 'POST', { type, applicationId, ...current })))}
            >
              {aiEnabled && <Sparkles />} {busy ? 'Working' : aiEnabled ? 'Fill in and personalize' : 'Fill in'}
            </Button>
            {message && (
              <div className="space-y-4 border-t pt-4">
                <p className="text-sm text-muted-foreground">To: {message.to}</p>
                <div className="space-y-2"><Label htmlFor="m-subject">Subject</Label><Input id="m-subject" value={message.subject} onChange={(e) => setMessage({ ...message, subject: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="m-body">Message</Label><Textarea id="m-body" rows={10} value={message.body} onChange={(e) => setMessage({ ...message, body: e.target.value })} /></div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild><a href={mailto(message.to, message.subject, message.body)}><Mail /> Open in email app</a></Button>
                  <Button variant="outline" onClick={() => void copy()}><Copy /> Copy</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
