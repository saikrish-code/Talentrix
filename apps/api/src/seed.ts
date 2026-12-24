import { type ApplicationStatus, Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AiService } from './ai/ai.service';
import { MatchingService } from './ai/matching.service';
import { readSettings } from './settings/tenant-settings';

/**
 * Creates the demo company once. It does nothing when the company already exists,
 * so it is safe to run on every start.
 */
const DAY = 24 * 60 * 60_000;
const SLUG = 'acme';
const ago = (days: number) => new Date(Date.now() - days * DAY);

const JOBS = [
  {
    title: 'Senior Full Stack Engineer', department: 'Engineering', city: 'San Francisco', workMode: 'HYBRID', seniority: 'SENIOR', status: 'OPEN', openings: 2, salary: [160000, 210000],
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'AWS'],
    description: 'You will build and run the product our customers use every day, from the React interface to the Node.js services and PostgreSQL database behind it.\n\nYou will choose the technical approach for your features, review the work of others and keep what you ship reliable.',
    requirements: ['5+ years building web applications', 'Strong TypeScript, React and Node.js', 'Confident designing PostgreSQL schemas and queries'],
  },
  {
    title: 'Staff Infrastructure Engineer', department: 'Engineering', city: 'Austin', workMode: 'ONSITE', seniority: 'STAFF', status: 'OPEN', openings: 1, salary: [180000, 240000],
    skills: ['Kubernetes', 'Terraform', 'Go', 'AWS', 'Datadog'],
    description: 'You will own the platform our services run on: Kubernetes clusters, infrastructure as code, and the monitoring that tells us when something is wrong.\n\nYou will set direction for reliability across engineering.',
    requirements: ['8+ years in infrastructure or backend engineering', 'Production Kubernetes and Terraform', 'Experience leading incident response'],
  },
  {
    title: 'Product Manager, AI Platform', department: 'Product', city: 'New York', workMode: 'REMOTE', seniority: 'LEAD', status: 'OPEN', openings: 1, salary: [170000, 220000],
    skills: ['Roadmapping', 'User Research', 'SQL', 'Agile', 'A/B Testing'],
    description: 'You will decide what our AI platform does next, based on research with customers and evidence from the product.\n\nYou will work with engineering and design from the first problem statement to launch.',
    requirements: ['5+ years in product management', 'Has shipped a technical product', 'Comfortable answering questions with SQL'],
  },
  {
    title: 'Product Designer', department: 'Design', city: 'New York', workMode: 'REMOTE', seniority: 'MID', status: 'DRAFT', openings: 1, salary: [120000, 150000],
    skills: ['Figma', 'User Research'],
    description: 'You will design clear, usable interfaces for recruiters and candidates.',
    requirements: ['3+ years designing digital products'],
  },
] as const;

const PEOPLE: Array<{ name: [string, string]; title: string; company: string; years: number; city: string; job: number; source: string; stages: Array<[ApplicationStatus, number]>; skills: string[]; work: string; degree: string; ask: [string, string] }> = [
  { name: ['Sarah', 'Jenkins'], title: 'Senior Full Stack Engineer', company: 'Northwind Pay', years: 6.5, city: 'San Francisco, CA', job: 0, source: 'Career Page', stages: [['APPLIED', 12], ['SCREENING', 11], ['SHORTLISTED', 9], ['INTERVIEW', 6]], skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'AWS', 'GraphQL', 'Redis'], work: 'Led the billing service migration and cut response time by 35%. Mentored four engineers.', degree: 'BSc Computer Science, University of California', ask: ['2 weeks notice', '$185,000'] },
  { name: ['Marcus', 'Vance'], title: 'Software Engineer', company: 'Brightleaf', years: 4, city: 'Oakland, CA', job: 0, source: 'LinkedIn', stages: [['APPLIED', 9], ['SCREENING', 7]], skills: ['React', 'TypeScript', 'Node.js', 'MongoDB'], work: 'Built the customer dashboard in React and its Node.js API.', degree: 'BSc Software Engineering, San Jose State University', ask: ['1 month notice', '$150,000'] },
  { name: ['Elena', 'Rostova'], title: 'Frontend Engineer', company: 'Pixelworks', years: 3, city: 'Seattle, WA', job: 0, source: 'Career Page', stages: [['APPLIED', 2]], skills: ['React', 'TypeScript', 'CSS', 'Next.js'], work: 'Rebuilt the design system and brought accessibility issues close to zero.', degree: 'BA Interaction Design, University of Washington', ask: ['Immediately', '$140,000'] },
  { name: ['Tom', 'Okafor'], title: 'Senior Backend Engineer', company: 'Harbor Freight Tech', years: 8, city: 'Denver, CO', job: 0, source: 'Referral', stages: [['APPLIED', 40], ['SCREENING', 38], ['SHORTLISTED', 35], ['INTERVIEW', 30], ['OFFER', 24], ['HIRED', 21]], skills: ['Node.js', 'TypeScript', 'PostgreSQL', 'AWS', 'Kafka', 'React'], work: 'Designed the order pipeline that handles two million events a day.', degree: 'MSc Computer Science, University of Colorado', ask: ['1 month notice', '$195,000'] },
  { name: ['David', 'Chen'], title: 'Staff Infrastructure Engineer', company: 'Cloudrail', years: 9, city: 'Austin, TX', job: 1, source: 'LinkedIn', stages: [['APPLIED', 20], ['SCREENING', 18], ['SHORTLISTED', 15], ['INTERVIEW', 10], ['OFFER', 1]], skills: ['Kubernetes', 'Terraform', 'Go', 'AWS', 'Datadog', 'PostgreSQL'], work: 'Runs 40 Kubernetes clusters and led the move to Terraform.', degree: 'BSc Computer Engineering, University of Texas', ask: ['2 weeks notice', '$230,000'] },
  { name: ['Priya', 'Nair'], title: 'DevOps Engineer', company: 'Lumen Labs', years: 5, city: 'Dallas, TX', job: 1, source: 'Career Page', stages: [['APPLIED', 14], ['SCREENING', 12], ['REJECTED', 10]], skills: ['AWS', 'Docker', 'Jenkins', 'Linux'], work: 'Maintains build pipelines for twelve teams.', degree: 'BTech Information Technology, Anna University', ask: ['1 month notice', '$160,000'] },
  { name: ['Alex', 'Rivera'], title: 'Senior Product Manager', company: 'Fieldnote', years: 6, city: 'New York, NY', job: 2, source: 'Career Page', stages: [['APPLIED', 13], ['SCREENING', 10], ['SHORTLISTED', 7]], skills: ['Roadmapping', 'Agile', 'SQL', 'User Research', 'Figma'], work: 'Launched the reporting product, now used by 60% of customers.', degree: 'BA Economics, New York University', ask: ['1 month notice', '$190,000'] },
  { name: ['Hannah', 'Weiss'], title: 'Product Manager', company: 'Kite Health', years: 4, city: 'Boston, MA', job: 2, source: 'Referral', stages: [['APPLIED', 3], ['SCREENING', 1]], skills: ['Roadmapping', 'User Research', 'Scrum'], work: 'Runs discovery for the patient booking app.', degree: 'BSc Psychology, Boston University', ask: ['6 weeks notice', '$165,000'] },
];

/** A small one-page PDF, so sample candidates have a file that opens. */
function pdf(lines: string[]): Buffer {
  const escape = (s: string) => s.replace(/[\\()]/g, '\\$&');
  const content = `BT /F1 11 Tf 56 780 Td 17 TL ${lines.map((l, i) => (i ? `T* (${escape(l)}) Tj` : `/F1 18 Tf (${escape(l)}) Tj /F1 11 Tf`)).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

async function seed(prisma: PrismaClient) {
  if (await prisma.tenant.findUnique({ where: { slug: SLUG } })) return;
  const ai = new AiService();
  const matching = new MatchingService(ai);
  const passwordHash = await bcrypt.hash('password123', 10);

  await prisma.$transaction(
    async (tx) => {
      const tenant = await tx.tenant.create({ data: { name: 'Acme Corp', slug: SLUG } });
      const tenantId = tenant.id;
      const { weights } = readSettings(tenant.settings);
      const user = (name: string, email: string, role: 'ADMIN' | 'RECRUITER' | 'HIRING_MANAGER' | 'INTERVIEWER') =>
        tx.user.create({ data: { name, email, role, tenantId, passwordHash } });
      const admin = await user('Sai Krishna S', 'admin@talentrix.io', 'ADMIN');
      const recruiter = await user('Maya Torres', 'recruiter@talentrix.io', 'RECRUITER');
      const manager = await user('Daniel Brooks', 'manager@talentrix.io', 'HIRING_MANAGER');
      const interviewer = await user('Ines Laurent', 'interviewer@talentrix.io', 'INTERVIEWER');

      const jobs = [];
      for (const [i, j] of JOBS.entries()) {
        const job = await tx.job.create({
          data: {
            tenantId, title: j.title, department: j.department, location: { city: j.city, country: 'USA' },
            workMode: j.workMode, employmentType: 'FULL_TIME', seniority: j.seniority, status: j.status,
            openings: j.openings, description: j.description, requirements: [...j.requirements], skills: [...j.skills],
            salaryRange: { min: j.salary[0], max: j.salary[1], currency: 'USD' },
            hiringManagerId: manager.id, recruiterId: recruiter.id,
            publishedAt: j.status === 'OPEN' ? ago(45 - i * 5) : null, createdAt: ago(46 - i * 5),
          },
        });
        const { vector, model } = await ai.embed([j.title, j.description, ...j.requirements, ...j.skills].join('\n'));
        await tx.$executeRaw`UPDATE jobs SET embedding = ${vector}::vector, "embeddingModel" = ${model} WHERE id = ${job.id}`;
        jobs.push(job);
      }

      const applications: Array<{ id: string }> = [];
      for (const p of PEOPLE) {
        const [firstName, lastName] = p.name;
        const email = `${firstName}.${lastName}@example.com`.toLowerCase();
        const summary = `${p.title} with ${p.years} years of experience, currently at ${p.company}.`;
        const lines = [`${firstName} ${lastName}`, `${p.title} - ${p.city} - ${email}`, '', summary, '', 'Experience', `${p.title}, ${p.company}`, p.work, '', 'Skills', p.skills.join(', '), '', 'Education', p.degree];
        const text = lines.join('\n');
        const data = pdf(lines);
        const [degree, institution] = p.degree.split(', ') as [string, string];
        const candidate = await tx.candidateProfile.create({
          data: {
            tenantId, email, firstName, lastName, location: p.city, summary, skills: p.skills,
            totalExperienceYears: p.years, currentTitle: p.title, currentCompany: p.company, createdAt: ago(p.stages[0]![1]),
            parsedResume: { summary, skills: p.skills, experience: [{ company: p.company, title: p.title, startDate: '', endDate: null, description: p.work }], education: [{ institution, degree, field: '', startDate: '', endDate: null }], certifications: [], languages: ['English'] },
            documents: { create: { type: 'RESUME', name: `${firstName}_${lastName}_Resume.pdf`, mimeType: 'application/pdf', sizeBytes: data.length, data, text, uploadedAt: ago(p.stages[0]![1]) } },
          },
        });
        const { vector, model } = await ai.embed(text);
        await tx.$executeRaw`UPDATE candidate_profiles SET embedding = ${vector}::vector, "embeddingModel" = ${model} WHERE id = ${candidate.id}`;
        const job = jobs[p.job]!;
        const input = { text, skills: p.skills, years: p.years, currentTitle: p.title };
        const score = await matching.score(input, job, weights, false);
        applications.push(
          await tx.application.create({
            data: {
              tenantId, jobId: job.id, candidateId: candidate.id, status: p.stages.at(-1)![0], source: p.source,
              matchScore: score.overallScore, matchScoreBreakdown: { ...score },
              prescreenSummary: { ...matching.prescreen(input, job, score, { availability: p.ask[0], salaryExpectation: p.ask[1] }) },
              stageHistory: p.stages.map(([stage, days], i) => ({ stage, movedByName: i ? recruiter.name : p.source, movedAt: ago(days).toISOString() })),
              createdAt: ago(p.stages[0]![1]),
            },
          })
        );
      }

      const at = (days: number, hour: number) => {
        const date = new Date(Date.now() + days * DAY);
        date.setUTCHours(hour, 0, 0, 0);
        return date;
      };
      const interview = (index: number, type: 'TECHNICAL' | 'SYSTEM_DESIGN' | 'BEHAVIORAL', round: number, startAt: Date, status: 'SCHEDULED' | 'COMPLETED') =>
        tx.interview.create({
          data: {
            tenantId, applicationId: applications[index]!.id, type, round, status, startAt,
            endAt: new Date(startAt.getTime() + 60 * 60_000), scheduledById: recruiter.id,
            panel: { create: [admin, interviewer].map((u) => ({ interviewerId: u.id })) },
          },
        });
      await interview(0, 'TECHNICAL', 1, at(2, 10), 'SCHEDULED');
      const done = await interview(4, 'SYSTEM_DESIGN', 2, at(-5, 15), 'COMPLETED');
      const card = (interviewerId: string, decision: 'STRONG_YES' | 'YES', ratings: [number, number, number], strengths: string, weaknesses: string) => ({
        interviewId: done.id, interviewerId, decision, technicalRating: ratings[0], communicationRating: ratings[1], cultureFitRating: ratings[2],
        overallRating: Math.round((ratings[0] + ratings[1] + ratings[2]) / 3), strengths, weaknesses, notes: '',
      });
      await tx.interviewFeedback.createMany({
        data: [
          card(admin.id, 'STRONG_YES', [5, 4, 5], 'Clear reasoning about failure modes and cost.', 'Little experience with multi-region databases.'),
          card(interviewer.id, 'YES', [3, 4, 4], 'Explains trade-offs well.', 'Went light on capacity planning.'),
        ],
      });
      const panelSummary = {
        interviewers: 2, overallRecommendation: 'STRONG_YES',
        strengths: ['Clear reasoning about failure modes and cost.', 'Explains trade-offs well.'],
        concerns: ['Little experience with multi-region databases.', 'Went light on capacity planning.'],
        agreements: ['Communication: rated 4 out of 5', 'Culture and leadership: rated 4 to 5 out of 5'],
        disagreements: ['Technical depth: ratings range from 3 to 5 out of 5'],
      };
      await tx.application.update({ where: { id: applications[4]!.id }, data: { panelSummary, recruiterDecision: 'RECOMMEND' } });
    },
    { timeout: 60_000, maxWait: 20_000 }
  );
  console.log('Created the demo company');
}

const prisma = new PrismaClient();
seed(prisma)
  .catch((error) => {
    // Two servers can start at once; the one that loses the race has nothing to do
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return;
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
