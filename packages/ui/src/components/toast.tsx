import * as React from 'react';
import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import { dismissToast, useToasts } from '../hooks/use-toast';
import { cn } from '../lib/utils';

/** Shows messages sent with toast(). Render it once, near the root of the app. */
export function Toaster() {
  const toasts = useToasts();
  return (
    <ToastPrimitive.Provider duration={5000}>
      {toasts.map(({ id, title, description, variant }) => (
        <ToastPrimitive.Root
          key={id}
          onOpenChange={(open) => !open && dismissToast(id)}
          className={cn(
            'relative break-words rounded-md [overflow-wrap:anywhere] border bg-background p-4 pr-10 shadow-lg data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-2',
            variant === 'destructive' && 'border-destructive'
          )}
        >
          <ToastPrimitive.Title
            className={cn('text-sm font-semibold', variant === 'destructive' && 'text-destructive')}
          >
            {title}
          </ToastPrimitive.Title>
          {description && (
            <ToastPrimitive.Description className="mt-1 text-sm text-muted-foreground">
              {description}
            </ToastPrimitive.Description>
          )}
          <ToastPrimitive.Close
            aria-label="Close"
            className="absolute right-3 top-3 rounded-sm opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <X className="h-4 w-4" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport className="fixed bottom-0 right-0 z-[100] flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
    </ToastPrimitive.Provider>
  );
}
