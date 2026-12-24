import { cn } from '@talentrix/ui';
import { Marked } from './marked';

/** A demo candidate's resume, marked the way Talentrix explains a score. */
export function SampleResume({ className }: { className?: string }) {
  return (
    <figure className={cn('paper rounded-t-lg p-8 shadow-lg', className)} aria-label="Sample resume with the evidence for its match score highlighted">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="font-display text-2xl font-semibold tracking-tight">Sarah Jenkins</p>
          <p className="mt-1 text-sm text-muted-foreground">Senior Full Stack Engineer, San Francisco</p>
        </div>
        <p className="text-right">
          <span className="font-display text-4xl font-semibold tracking-tight"><Marked>100%</Marked></span>
          <span className="mt-2 block text-xs text-muted-foreground">match</span>
        </p>
      </div>
      <div className="mt-6 space-y-5 border-t pt-5 text-sm leading-7">
        <div>
          <p className="font-medium">Experience</p>
          <p className="text-muted-foreground">Senior Full Stack Engineer at Northwind Pay, <Marked>6.5 years</Marked> in total. Led the billing service migration and mentored four engineers.</p>
        </div>
        <div>
          <p className="font-medium">Skills</p>
          <p className="text-muted-foreground"><Marked>React</Marked>, <Marked>TypeScript</Marked>, <Marked>Node.js</Marked>, <Marked>PostgreSQL</Marked>, <Marked>AWS</Marked>, GraphQL, Redis</p>
        </div>
        <div>
          <p className="font-medium">Why this score</p>
          <p className="text-muted-foreground">Shows 5 of 5 skills the job lists. The job asks for 5 years or more.</p>
        </div>
      </div>
      <figcaption className="mt-5 border-t pt-4 text-xs text-muted-foreground">Sample candidate from the demo</figcaption>
    </figure>
  );
}
