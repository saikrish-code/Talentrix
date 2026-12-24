'use client';

import * as React from 'react';
import {
  Logo,
  Button,
  Input,
  Label,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  StatusBadge,
  RoleBadge,
  Progress,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Avatar,
  AvatarFallback,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  DataTable,
  WaitingDot,
} from '@talentrix/ui';
import { UserRole, ApplicationStatus } from '@talentrix/shared-types';
import Link from 'next/link';
import { Calendar, Mail, MoreHorizontal, Search, Users } from 'lucide-react';
import { MatchBadge } from '@/components/match-badge';
import { StatRow } from '@/components/stat-card';

interface CandidateRow {
  id: string;
  name: string;
  role: string;
  status: ApplicationStatus;
  score: number;
}

export default function DesignSystemPage() {
  const [commandOpen, setCommandOpen] = React.useState(false);

  // Sample data for DataTable demo
  const columns = [
    { key: 'name', header: 'Candidate' },
    { key: 'role', header: 'Job' },
    {
      key: 'status',
      header: 'Status',
      cell: (row: CandidateRow) => <StatusBadge status={row.status} />,
    },
    { key: 'score', header: 'Match', cell: (row: CandidateRow) => <MatchBadge score={row.score} /> },
  ];

  const data: CandidateRow[] = [
    { id: '1', name: 'Sarah Jenkins', role: 'Senior Full Stack Engineer', status: ApplicationStatus.INTERVIEW, score: 94 },
    { id: '2', name: 'Alex Rivera', role: 'Product Manager', status: ApplicationStatus.SHORTLISTED, score: 88 },
    { id: '3', name: 'David Chen', role: 'Staff Infrastructure Engineer', status: ApplicationStatus.OFFER, score: 97 },
  ];

  return (
    <div className="min-h-screen bg-canvas text-foreground pb-20">
      {/* Header bar with Logo */}
      <header className="ink sticky top-0 z-40">
        <div className="container flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <Logo size="lg" />
            <span className="hidden text-sm text-muted-foreground sm:inline">Design system</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setCommandOpen(true)}>
              <Search /> Search sample
            </Button>
            <Button size="sm" asChild>
              <Link href="/jobs">Open jobs</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="container px-6 py-10 space-y-16">
        {/* Intro */}
        <section className="space-y-3">
          <h1 className="text-2xl font-semibold tracking-tight">Talentrix design system</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            The parts every Talentrix screen is built from. The frame is dark ink and the work lies on it like paper. Indigo marks the main action, yellow marks the evidence behind a match score, and the dot from the wordmark marks what waits for your team. Names and figures on this page are samples.
          </p>
        </section>

        {/* 1. Logo Wordmark */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Type and wordmark</h2>
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">Large</CardTitle>
              </CardHeader>
              <CardContent>
                <Logo size="lg" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">Medium</CardTitle>
              </CardHeader>
              <CardContent>
                <Logo size="md" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">Small</CardTitle>
              </CardHeader>
              <CardContent>
                <Logo size="sm" />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-2 pt-4">
            <h3 className="text-sm font-medium text-muted-foreground">Titles in Schibsted Grotesk, text in Inter</h3>
            <div className="space-y-3 rounded-lg border bg-card p-6">
              <div className="font-display text-3xl font-semibold tracking-tight">30 px, page title</div>
              <div className="font-display text-lg font-semibold">18 px, section title</div>
              <div className="font-display text-base font-semibold">16 px, card title</div>
              <div className="text-sm">14 px, text and tables</div>
              <div className="text-xs text-muted-foreground">12 px, captions and tags</div>
            </div>
          </div>
        </section>

        {/* 2. Color Palette & Status Semantics */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Color</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2 rounded-lg border bg-background p-4">
              <div className="ink flex h-10 items-center justify-center rounded text-xs font-medium">Ink</div>
              <p className="text-xs text-muted-foreground">The frame around the work</p>
            </div>
            <div className="space-y-2 rounded-lg border bg-background p-4">
              <div className="flex h-10 items-center justify-center rounded bg-marker text-xs font-medium text-marker-foreground">Highlighter</div>
              <p className="text-xs text-muted-foreground">Evidence behind a match score</p>
            </div>
            <div className="p-4 rounded-lg border bg-background space-y-2">
              <div className="h-10 rounded bg-primary flex items-center justify-center text-primary-foreground text-xs font-medium">Primary</div>
              <p className="text-xs text-muted-foreground">Indigo, for the main action and the selection</p>
            </div>
            <div className="p-4 rounded-lg border bg-card space-y-2">
              <div className="h-10 rounded border bg-card text-card-foreground flex items-center justify-center text-xs font-medium">Surface</div>
              <p className="text-xs text-muted-foreground">Cards and panels</p>
            </div>
            <div className="p-4 rounded-lg border bg-muted space-y-2">
              <div className="h-10 rounded bg-muted-foreground/20 flex items-center justify-center text-xs font-medium">Muted</div>
              <p className="text-xs text-muted-foreground">Quiet fills and hairlines</p>
            </div>
            <div className="p-4 rounded-lg border bg-destructive/10 space-y-2">
              <div className="h-10 rounded bg-destructive flex items-center justify-center text-destructive-foreground text-xs font-medium">Destructive</div>
              <p className="text-xs text-muted-foreground">Errors and rejections</p>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-medium text-muted-foreground">Stages: color marks an outcome</h3>
            <div className="flex flex-wrap gap-3 p-4 rounded-lg border bg-card items-center">
              <StatusBadge status={ApplicationStatus.APPLIED} />
              <StatusBadge status={ApplicationStatus.SCREENING} />
              <StatusBadge status={ApplicationStatus.SHORTLISTED} />
              <StatusBadge status={ApplicationStatus.INTERVIEW} />
              <StatusBadge status={ApplicationStatus.OFFER} />
              <StatusBadge status={ApplicationStatus.HIRED} />
              <StatusBadge status={ApplicationStatus.REJECTED} />
              <StatusBadge status={ApplicationStatus.WITHDRAWN} />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-medium text-muted-foreground">Roles</h3>
            <div className="flex flex-wrap gap-3 p-4 rounded-lg border bg-card items-center">
              <RoleBadge role={UserRole.ADMIN} />
              <RoleBadge role={UserRole.HR_MANAGER} />
              <RoleBadge role={UserRole.RECRUITER} />
              <RoleBadge role={UserRole.HIRING_MANAGER} />
              <RoleBadge role={UserRole.INTERVIEWER} />
              <RoleBadge role={UserRole.CANDIDATE} />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-medium text-muted-foreground">Tags</h3>
            <div className="flex flex-wrap gap-2 p-4 rounded-lg border bg-card items-center">
              <Badge variant="default">Full time</Badge>
              <Badge variant="secondary">Remote</Badge>
              <Badge variant="outline">Engineering</Badge>
              <Badge variant="info">Senior</Badge>
              <Badge variant="warning">Urgent</Badge>
            </div>
          </div>
        </section>

        {/* 3. Buttons & Actions */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Buttons</h2>
          <div className="flex flex-wrap gap-4 p-6 rounded-lg border bg-card items-center">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button size="sm">Small</Button>
            <Button disabled>Disabled</Button>
          </div>
        </section>

        {/* 4. Form Inputs & Selects */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Inputs, selects and avatars</h2>
          <div className="grid gap-6 md:grid-cols-3 p-6 rounded-lg border bg-card items-start">
            <div className="space-y-2">
              <Label htmlFor="email">Candidate email</Label>
              <Input id="email" placeholder="name@example.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="search">Job</Label>
              <Input id="search" placeholder="Title or department" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="select-role">Department</Label>
              <Select>
                <SelectTrigger id="select-role">
                  <SelectValue placeholder="Choose one" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="eng">Engineering</SelectItem>
                  <SelectItem value="product">Product</SelectItem>
                  <SelectItem value="design">Design</SelectItem>
                  <SelectItem value="sales">Sales</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-3 pt-2">
              <Label>Avatars</Label>
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>SJ</AvatarFallback>
                </Avatar>
                <Avatar>
                  <AvatarFallback>AR</AvatarFallback>
                </Avatar>
                <Avatar>
                  <AvatarFallback>DC</AvatarFallback>
                </Avatar>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Cards & Data Display */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Cards and figures</h2>
          <StatRow
            stats={[
              { title: 'Open jobs', value: 4, note: 'Shown on the career page' },
              { title: 'Average time to hire', value: '21 days', note: 'From application to hire' },
              { title: 'Suggestions accepted', value: null, empty: 'No decisions yet', note: '0 recruiter decisions' },
            ]}
          />
        </section>

        {/* 6. Progress and the waiting dot */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Progress and the waiting dot</h2>
          <div className="space-y-6 rounded-lg border bg-card p-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Skills weight</span>
                <span className="tabular-nums text-muted-foreground">50%</span>
              </div>
              <Progress value={50} aria-label="Skills weight" />
            </div>
            <p className="flex items-center gap-2 text-sm"><WaitingDot /> 2 interviews waiting for a scorecard</p>
          </div>
        </section>

        {/* 7. Tabs, menus and dialogs */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Tabs, menus and dialogs</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Tabs */}
            <Card>
              <CardHeader>
                <CardTitle>Tabs</CardTitle>
                <CardDescription>For views of the same thing</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="all">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="interviews">Interviews</TabsTrigger>
                    <TabsTrigger value="offers">Offers</TabsTrigger>
                  </TabsList>
                  <TabsContent value="all" className="py-4 text-sm text-muted-foreground">
                    Everyone with an active application
                  </TabsContent>
                  <TabsContent value="interviews" className="py-4 text-sm text-muted-foreground">
                    Candidates with an interview booked
                  </TabsContent>
                  <TabsContent value="offers" className="py-4 text-sm text-muted-foreground">
                    Candidates with an offer
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Dropdown & Modal */}
            <Card>
              <CardHeader>
                <CardTitle>Menus and dialogs</CardTitle>
                <CardDescription>For actions on one candidate</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-4 items-center">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      <MoreHorizontal /> Actions
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Candidate</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>Schedule interview</DropdownMenuItem>
                    <DropdownMenuItem>Open resume</DropdownMenuItem>
                    <DropdownMenuItem>Write an email</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive">Reject</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Dialog>
                  <DialogTrigger asChild>
                    <Button>Open dialog</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Schedule interview</DialogTitle>
                      <DialogDescription>
                        Choose who takes part
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Interviewer</Label>
                        <Input placeholder="Name" />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit">Schedule</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 8. Table & Command Palette */}
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Tables and search</h2>
          <Card>
            <CardHeader>
              <CardTitle>Applications</CardTitle>
              <CardDescription>The table used on every list page</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable columns={columns} data={data} keyField="id" />
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Command Palette Modal */}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder="Search candidates, jobs and pages" />
        <CommandList>
          <CommandEmpty>No results</CommandEmpty>
          <CommandGroup heading="Pages">
            <CommandItem onSelect={() => setCommandOpen(false)}>
              <Calendar className="mr-2 h-4 w-4" /> Interviews
            </CommandItem>
            <CommandItem onSelect={() => setCommandOpen(false)}>
              <Users className="mr-2 h-4 w-4" /> Candidates
            </CommandItem>
            <CommandItem onSelect={() => setCommandOpen(false)}>
              <Mail className="mr-2 h-4 w-4" /> Emails
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
