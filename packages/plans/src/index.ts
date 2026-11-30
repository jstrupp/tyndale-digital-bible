/** A Scripture reference inside a plan day. References only, never Bible text. */
export interface PlanReading {
  /** USFM book code, e.g. "JHN". */
  book: string;
  chapter: number;
  verse_start?: number;
  verse_end?: number;
}

export interface PlanDay {
  day: number;
  title?: string;
  readings: PlanReading[];
  devotional?: string;
}

/** A reading plan file. Mirrors schemas/plan.schema.json. */
export interface Plan {
  $schema?: string;
  id: string;
  title: string;
  description?: string;
  language: string;
  author: string;
  license: string;
  license_url?: string;
  sample?: boolean;
  days: PlanDay[];
}

/**
 * Checks rules that JSON Schema cannot express. Returns a list of problems
 * (empty when the plan is consistent).
 */
export function checkPlanConsistency(plan: Plan, knownBooks?: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  plan.days.forEach((d, i) => {
    if (d.day !== i + 1) {
      problems.push(`day at index ${i} is numbered ${d.day}; days must be numbered 1..n in order`);
    }
    d.readings.forEach((r, j) => {
      const where = `day ${d.day}, reading ${j + 1}`;
      if (knownBooks && !knownBooks.has(r.book)) {
        problems.push(`${where}: unknown book code "${r.book}"`);
      }
      if (r.verse_end !== undefined && r.verse_start === undefined) {
        problems.push(`${where}: verse_end requires verse_start`);
      }
      if (r.verse_start !== undefined && r.verse_end !== undefined && r.verse_end < r.verse_start) {
        problems.push(`${where}: verse_end (${r.verse_end}) is before verse_start (${r.verse_start})`);
      }
    });
  });
  return problems;
}

export function formatReading(r: PlanReading, bookName: string = r.book): string {
  if (r.verse_start === undefined) return `${bookName} ${r.chapter}`;
  if (r.verse_end === undefined || r.verse_end === r.verse_start) {
    return `${bookName} ${r.chapter}:${r.verse_start}`;
  }
  return `${bookName} ${r.chapter}:${r.verse_start}-${r.verse_end}`;
}
