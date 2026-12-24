import type { AiService } from './ai.service';
import { MatchingService, overallScore } from './matching.service';

const job = {
  title: 'Senior Engineer',
  description: '',
  skills: ['React', 'PostgreSQL'],
  requirements: [],
  seniority: 'SENIOR',
};
const candidate = { text: 'React for 6 years', skills: ['React'], years: 6, currentTitle: 'Senior Engineer' };
const weights = { skills: 40, experience: 35, seniority: 25 };
const answering = (answer: Record<string, unknown> | null) =>
  new MatchingService({ json: () => Promise.resolve(answer) } as unknown as AiService);

describe('overallScore', () => {
  it('uses the weights', () => {
    const parts = { skillsMatch: 100, experienceMatch: 0, seniorityMatch: 0 };
    expect(overallScore(parts, weights)).toBe(40);
    expect(overallScore(parts, { skills: 0, experience: 0, seniority: 0 })).toBe(0);
  });
});

describe('MatchingService.score', () => {
  it('scores by rules when no model answers', async () => {
    const result = await answering(null).score(candidate, job, weights);
    expect(result).toMatchObject({ method: 'rules', skillsMatch: 50, experienceMatch: 100, seniorityMatch: 100, overallScore: 80 });
    expect(result.rationale).toContain('Not found: PostgreSQL');
  });

  it('keeps model scores between 0 and 100', async () => {
    const result = await answering({ skillsMatch: 900, experienceMatch: -5, seniorityMatch: 50, rationale: 'ok' }).score(candidate, job, weights);
    expect(result).toMatchObject({ method: 'ai', skillsMatch: 100, experienceMatch: 0, seniorityMatch: 50 });
  });

  it('falls back to rules when the model leaves a score out', async () => {
    const result = await answering({ skillsMatch: 90 }).score(candidate, job, weights);
    expect(result.method).toBe('rules');
  });
});
