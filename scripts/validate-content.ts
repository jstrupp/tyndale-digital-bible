/**
 * Validates every translation and plan file in the repo.
 *
 *   npm run validate:content
 *
 * 1. JSON Schema validation (packages/{bible-data,plans}/schemas).
 * 2. Rules a schema cannot express: file name equals id, ids are unique,
 *    book codes and chapter numbers exist, verses are ordered and unique,
 *    plan days are numbered 1..n, and no source points at YouVersion.
 *
 * Exits with code 1 when any error is found.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import { BOOKS, getBookInfo, type TranslationFile } from '../packages/bible-data/src/index';
import { checkPlanConsistency, type Plan } from '../packages/plans/src/index';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TRANSLATIONS_DIR = join(root, 'packages/bible-data/translations');
const PLANS_DIR = join(root, 'packages/plans/plans');

/** Hosts whose content must never be imported (see docs/LICENSING.md). */
const BLOCKED_SOURCES = /youversion|bible\.com|lifechurch|life\.church/i;

const errors: string[] = [];
const warnings: string[] = [];

const ajv = new Ajv2020({ allErrors: true, strict: true });
// ajv-formats ships CJS; handle both default-export shapes.
const addFormats = (addFormatsModule as unknown as { default?: typeof addFormatsModule }).default ?? addFormatsModule;
addFormats(ajv);

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f));
}

const validateTranslation = ajv.compile<TranslationFile>(
  readJson(join(root, 'packages/bible-data/schemas/translation.schema.json')) as object,
);
const validatePlan = ajv.compile<Plan>(
  readJson(join(root, 'packages/plans/schemas/plan.schema.json')) as object,
);

function rel(path: string): string {
  return relative(root, path);
}

function checkBlockedSource(file: string, field: string, value: string | undefined): void {
  if (value && BLOCKED_SOURCES.test(value)) {
    errors.push(`${file}: ${field} points at a blocked source (${value}). YouVersion content is not accepted.`);
  }
}

// ---------- translations ----------
const translationIds = new Set<string>();
const translationFiles = jsonFiles(TRANSLATIONS_DIR);
const availableChapters = new Set<string>();

for (const path of translationFiles) {
  const file = rel(path);
  let data: unknown;
  try {
    data = readJson(path);
  } catch (e) {
    errors.push(`${file}: invalid JSON (${(e as Error).message})`);
    continue;
  }
  if (!validateTranslation(data)) {
    for (const err of validateTranslation.errors ?? []) {
      errors.push(`${file}: ${err.instancePath || '/'} ${err.message}`);
    }
    continue;
  }
  const t = data.translation;
  if (basename(path, '.json') !== t.id) {
    errors.push(`${file}: file name must equal translation.id ("${t.id}.json")`);
  }
  if (translationIds.has(t.id)) errors.push(`${file}: duplicate translation id "${t.id}"`);
  translationIds.add(t.id);
  checkBlockedSource(file, 'license_url', t.license_url);
  checkBlockedSource(file, 'source_url', t.source_url);
  checkBlockedSource(file, 'attribution', t.attribution);
  if (t.sample && !/sample/i.test(t.name)) {
    errors.push(`${file}: sample translations must say "sample" in their name`);
  }

  const seenBooks = new Set<string>();
  for (const book of data.books) {
    const info = getBookInfo(book.id);
    if (!info) {
      errors.push(`${file}: unknown USFM book code "${book.id}"`);
      continue;
    }
    if (seenBooks.has(book.id)) errors.push(`${file}: book ${book.id} appears more than once`);
    seenBooks.add(book.id);
    const seenChapters = new Set<number>();
    for (const ch of book.chapters) {
      const where = `${file}: ${book.id} ${ch.chapter}`;
      if (ch.chapter > info.chapters) {
        errors.push(`${where}: ${info.name} has only ${info.chapters} chapters`);
      }
      if (seenChapters.has(ch.chapter)) errors.push(`${where}: duplicate chapter`);
      seenChapters.add(ch.chapter);
      availableChapters.add(`${book.id}.${ch.chapter}`);
      let last = 0;
      for (const v of ch.verses) {
        if (v.verse <= last) errors.push(`${where}:${v.verse}: verses must be unique and ascending`);
        last = v.verse;
        if (v.text !== v.text.trim()) warnings.push(`${where}:${v.verse}: text has leading/trailing whitespace`);
      }
    }
  }
}

// ---------- plans ----------
const knownBooks = new Set(BOOKS.map((b) => b.id));
const planIds = new Set<string>();
const planFiles = jsonFiles(PLANS_DIR);

for (const path of planFiles) {
  const file = rel(path);
  let data: unknown;
  try {
    data = readJson(path);
  } catch (e) {
    errors.push(`${file}: invalid JSON (${(e as Error).message})`);
    continue;
  }
  if (!validatePlan(data)) {
    for (const err of validatePlan.errors ?? []) {
      errors.push(`${file}: ${err.instancePath || '/'} ${err.message}`);
    }
    continue;
  }
  if (basename(path, '.json') !== data.id) {
    errors.push(`${file}: file name must equal plan id ("${data.id}.json")`);
  }
  if (planIds.has(data.id)) errors.push(`${file}: duplicate plan id "${data.id}"`);
  planIds.add(data.id);
  checkBlockedSource(file, 'license_url', data.license_url);
  for (const p of checkPlanConsistency(data, knownBooks)) errors.push(`${file}: ${p}`);
  for (const d of data.days) {
    for (const r of d.readings) {
      const info = getBookInfo(r.book);
      if (info && r.chapter > info.chapters) {
        errors.push(`${file}: day ${d.day}: ${info.name} has only ${info.chapters} chapters`);
      } else if (info && !availableChapters.has(`${r.book}.${r.chapter}`)) {
        warnings.push(`${file}: day ${d.day}: ${r.book} ${r.chapter} is not in any bundled translation yet`);
      }
    }
  }
}

// ---------- report ----------
for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`\nContent validation failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(
  `Content validation passed: ${translationFiles.length} translation file(s), ${planFiles.length} plan file(s), ${warnings.length} warning(s).`,
);
