import { describe, expect, it } from 'vitest';
import samplePlan from '../plans/sample-light-and-shepherd.json';
import { checkPlanConsistency, formatReading, type Plan } from './index';

const books = new Set(['GEN', 'PSA', 'JHN']);

describe('checkPlanConsistency', () => {
  it('accepts the sample plan', () => {
    expect(checkPlanConsistency(samplePlan as Plan, books)).toEqual([]);
  });

  it('reports misnumbered days, unknown books and bad verse ranges', () => {
    const plan: Plan = {
      id: 'broken',
      title: 'Broken',
      language: 'en',
      author: 'Test',
      license: 'CC0-1.0',
      days: [
        { day: 2, readings: [{ book: 'XXX', chapter: 1 }] },
        { day: 3, readings: [{ book: 'JHN', chapter: 1, verse_start: 10, verse_end: 2 }] },
        { day: 3, readings: [{ book: 'JHN', chapter: 1, verse_end: 2 }] },
      ],
    };
    const problems = checkPlanConsistency(plan, books);
    expect(problems).toHaveLength(5); // 2 misnumbered days + 3 reading problems
    expect(problems.join('\n')).toMatch(/unknown book code "XXX"/);
    expect(problems.join('\n')).toMatch(/verse_end \(2\) is before verse_start \(10\)/);
    expect(problems.join('\n')).toMatch(/verse_end requires verse_start/);
  });
});

describe('formatReading', () => {
  it('formats chapters, single verses and ranges', () => {
    expect(formatReading({ book: 'JHN', chapter: 1 }, 'John')).toBe('John 1');
    expect(formatReading({ book: 'JHN', chapter: 1, verse_start: 14 }, 'John')).toBe('John 1:14');
    expect(formatReading({ book: 'JHN', chapter: 1, verse_start: 1, verse_end: 18 })).toBe('JHN 1:1-18');
  });
});
