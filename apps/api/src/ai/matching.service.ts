import { Injectable } from '@nestjs/common';
import type {
  InterviewQuestion,
  MatchScoreBreakdown,
  PanelSummary,
  ParsedResume,
  PrescreenSummary,
  ScoringWeights,
  SeniorityLevel,
} from '@talentrix/shared-types';
import { AiService } from './ai.service';
import { findSkills, mentions, statedYears } from './text';

export interface JobForMatching {
  title: string;
  description: string;
  skills: string[];
  requirements: string[];
  seniority: string;
}

export interface CandidateForMatching {
  text: string;
  skills: string[];
  years: number | null;
  currentTitle: string | null;
}

export interface ParsedProfile {
  resume: ParsedResume;
  years: number | null;
  currentTitle: string | null;
  currentCompany: string | null;
}

// Level on a shared scale, and the experience usually expected at it
const LEVELS: Record<SeniorityLevel, { rank: number; years: number }> = {
  INTERN: { rank: 0, years: 0 },
  JUNIOR: { rank: 1, years: 1 },
  MID: { rank: 2, years: 3 },
  SENIOR: { rank: 3, years: 5 },
  LEAD: { rank: 4, years: 7 },
  STAFF: { rank: 4, years: 8 },
  PRINCIPAL: { rank: 5, years: 10 },
  DIRECTOR: { rank: 6, years: 10 },
  VP: { rank: 7, years: 12 },
  C_LEVEL: { rank: 8, years: 15 },
};

const clamp = (value: unknown) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
const str = (value: unknown, max = 2000) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const list = (value: unknown, max = 12) =>
  Array.isArray(value) ? value.map((v) => str(v, 400)).filter(Boolean).slice(0, max) : [];
const rows = (value: unknown, max = 15) =>
  Array.isArray(value)
    ? value.filter((v): v is Record<string, unknown> => !!v && typeof v === 'object').slice(0, max)
    : [];

export function overallScore(
  parts: Pick<MatchScoreBreakdown, 'skillsMatch' | 'experienceMatch' | 'seniorityMatch'>,
  weights: ScoringWeights
) {
  const total = weights.skills + weights.experience + weights.seniority || 1;
  return Math.round(
    (parts.skillsMatch * weights.skills +
      parts.experienceMatch * weights.experience +
      parts.seniorityMatch * weights.seniority) /
      total
  );
}

function titleRank(title: string | null, years: number | null): number {
  const t = (title ?? '').toLowerCase();
  if (/intern|trainee/.test(t)) return 0;
  if (/chief|\bc[te]o\b/.test(t)) return 8;
  if (/\bvp\b|vice president/.test(t)) return 7;
  if (/director|head of/.test(t)) return 6;
  if (/principal/.test(t)) return 5;
  if (/lead|staff|manager/.test(t)) return 4;
  if (/senior|\bsr\b/.test(t)) return 3;
  if (/junior|\bjr\b|associate/.test(t)) return 1;
  if (years === null) return 2;
  return years >= 5 ? 3 : years >= 2 ? 2 : 1;
}

@Injectable()
export class MatchingService {
  constructor(private readonly ai: AiService) {}

  async parseResume(text: string, jobSkills: string[]): Promise<ParsedProfile> {
    const out = await this.ai.json(
      `You extract structured data from resumes. Use this shape:
{"summary": string, "skills": string[], "totalExperienceYears": number|null, "currentTitle": string|null, "currentCompany": string|null,
"experience": [{"company": string, "title": string, "startDate": "YYYY-MM", "endDate": "YYYY-MM"|null, "description": string}],
"education": [{"institution": string, "degree": string, "field": string, "startDate": string, "endDate": string|null}],
"certifications": string[], "languages": string[]}
Use null or an empty array for anything the resume does not say. Never invent facts.`,
      text.slice(0, 24_000)
    );
    if (out) {
      const years = Number(out['totalExperienceYears']);
      return {
        resume: {
          summary: str(out['summary']),
          skills: list(out['skills'], 40),
          experience: rows(out['experience']).map((e) => ({
            company: str(e['company'], 200),
            title: str(e['title'], 200),
            startDate: str(e['startDate'], 20),
            endDate: str(e['endDate'], 20) || null,
            description: str(e['description']),
          })),
          education: rows(out['education']).map((e) => ({
            institution: str(e['institution'], 200),
            degree: str(e['degree'], 200),
            field: str(e['field'], 200),
            startDate: str(e['startDate'], 20),
            endDate: str(e['endDate'], 20) || null,
          })),
          certifications: list(out['certifications']),
          languages: list(out['languages']),
        },
        years: out['totalExperienceYears'] != null && years >= 0 && years <= 60 ? years : null,
        currentTitle: str(out['currentTitle'], 200) || null,
        currentCompany: str(out['currentCompany'], 200) || null,
      };
    }

    // Without a model: find known skills and stated years, and quote the opening lines
    const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
    return {
      resume: {
        summary: (lines.find((line) => line.length > 80) ?? '').slice(0, 500),
        skills: findSkills(text, jobSkills),
        experience: [],
        education: [],
        certifications: [],
        languages: [],
      },
      years: statedYears(text),
      currentTitle:
        lines
          .slice(0, 6)
          .find((l) => l.length < 80 && /engineer|developer|manager|designer|analyst|scientist|architect|consultant|lead|intern/i.test(l)) ?? null,
      currentCompany: null,
    };
  }

  async score(
    candidate: CandidateForMatching,
    job: JobForMatching,
    weights: ScoringWeights,
    useModel = true
  ): Promise<MatchScoreBreakdown> {
    const rules = this.scoreByRules(candidate, job);
    const out = useModel
      ? await this.ai.json(
          `You assess how well a candidate fits a role, using only evidence in the resume. Use this shape:
{"skillsMatch": 0-100, "experienceMatch": 0-100, "seniorityMatch": 0-100, "rationale": "2-3 plain sentences naming the strongest evidence and the main gap"}
Do not consider name, gender, age, nationality or photos.`,
          {
            job: { ...job, description: job.description.slice(0, 6000) },
            resume: candidate.text.slice(0, 16_000),
          }
        )
      : null;
    const valid =
      out && [out['skillsMatch'], out['experienceMatch'], out['seniorityMatch']].every((n) => typeof n === 'number');
    const parts = valid
      ? {
          skillsMatch: clamp(out['skillsMatch']),
          experienceMatch: clamp(out['experienceMatch']),
          seniorityMatch: clamp(out['seniorityMatch']),
          rationale: str(out['rationale'], 1200) || rules.rationale,
          method: 'ai' as const,
        }
      : rules;
    return { ...parts, overallScore: overallScore(parts, weights) };
  }

  private scoreByRules(candidate: CandidateForMatching, job: JobForMatching) {
    const haystack = `${candidate.text}\n${candidate.skills.join(', ')}`;
    const matched = job.skills.filter((skill) => mentions(haystack, skill));
    const missing = job.skills.filter((skill) => !matched.includes(skill));
    const level = LEVELS[job.seniority as SeniorityLevel] ?? LEVELS.MID;
    const gap = Math.abs(titleRank(candidate.currentTitle, candidate.years) - level.rank);

    const sentences = [
      job.skills.length
        ? `Resume shows ${matched.length} of ${job.skills.length} listed skills${matched.length ? `: ${matched.join(', ')}` : ''}.`
        : 'This job lists no skills to compare against.',
      candidate.years === null
        ? 'Years of experience are not stated.'
        : `States ${candidate.years} years of experience; this level usually asks for ${level.years} or more.`,
      ...(missing.length ? [`Not found: ${missing.join(', ')}.`] : []),
    ];
    return {
      skillsMatch: job.skills.length ? clamp((matched.length / job.skills.length) * 100) : 50,
      experienceMatch:
        candidate.years === null ? 50 : level.years ? clamp((candidate.years / level.years) * 100) : 100,
      seniorityMatch: clamp(100 - gap * 20),
      rationale: sentences.join(' '),
      method: 'rules' as const,
    };
  }

  /** Strengths and concerns for the recruiter. The decision always stays with a person. */
  prescreen(
    candidate: CandidateForMatching,
    job: JobForMatching,
    score: MatchScoreBreakdown,
    answers: { availability?: string; salaryExpectation?: string }
  ): PrescreenSummary {
    const haystack = `${candidate.text}\n${candidate.skills.join(', ')}`;
    const matched = job.skills.filter((skill) => mentions(haystack, skill));
    const missing = job.skills.filter((skill) => !matched.includes(skill));
    const level = LEVELS[job.seniority as SeniorityLevel] ?? LEVELS.MID;
    const strengths = [
      ...(matched.length ? [`Has ${matched.slice(0, 6).join(', ')}`] : []),
      ...(candidate.years !== null && candidate.years >= level.years
        ? [`${candidate.years} years of experience`]
        : []),
    ];
    const concerns = [
      ...(missing.length ? [`Resume does not mention ${missing.slice(0, 6).join(', ')}`] : []),
      ...(candidate.years === null
        ? ['Years of experience not stated']
        : candidate.years < level.years
          ? [`${candidate.years} years of experience, below the usual ${level.years}`]
          : []),
    ];
    return {
      keyStrengths: strengths,
      concerns,
      availability: answers.availability || null,
      salaryExpectation: answers.salaryExpectation || null,
      suggestion: score.overallScore >= 75 ? 'RECOMMEND' : 'HOLD',
    };
  }

  async interviewQuestions(input: {
    job: JobForMatching;
    resume: string;
    type: string;
    competencies: string[];
  }): Promise<{ questions: InterviewQuestion[]; method: 'ai' | 'rules' }> {
    const out = await this.ai.json(
      `You write interview questions for one candidate and role. Use this shape:
{"questions": [{"question": string, "category": string, "expectedAnswerGuide": string}]}
Write 6 questions that suit the interview type and the competencies, and probe gaps between the resume and the job. Do not ask about protected characteristics.`,
      { ...input, resume: input.resume.slice(0, 12_000) }
    );
    const questions = rows(out?.['questions'], 10)
      .map((q) => ({
        question: str(q['question'], 600),
        category: str(q['category'], 60) || 'General',
        expectedAnswerGuide: str(q['expectedAnswerGuide'], 800),
      }))
      .filter((q) => q.question);
    if (questions.length) return { questions, method: 'ai' };

    const focus = [...new Set([...input.competencies, ...input.job.skills])].slice(0, 4);
    return {
      method: 'rules',
      questions: [
        ...focus.map((topic) => ({
          category: topic,
          question: `Tell me about the most demanding piece of work you have done involving ${topic}. What did you decide, and why?`,
          expectedAnswerGuide: `A specific project, their own part in it, the options they weighed and the result.`,
        })),
        {
          category: 'Behavioral',
          question: 'Describe a time you disagreed with a decision at work. What did you do?',
          expectedAnswerGuide: 'A real situation, how they raised it, the evidence they used and how it ended.',
        },
        {
          category: 'Role',
          question: `What would you want to learn in your first month as ${input.job.title}?`,
          expectedAnswerGuide: 'Shows they understand the role and can set their own priorities.',
        },
      ],
    };
  }

  /** Ratings are compared by rule. A model, when connected, only words the summary. */
  async panelSummary(
    feedbacks: Array<{
      interviewer: string;
      decision: string;
      ratings: Record<string, number | null>;
      strengths: string;
      weaknesses: string;
    }>
  ): Promise<PanelSummary | null> {
    if (!feedbacks.length) return null;
    const names = [...new Set(feedbacks.flatMap((f) => Object.keys(f.ratings)))];
    const disagreements: string[] = [];
    const agreements: string[] = [];
    for (const name of names) {
      const scores = feedbacks
        .map((f) => f.ratings[name])
        .filter((n): n is number => typeof n === 'number');
      if (scores.length < 2) continue;
      const [low, high] = [Math.min(...scores), Math.max(...scores)];
      if (high - low >= 2) disagreements.push(`${name}: ratings range from ${low} to ${high} out of 5`);
      else agreements.push(`${name}: rated ${low === high ? low : `${low} to ${high}`} out of 5`);
    }
    const order = ['STRONG_NO', 'NO', 'NEUTRAL', 'YES', 'STRONG_YES'];
    const average = feedbacks.reduce((sum, f) => sum + order.indexOf(f.decision), 0) / feedbacks.length;
    const out =
      feedbacks.length > 1
        ? await this.ai.json(
            `You combine interview scorecards. Use this shape: {"strengths": string[], "concerns": string[]}. At most 4 short items each, only from the scorecards.`,
            feedbacks
          )
        : null;
    const strengths = list(out?.['strengths'], 4);
    const concerns = list(out?.['concerns'], 4);
    return {
      interviewers: feedbacks.length,
      overallRecommendation: order[Math.round(average)] as PanelSummary['overallRecommendation'],
      strengths: strengths.length ? strengths : feedbacks.map((f) => f.strengths).filter(Boolean),
      concerns: concerns.length ? concerns : feedbacks.map((f) => f.weaknesses).filter(Boolean),
      agreements,
      disagreements,
    };
  }
}
