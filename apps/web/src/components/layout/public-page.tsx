import { Logo } from '@talentrix/ui';
import Link from 'next/link';

/** Frame for pages that candidates see. */
export function PublicPage({ action, children }: { action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6">
          <Link href="/careers" aria-label="Talentrix careers">
            <Logo size="lg" />
          </Link>
          {action}
        </div>
      </header>
      {children}
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Talentrix
      </footer>
    </div>
  );
}
