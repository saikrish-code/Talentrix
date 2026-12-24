'use client';

import { hasPermission, type Permission } from '@talentrix/shared-types';
import { toast } from '@talentrix/ui';
import { signOut, useSession } from 'next-auth/react';
import { useState } from 'react';
import useSWR from 'swr';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function request(path: string, method: string, body?: unknown) {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api/proxy${path}`, {
    method,
    ...(body !== undefined && !isForm ? { headers: { 'content-type': 'application/json' } } : {}),
    ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
  });
  if (response.ok) return response;
  if (response.status === 401) void signOut({ callbackUrl: '/auth/login?expired=1' });
  const details = await response.json().catch(() => null);
  const message =
    response.status === 429
      ? 'Too many requests. Please wait a minute and try again.'
      : response.status === 413
        ? 'This file is too large. The limit is 4 MB.'
        : typeof details?.message === 'string' && response.status !== 500
          ? details.message
          : 'Something went wrong. Please try again.';
  throw new ApiError(message, response.status);
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return (await request(path, method, body)).json();
}

export async function apiFile(path: string): Promise<Blob> {
  return (await request(path, 'GET')).blob();
}

/** Loads data and keeps it fresh. Pass null to wait. */
export function useApi<T>(path: string | null) {
  return useSWR<T, ApiError>(path, (key: string) => api<T>(key), {
    shouldRetryOnError: (error: ApiError) => error.status >= 500,
    errorRetryCount: 3,
  });
}

/** Runs one action at a time, shows its error, and says whether it worked. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, done?: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      await action();
      if (done) toast({ title: done });
      return true;
    } catch (error) {
      toast({
        title: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}

export function useCan() {
  const { data } = useSession();
  return (permission: Permission) => Boolean(data && hasPermission(data.user.role, permission));
}
