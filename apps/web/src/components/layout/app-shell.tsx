'use client';

import type { Permission } from '@talentrix/shared-types';
import {
  Avatar, AvatarFallback, Button, cn, CommandDialog, CommandEmpty, CommandGroup, CommandInput,
  CommandItem, CommandList, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger, Logo, WaitingDot,
} from '@talentrix/ui';
import {
  BarChart3, Bell, Briefcase, CalendarDays, ChevronLeft, ChevronRight, Globe, Kanban,
  LayoutDashboard, LogOut, Mail, Menu, Search, Settings, Users, X,
} from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { useApi, useCan } from '@/lib/api';
import { employer, fullName, initials, label } from '@/lib/format';
import type { CandidateRow, Dashboard, Job } from '@/lib/types';

const NAV: Array<{ title: string; href: string; icon: typeof Users; needs?: Permission }> = [
  { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { title: 'Jobs', href: '/jobs', icon: Briefcase, needs: 'jobs:read' },
  { title: 'Candidates', href: '/candidates', icon: Users, needs: 'applications:update' },
  { title: 'Recruitments', href: '/recruitments', icon: Kanban, needs: 'applications:update' },
  { title: 'Interviews', href: '/interviews', icon: CalendarDays, needs: 'interviews:read' },
  { title: 'Emails', href: '/settings/templates', icon: Mail, needs: 'applications:update' },
  { title: 'Analytics', href: '/analytics', icon: BarChart3, needs: 'reports:read' },
  { title: 'Career page', href: '/careers', icon: Globe },
  { title: 'Settings', href: '/settings', icon: Settings, needs: 'settings:read' },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function useBranding() {
  const { data } = useApi<{ companyName: string; accentColor: string | null }>('/settings/branding');
  const accent = data?.accentColor;
  React.useEffect(() => {
    if (!accent) return;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16) / 255) as [number, number, number];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const spread = max - min;
    const l = (max + min) / 2;
    const s = spread ? spread / (1 - Math.abs(2 * l - 1)) : 0;
    const h = !spread
      ? 0
      : max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const color = `${Math.round(h * 60)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
    const values = {
      '--primary': color,
      '--ring': color,
      // Dark text on light accents, so buttons stay readable
      '--primary-foreground': luminance > 0.4 ? '224 71.4% 4.1%' : '0 0% 98%',
    };
    const root = document.documentElement.style;
    Object.entries(values).forEach(([name, value]) => root.setProperty(name, value));
    return () => Object.keys(values).forEach((name) => root.removeProperty(name));
  }, [accent]);
  return employer(data?.companyName);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const can = useCan();
  const company = useBranding();
  const [collapsed, setCollapsed] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);

  React.useEffect(() => setMenuOpen(false), [pathname]);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nav = NAV.filter((item) => !item.needs || can(item.needs));
  // The most specific match wins, so /settings/templates does not also mark Settings
  const active = nav
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const user = session?.user;
  const logOut = () => void signOut({ callbackUrl: '/auth/login' });

  return (
    <div className="flex min-h-screen bg-canvas text-foreground">
      {menuOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setMenuOpen(false)} />
      )}
      <aside
        className={cn(
          'ink fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col transition-transform md:sticky md:top-0 md:z-30 md:visible md:translate-x-0',
          menuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
          collapsed && 'md:w-16'
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          <div className={cn('min-w-0', collapsed && 'md:hidden')}>
            <Logo size="md" />
            {company && <p className="truncate text-xs text-muted-foreground">{company}</p>}
          </div>
          <Button
            variant="ghost" size="sm" className="hidden h-8 w-8 p-0 md:inline-flex"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 md:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X />
          </Button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {nav.map(({ title, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === active ? 'page' : undefined}
              className={cn(
                'flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                href === active
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                collapsed && 'md:justify-center md:px-2'
              )}
              title={collapsed ? title : undefined}
            >
              <Icon className={cn('h-4 w-4 shrink-0', href === active && 'text-primary')} />
              <span className={cn(collapsed && 'md:sr-only')}>{title}</span>
            </Link>
          ))}
        </nav>

        {user && (
          <div className="flex items-center justify-between gap-2 border-t p-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar className={cn('h-9 w-9', collapsed && 'md:h-8 md:w-8')}>
                <AvatarFallback>{initials(user.name)}</AvatarFallback>
              </Avatar>
              <div className={cn('min-w-0', collapsed && 'md:hidden')}>
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{label(user.role)}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" className={cn('h-8 w-8 p-0', collapsed && 'md:hidden')} onClick={logOut} aria-label="Log out">
              <LogOut className="text-muted-foreground" />
            </Button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-canvas px-4 sm:px-6">
          <Button variant="ghost" size="sm" className="h-9 w-9 p-0 md:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          <Button
            variant="outline"
            className="h-9 min-w-0 max-w-md flex-1 justify-start text-sm font-normal text-muted-foreground"
            onClick={() => setSearchOpen(true)}
          >
            <Search />
            <span className="truncate">Search</span>
            <kbd className="ml-auto hidden h-5 items-center rounded border bg-muted px-1.5 text-xs sm:inline-flex">
              Ctrl K
            </kbd>
          </Button>
          <div className="flex items-center gap-2 sm:gap-4">
            <Notifications />
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-9 gap-2 px-2" aria-label="My account">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback>{initials(user.name)}</AvatarFallback>
                    </Avatar>
                    <span className="hidden text-sm font-medium lg:inline">{user.name}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    {user.name}
                    <p className="text-xs font-normal text-muted-foreground">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {can('settings:read') && (
                    <DropdownMenuItem asChild><Link href="/settings">Settings</Link></DropdownMenuItem>
                  )}
                  <DropdownMenuItem asChild><Link href="/design-system">Design system</Link></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={logOut}>Log out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-8">{children}</main>
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} nav={nav} />
    </div>
  );
}

function Notifications() {
  const can = useCan();
  const { data } = useApi<Dashboard>('/analytics/dashboard');
  const pipeline = can('applications:update') ? '/recruitments' : '/dashboard';
  const items = data
    ? [
        { n: data.newThisWeek, text: `${plural(data.newThisWeek, 'new application')} this week`, href: pipeline },
        { n: data.awaitingScorecards, text: `${plural(data.awaitingScorecards, 'interview')} waiting for a scorecard`, href: '/interviews' },
        { n: data.waitingOverFiveDays, text: `${plural(data.waitingOverFiveDays, 'candidate')} in the same stage for over 5 days`, href: pipeline },
      ].filter((item) => item.n > 0)
    : [];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="relative h-9 w-9 rounded-full p-0" aria-label="Notifications">
          <Bell />
          {items.length > 0 && <WaitingDot className="absolute right-1.5 top-1.5" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((item) => (
          <DropdownMenuItem key={item.text} asChild>
            <Link href={item.href}>{item.text}</Link>
          </DropdownMenuItem>
        ))}
        {!items.length && <p className="px-2 py-3 text-sm text-muted-foreground">Nothing needs your attention</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SearchDialog({ open, onOpenChange, nav }: { open: boolean; onOpenChange: (open: boolean) => void; nav: typeof NAV }) {
  const router = useRouter();
  const can = useCan();
  const { data: candidates } = useApi<CandidateRow[]>(open && can('applications:update') ? '/candidates' : null);
  const { data: jobs } = useApi<Job[]>(open && can('jobs:read') ? '/jobs' : null);
  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search candidates, jobs and pages" />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup heading="Pages">
          {nav.map((item) => (
            <CommandItem key={item.href} value={`page ${item.title}`} onSelect={() => go(item.href)}>{item.title}</CommandItem>
          ))}
        </CommandGroup>
        {!!candidates?.length && (
          <CommandGroup heading="Candidates">
            {candidates.map((c) => (
              <CommandItem key={c.id} value={`${fullName(c)} ${c.email} ${c.id}`} onSelect={() => go(`/candidates/${c.id}`)}>
                {fullName(c)}
                <span className="ml-2 truncate text-xs text-muted-foreground">{c.currentTitle}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!jobs?.length && (
          <CommandGroup heading="Jobs">
            {jobs.map((job) => (
              <CommandItem key={job.id} value={`${job.title} ${job.department} ${job.id}`} onSelect={() => go(`/jobs/${job.id}`)}>
                {job.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
