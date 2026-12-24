'use client';

import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Input, Label, Logo } from '@talentrix/ui';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';

const DEMO = [
  { role: 'Admin', email: 'admin@talentrix.io' },
  { role: 'Recruiter', email: 'recruiter@talentrix.io' },
  { role: 'Hiring manager', email: 'manager@talentrix.io' },
  { role: 'Interviewer', email: 'interviewer@talentrix.io' },
];

const ERRORS: Record<string, string> = {
  CredentialsSignin: 'Wrong email or password.',
  TooManyAttempts: 'Too many attempts. Please wait a minute and try again.',
  Unavailable: 'The server is not responding. Please try again in a moment.',
};

/** Only paths on this site, so a crafted link cannot send people elsewhere after login. */
function safePath(callbackUrl: string | null) {
  if (!callbackUrl) return '/dashboard';
  try {
    const url = new URL(callbackUrl, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : '/dashboard';
  } catch {
    return '/dashboard';
  }
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = React.useState('admin@talentrix.io');
  const [password, setPassword] = React.useState('password123');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(params.get('expired') ? 'Your session ended. Please sign in again.' : '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await signIn('credentials', { email, password, redirect: false }).catch(() => undefined);
    if (result?.ok) {
      router.replace(safePath(params.get('callbackUrl')));
      router.refresh();
      return;
    }
    setLoading(false);
    setError(ERRORS[result?.error ?? 'Unavailable'] ?? 'We could not sign you in. Please try again.');
  };

  return (
    <Card className="border shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">Sign in to your account</CardTitle>
        <CardDescription>Enter your work email and password</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Work email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" required />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" required />
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col items-stretch space-y-4">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Signing in' : 'Sign in'}
            {!loading && <ArrowRight />}
          </Button>
          <div className="space-y-2 border-t pt-4">
            <p className="text-xs text-muted-foreground">
              This is a public demo. Pick a role to try, then sign in. Do not enter real candidate data.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO.map((account) => (
                <Button
                  key={account.email} type="button" size="sm"
                  variant={email === account.email ? 'secondary' : 'outline'}
                  aria-pressed={email === account.email}
                  onClick={() => {
                    setEmail(account.email);
                    setPassword('password123');
                    setError('');
                  }}
                >
                  {account.role}
                </Button>
              ))}
            </div>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <Logo size="lg" />
          <p className="text-sm text-muted-foreground">Recruitment platform</p>
        </div>
        <React.Suspense>
          <LoginForm />
        </React.Suspense>
        <p className="text-center text-sm text-muted-foreground">
          Looking for a job? <Link href="/careers" className="text-primary hover:underline">See open positions</Link>
        </p>
      </div>
    </div>
  );
}
