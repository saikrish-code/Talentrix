import type {
  ApplicationStatus, EmploymentType, InterviewDecision, InterviewQuestion, InterviewStatus,
  InterviewType, JobStatus, MatchScoreBreakdown, PanelSummary, ParsedResume, PrescreenSummary,
  ScoringWeights, SeniorityLevel, UserRole, WorkMode,
} from '@talentrix/shared-types';

/** What the API returns, with dates as ISO strings. */

export interface JobFields {
  title: string;
  department: string;
  location: { city: string; country: string };
  workMode: WorkMode;
  employmentType: EmploymentType;
  seniority: SeniorityLevel;
  description: string;
  requirements: string[];
  skills: string[];
  salaryRange: { min: number; max: number; currency: string } | null;
}

export interface PublicJob extends JobFields {
  id: string;
  publishedAt: string;
  tenant: { name: string };
}

export interface Job extends JobFields {
  id: string;
  status: JobStatus;
  openings: number;
  createdAt: string;
  _count?: { applications: number };
  hiringManager?: { id: string; name: string } | null;
}

interface Person {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Shortlist {
  applicants: Array<{
    id: string;
    status: ApplicationStatus;
    matchScore: number | null;
    matchScoreBreakdown: MatchScoreBreakdown | null;
    candidate: Person & { currentTitle: string | null; currentCompany: string | null; skills: string[] };
  }>;
  similar: Array<Person & { currentTitle: string | null; skills: string[]; similarity: number }>;
}

export interface CandidateRow extends Person {
  email: string;
  currentTitle: string | null;
  totalExperienceYears: number | null;
  skills: string[];
  applications: Array<{ id: string; status: ApplicationStatus; matchScore: number | null; job: { title: string } }>;
}

export type Decision = 'RECOMMEND' | 'HOLD' | 'REJECT';

export interface StageChange {
  stage: ApplicationStatus;
  movedByName: string;
  movedAt: string;
}

export interface CandidateApplication {
  id: string;
  status: ApplicationStatus;
  matchScore: number | null;
  matchScoreBreakdown: MatchScoreBreakdown | null;
  prescreenSummary: PrescreenSummary | null;
  panelSummary: PanelSummary | null;
  recruiterDecision: Decision | null;
  coverLetterText: string | null;
  source: string | null;
  stageHistory: StageChange[];
  createdAt: string;
  job: { id: string; title: string };
  interviews: Array<{ id: string; type: InterviewType; round: number; status: InterviewStatus; startAt: string | null }>;
}

export interface CandidateDocument {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  text: string;
}

export interface Candidate extends Person {
  email: string;
  phone: string | null;
  location: string | null;
  linkedinUrl: string | null;
  currentTitle: string | null;
  currentCompany: string | null;
  totalExperienceYears: number | null;
  summary: string | null;
  skills: string[];
  parsedResume: ParsedResume | null;
  documents: CandidateDocument[];
  applications: CandidateApplication[];
}

export interface PipelineCard {
  id: string;
  status: ApplicationStatus;
  matchScore: number | null;
  stageHistory: StageChange[];
  createdAt: string;
  candidate: Person;
  job: { id: string; title: string };
}

export interface Feedback {
  interviewer: { id: string; name: string };
  decision: InterviewDecision;
  technicalRating: number;
  communicationRating: number;
  cultureFitRating: number;
  strengths: string;
  weaknesses: string;
  notes: string;
  questionNotes: Record<string, string> | null;
}

export interface Interview {
  id: string;
  type: InterviewType;
  round: number;
  status: InterviewStatus;
  startAt: string | null;
  durationMinutes: number;
  meetingUrl: string | null;
  scheduleToken: string | null;
  questions: InterviewQuestion[] | null;
  application: { id: string; candidate: Person & { email: string }; job: { id: string; title: string } };
  panel: Array<{ interviewer: { id: string; name: string } }>;
  feedbacks: Feedback[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: string;
}

export interface Dashboard {
  openJobs: number;
  activeCandidates: number;
  newThisWeek: number;
  upcomingInterviews: number;
  awaitingScorecards: number;
  timeToHireDays: number | null;
  waitingOverFiveDays: number;
}

export interface Summary {
  applications: number;
  hired: number;
  timeToHireDays: number | null;
  decisions: number;
  suggestionsAcceptedPct: number | null;
  funnel: Array<{ stage: string; count: number; percentage: number }>;
  sources: Array<{ source: string; count: number; percentage: number }>;
  interviewers: Array<{ name: string; interviews: number }>;
  insight: string;
  aiEnabled: boolean;
}

export type TemplateType = 'received' | 'interview' | 'offer' | 'rejection';
export type Templates = Record<TemplateType, { subject: string; body: string }>;

export interface Settings {
  companyName: string;
  accentColor: string | null;
  weights: ScoringWeights;
  templates: Templates;
  ai: { enabled: boolean; provider: string; model: string };
}

export interface AuditEntry {
  id: string;
  actorName: string;
  action: string;
  subject: string | null;
  detail: string | null;
  createdAt: string;
}
