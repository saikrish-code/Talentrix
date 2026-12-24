import { findSkills, keywordVector, mentions, statedYears } from './text';

describe('mentions', () => {
  it('finds names with symbols', () => {
    expect(mentions('Built with C++ and Node.js.', 'C++')).toBe(true);
    expect(mentions('Built with C++ and Node.js.', 'node.js')).toBe(true);
  });

  it('does not find a skill inside another word', () => {
    expect(mentions('JavaScript only', 'Java')).toBe(false);
    expect(mentions('Ready to go anywhere', 'Go')).toBe(false);
  });
});

describe('findSkills', () => {
  it('lists each skill once, also when the job names it', () => {
    expect(findSkills('React and TypeScript', ['react'])).toEqual(['react', 'TypeScript']);
  });
});

describe('statedYears', () => {
  it('takes the largest number and ignores impossible ones', () => {
    expect(statedYears('3 years at A, 6.5+ yrs in total')).toBe(6.5);
    expect(statedYears('a company with 90 years of history')).toBeNull();
    expect(statedYears('no numbers here')).toBeNull();
  });
});

describe('keywordVector', () => {
  const similarity = (a: string, b: string) => {
    const [x, y] = [keywordVector(a), keywordVector(b)];
    return x.reduce((sum, value, i) => sum + value * y[i]!, 0);
  };

  it('puts related texts closer together', () => {
    const job = 'React developer who knows TypeScript';
    expect(similarity(job, 'TypeScript and React engineer')).toBeGreaterThan(similarity(job, 'Payroll accountant'));
  });

  it('never returns an all-zero vector', () => {
    expect(keywordVector('').some((value) => value !== 0)).toBe(true);
  });
});
