'use client';

import { UserRole } from '@talentrix/shared-types';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DataTable, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, NativeSelect, PageHeader, RoleBadge, Tabs, TabsContent, TabsList, TabsTrigger } from '@talentrix/ui';
import { Palette, Shield, Sparkles, Trash2, Users } from 'lucide-react';
import { useSession } from 'next-auth/react';
import * as React from 'react';
import { useSWRConfig } from 'swr';
import { DataState } from '@/components/data-state';
import { api, useAction, useApi, useCan } from '@/lib/api';
import { dateTime, label } from '@/lib/format';
import type { AuditEntry, Settings, TeamMember } from '@/lib/types';

const PROVIDERS: Record<string, string> = { openai: 'OpenAI-compatible', anthropic: 'Anthropic', google: 'Google', azure_openai: 'Azure OpenAI', ollama: 'Ollama' };

export default function SettingsPage() {
  const can = useCan();
  const { data, error, mutate } = useApi<Settings>('/settings');
  if (!data) return <DataState error={error} retry={() => void mutate()} />;
  const save = async (change: Partial<Settings>) => mutate(await api<Settings>('/settings', 'PUT', change), { revalidate: false });
  const editable = can('settings:write');

  return (
    <div className="space-y-6">
      <PageHeader className="border-b pb-4" title="Settings" description="Scoring, team access, the decision log, candidate privacy and branding." />
      <Tabs defaultValue="scoring" className="space-y-6">
        <TabsList className="max-w-4xl">
          <TabsTrigger value="scoring">Scoring and AI</TabsTrigger>
          <TabsTrigger value="log">Decision log</TabsTrigger>
          <TabsTrigger value="users">Team</TabsTrigger>
          {can('applications:delete') && <TabsTrigger value="privacy">Privacy</TabsTrigger>}
          <TabsTrigger value="branding">Branding</TabsTrigger>
        </TabsList>
        <TabsContent value="scoring"><Scoring settings={data} save={save} editable={editable} /></TabsContent>
        <TabsContent value="log"><DecisionLog /></TabsContent>
        <TabsContent value="users"><Team /></TabsContent>
        <TabsContent value="privacy"><Privacy /></TabsContent>
        <TabsContent value="branding"><Branding settings={data} save={save} editable={editable} /></TabsContent>
      </Tabs>
    </div>
  );
}

interface SectionProps {
  settings: Settings;
  save: (change: Partial<Settings>) => Promise<unknown>;
  editable: boolean;
}

function Scoring({ settings, save, editable }: SectionProps) {
  const { busy, run } = useAction();
  const [weights, setWeights] = React.useState(settings.weights);
  const total = weights.skills + weights.experience + weights.seniority;
  const { ai } = settings;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /><CardTitle className="text-xl">Scoring and AI</CardTitle></div>
        <CardDescription>How match scores are calculated</CardDescription>
      </CardHeader>
      <CardContent className="max-w-md space-y-6">
        <div className="space-y-2 rounded-lg border p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">AI model</span>
            <Badge variant={ai.enabled ? 'success' : 'secondary'}>{ai.enabled ? 'Connected' : 'Not connected'}</Badge>
          </div>
          <p className="text-muted-foreground">
            {ai.enabled
              ? `${PROVIDERS[ai.provider] ?? ai.provider}, ${ai.model}. If a request fails, rules take over.`
              : 'Scores come from rules: listed skills, stated years and job level. To connect a model, set an API key on the server. The README explains how.'}
          </p>
        </div>
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Weights <span className={total === 100 ? 'text-muted-foreground' : 'text-destructive'}>(total {total}%)</span></h3>
          {([['skills', 'Skills'], ['experience', 'Experience'], ['seniority', 'Seniority']] as const).map(([key, name]) => (
            <div key={key} className="space-y-1.5">
              <div className="flex justify-between text-sm"><label htmlFor={`w-${key}`}>{name}</label><span className="font-mono">{weights[key]}%</span></div>
              <input id={`w-${key}`} type="range" min={0} max={100} step={5} disabled={!editable} value={weights[key]} onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })} className="w-full accent-primary" />
            </div>
          ))}
        </div>
        {editable ? (
          <div className="space-y-2">
            <Button disabled={busy || total !== 100} onClick={() => void run(() => save({ weights }), 'Weights saved and scores updated')}>Save weights</Button>
            {total !== 100 && <p className="text-xs text-destructive">The weights must add up to 100%.</p>}
          </div>
        ) : <p className="text-sm text-muted-foreground">Only admins can change this.</p>}
      </CardContent>
    </Card>
  );
}

function DecisionLog() {
  const { data, error, mutate } = useApi<AuditEntry[]>('/analytics/audit-log');
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /><CardTitle className="text-xl">Decision log</CardTitle></div>
        <CardDescription>Who did what, including each time a recruiter accepted or overrode a suggestion. The latest 200 entries.</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {data ? (
          <DataTable
            className="rounded-none border-x-0 border-b-0"
            keyField="id" data={data} emptyMessage="Nothing recorded yet."
            columns={[
              { key: 'createdAt', header: 'Time', cell: (e) => <span className="text-xs">{dateTime(e.createdAt)}</span> },
              { key: 'actorName', header: 'Person' },
              { key: 'action', header: 'Action', cell: (e) => <Badge variant={e.action.startsWith('Overrode') ? 'warning' : 'secondary'}>{e.action}</Badge> },
              { key: 'subject', header: 'About' },
              { key: 'detail', header: 'Details' },
            ]}
          />
        ) : <DataState error={error} retry={() => void mutate()} />}
      </CardContent>
    </Card>
  );
}

function Team() {
  const can = useCan();
  const { data: session } = useSession();
  const { busy, run } = useAction();
  const { data, error, mutate } = useApi<TeamMember[]>('/users');
  const [adding, setAdding] = React.useState(false);
  const [form, setForm] = React.useState({ name: '', email: '', role: UserRole.RECRUITER as UserRole });
  const [created, setCreated] = React.useState<{ user: TeamMember; temporaryPassword: string } | null>(null);
  const roles = Object.values(UserRole).filter((r) => r !== 'CANDIDATE' && (r !== 'ADMIN' || can('users:write')));

  const close = () => {
    setAdding(false);
    setCreated(null);
    setForm({ name: '', email: '', role: UserRole.RECRUITER });
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      setCreated(await api('/users', 'POST', form));
      await mutate();
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /><CardTitle className="text-xl">Team</CardTitle></div>
          <CardDescription>People who can sign in, and what they can do</CardDescription>
        </div>
        {can('users:invite') && <Button size="sm" onClick={() => setAdding(true)}>Add person</Button>}
      </CardHeader>
      <CardContent className="space-y-3">
        {!data && <DataState error={error} retry={() => void mutate()} />}
        {data?.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{m.name}</p>
              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <RoleBadge role={m.role} />
              <Badge variant={m.status === 'ACTIVE' ? 'success' : 'secondary'}>{label(m.status)}</Badge>
              {can('users:write') && m.id !== session?.user.id && (
                <Button
                  variant="outline" size="sm" disabled={busy}
                  onClick={() => void run(async () => {
                    await api(`/users/${m.id}/status`, 'PATCH', { status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' });
                    await mutate();
                  }, m.status === 'ACTIVE' ? `${m.name} can no longer sign in` : `${m.name} can sign in again`)}
                >
                  {m.status === 'ACTIVE' ? 'Suspend' : 'Restore'}
                </Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>

      <Dialog open={adding} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{created ? 'Account created' : 'Add a person'}</DialogTitle>
            <DialogDescription>{created ? 'Copy the password now. It is shown only once.' : 'You get a password to pass on. No email is sent.'}</DialogDescription>
          </DialogHeader>
          {created ? (
            <div className="space-y-4">
              <p className="text-sm">{created.user.name}, {created.user.email}</p>
              <Input readOnly aria-label="Password" value={created.temporaryPassword} className="font-mono" onFocus={(e) => e.target.select()} />
              <DialogFooter><Button onClick={close}>Done</Button></DialogFooter>
            </div>
          ) : (
            <form onSubmit={add} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="u-name">Name</Label><Input id="u-name" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="u-email">Email</Label><Input id="u-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-2">
                <Label htmlFor="u-role">Role</Label>
                <NativeSelect id="u-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
                  {roles.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                </NativeSelect>
              </div>
              <DialogFooter><Button type="submit" disabled={busy}>Create account</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Privacy() {
  const { busy, run } = useAction();
  const { mutate } = useSWRConfig();
  const [email, setEmail] = React.useState('');
  const purge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm(`Delete everything about ${email}? This cannot be undone.`)) return;
    void run(async () => {
      await api('/candidates/purge', 'POST', { email });
      setEmail('');
      await mutate(() => true);
    }, 'Candidate data deleted');
  };
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><Trash2 className="h-5 w-5 text-destructive" /><CardTitle className="text-xl">Delete a candidate&apos;s data</CardTitle></div>
        <CardDescription>For deletion requests, such as those under GDPR. Removes the profile, resume, applications, interviews and scorecards, and takes the name out of the decision log.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={purge} className="max-w-md space-y-3">
          <div className="space-y-2"><Label htmlFor="p-email">Candidate email</Label><Input id="p-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Button variant="destructive" type="submit" disabled={busy}>Delete for good</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Branding({ settings, save, editable }: SectionProps) {
  const { busy, run } = useAction();
  const { mutate } = useSWRConfig();
  const [companyName, setCompanyName] = React.useState(settings.companyName);
  const [accentColor, setAccentColor] = React.useState(settings.accentColor ?? '#4f46e5');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await save({ companyName, accentColor });
      await mutate('/settings/branding');
    }, 'Branding saved');
  };
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><Palette className="h-5 w-5 text-primary" /><CardTitle className="text-xl">Branding</CardTitle></div>
        <CardDescription>The company name candidates see, and the color your team sees</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="max-w-md space-y-4">
          <div className="space-y-2"><Label htmlFor="company">Company name</Label><Input id="company" required maxLength={100} disabled={!editable} value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></div>
          <div className="space-y-2">
            <Label htmlFor="accent">Main color</Label>
            <div className="flex items-center gap-3">
              <input type="color" aria-label="Pick a color" disabled={!editable} value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : '#4f46e5'} onChange={(e) => setAccentColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded border" />
              <Input id="accent" pattern="#[0-9a-fA-F]{6}" title="A hex color such as #4f46e5" required disabled={!editable} value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
            </div>
          </div>
          {editable ? <Button type="submit" disabled={busy}>Save branding</Button> : <p className="text-sm text-muted-foreground">Only admins can change this.</p>}
        </form>
      </CardContent>
    </Card>
  );
}
