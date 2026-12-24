import * as React from 'react';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

const EMPTY: ToastMessage[] = [];
let toasts: ToastMessage[] = EMPTY;
let nextId = 0;
const listeners = new Set<() => void>();

function set(next: ToastMessage[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

/** Shows a short message. Works from anywhere, not only from components. */
export function toast(message: Omit<ToastMessage, 'id'>) {
  set([...toasts, { ...message, id: String(++nextId) }].slice(-3));
}

export function dismissToast(id: string) {
  set(toasts.filter((t) => t.id !== id));
}

export function useToasts(): ToastMessage[] {
  return React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
    () => EMPTY
  );
}
