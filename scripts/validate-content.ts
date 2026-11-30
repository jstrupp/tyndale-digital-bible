/**
 * Validates every ingestion source, translation and plan in the repo.
 *
 *   npm run validate:content
 *
 * 1. JSON Schema validation (packages/{bible-data,plans}/schemas).
 * 2. Rules a schema cannot express:
 *    - file/folder names equal ids, ids are unique, sources are not blocked
 *    - every translation folder has a manifest; manifest and book files agree
 *    - complete translations contain all 66 books with canonical chapter counts
 *    - chapters are numbered 1..n, verses ascend (bridges included), no empty
 *      verses, and no leftover USFM markup (backslash codes, |strong= attributes)
 *    - plan days are numbered 1..n and reference real books and chapters
 *
 * Exits with code 1 when any error is found.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import { BOOKS, getBookInfo, type BookFile, type TranslationManifest } from '../packages/bible-data/src/index';
import { checkPlanConsistency, type Plan } from '../packages/plans/src/index';
import type { SourceEntry } from './ingest/build';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = join(root, 'packages/bible-data');
const SOURCES_DIR = join(DATA_DIR, 'sources');
const TRANSLATIONS_DIR = join(DATA_DIR, 'translations');
const PLANS_DIR = join(root, 'packages/plans/plans');

/** Hosts whose content must never be imported (see docs/LICENSING.md). */
const BLOCKED_SOURCES = /youversion|bible\.com|lifechurch|life\.church/i;
/** USFM residue that must never reach verse text. */
const USFM_RESIDUE = /\\|\|\s*(strong|lemma|x-)\s*=/;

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
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f));
}

function compile<T>(schemaPath: string) {
  return ajv.compile<T>(readJson(join(root, schemaPath)) as object);
}

const validateSource = compile<SourceEntry>('packages/bible-data/schemas/source.schema.json');
const validateManifest = compile<TranslationManifest>('packages/bible-data/schemas/translation-manifest.schema.json');
const validateBook = compile<BookFile>('packages/bible-data/schemas/book.schema.json');
const validatePlan = compile<Plan>('packages/plans/schemas/plan.schema.json');

function rel(path: string): string {
  return relative(root, path);
}

function checkBlockedSource(file: string, field: string, value: string | undefined): void {
  if (value && BLOCKED_SOURCES.test(value)) {
    errors.push(`${file}: ${field} points at a blocked source (${value}). YouVersion content is not accepted.`);
  }
}

/** Parses and schema-validates a JSON file; records errors and returns undefined on failure. */
function load<T>(path: string, validate: ReturnType<typeof compile<T>>): T | undefined {
  const file = rel(path);
  let data: unknown;
  try {
    data = readJson(path);
  } catch (e) {
    errors.push(`${file}: invalid JSON (${(e as Error).message})`);
    return undefined;
  }
  if (!validate(data)) {
    for (const err of (validate.errors ?? []).slice(0, 10)) {
      errors.push(`${file}: ${err.instancePath || '/'} ${err.message}`);
    }
    return undefined;
  }
  return data;
}

// ---------- ingestion sources ----------
const sources = new Map<string, SourceEntry>();
const sourceFiles = jsonFiles(SOURCES_DIR);
for (const path of sourceFiles) {
  const file = rel(path);
  const s = load(path, validateSource);
  if (!s) continue;
  if (basename(path, '.json') !== s.id) errors.push(`${file}: file name must equal id ("${s.id}.json")`);
  for (const f of ['source_url', 'download_url', 'license_url', 'attribution'] as const) checkBlockedSource(file, f, s[f]);
  sources.set(s.id, s);
}

// ---------- translations ----------
const availableChapters = new Set<string>();
let translationCount = 0;
let verseCount = 0;

for (const entry of readdirSync(TRANSLATIONS_DIR).sort()) {
  const dir = join(TRANSLATIONS_DIR, entry);
  if (!statSync(dir).isDirectory()) {
    if (entry.endsWith('.json')) {
      errors.push(`${rel(dir)}: single-file translations are no longer supported; use translations/<id>/manifest.json plus one file per book`);
    }
    continue;
  }
  translationCount++;
  const manifestPath = join(dir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    errors.push(`${rel(dir)}: missing manifest.json`);
    continue;
  }
  const manifest = load(manifestPath, validateManifest);
  if (!manifest) continue;
  const mfile = rel(manifestPath);
  const t = manifest.translation;
  if (t.id !== entry) errors.push(`${mfile}: translation.id "${t.id}" must equal the folder name "${entry}"`);
  for (const f of ['license_url', 'source_url', 'attribution'] as const) checkBlockedSource(mfile, f, t[f]);
  if (t.sample && !/sample/i.test(t.name)) errors.push(`${mfile}: sample translations must say "sample" in their name`);
  if (t.sample && t.complete) errors.push(`${mfile}: a translation cannot be both sample and complete`);
  if (t.source_id) {
    const src = sources.get(t.source_id);
    if (!src) errors.push(`${mfile}: source_id "${t.source_id}" has no entry in ${rel(SOURCES_DIR)}/`);
    else {
      if (t.source_sha256 && t.source_sha256 !== src.sha256) {
        errors.push(`${mfile}: generated from archive ${t.source_sha256.slice(0, 12)}… but the registry pins ${src.sha256.slice(0, 12)}…; re-run npm run ingest -- ${src.id}`);
      }
      if (t.license !== src.license || t.license_url !== src.license_url || t.attribution !== src.attribution) {
        errors.push(`${mfile}: license/attribution differs from the registry entry; re-run npm run ingest -- ${src.id}`);
      }
    }
  } else if (!t.sample) {
    warnings.push(`${mfile}: no source_id; translations should be generated by the ingestion pipeline`);
  }

  // Manifest-level book checks.
  const listed = new Set<string>();
  for (const mb of manifest.books) {
    const info = getBookInfo(mb.id);
    if (!info) errors.push(`${mfile}: unknown USFM book code "${mb.id}"`);
    if (listed.has(mb.id)) errors.push(`${mfile}: book ${mb.id} listed twice`);
    listed.add(mb.id);
    if (mb.file !== `${mb.id}.json`) errors.push(`${mfile}: ${mb.id} file must be "${mb.id}.json"`);
    if (mb.verses.length !== mb.chapters) errors.push(`${mfile}: ${mb.id} lists ${mb.chapters} chapters but ${mb.verses.length} verse counts`);
    if (info && t.complete && mb.chapters !== info.chapters) {
      errors.push(`${mfile}: ${mb.id} has ${mb.chapters} chapters; the canon has ${info.chapters}`);
    }
    if (info && mb.chapters > info.chapters) errors.push(`${mfile}: ${mb.id} has more chapters (${mb.chapters}) than the canon (${info.chapters})`);
  }
  if (t.complete) {
    const missing = BOOKS.filter((b) => !listed.has(b.id)).map((b) => b.id);
    if (missing.length) errors.push(`${mfile}: claims complete coverage but is missing ${missing.join(', ')}`);
  }
  const extraFiles = jsonFiles(dir)
    .map((p) => basename(p))
    .filter((f) => f !== 'manifest.json' && !listed.has(basename(f, '.json')));
  for (const f of extraFiles) errors.push(`${rel(join(dir, f))}: not listed in manifest.json`);

  // Book files.
  for (const mb of manifest.books) {
    const path = join(dir, mb.file);
    const where = rel(path);
    if (!existsSync(path)) {
      errors.push(`${where}: listed in manifest.json but missing`);
      continue;
    }
    const book = load(path, validateBook);
    if (!book) continue;
    if (book.id !== mb.id) errors.push(`${where}: id "${book.id}" does not match file name`);
    if (book.translation_id !== t.id) errors.push(`${where}: translation_id "${book.translation_id}" should be "${t.id}"`);
    if (book.name !== mb.name) errors.push(`${where}: name "${book.name}" differs from manifest ("${mb.name}")`);
    if (book.chapters.length !== mb.chapters) {
      errors.push(`${where}: has ${book.chapters.length} chapters; manifest says ${mb.chapters}`);
    }
    book.chapters.forEach((ch, i) => {
      const at = `${where}: ${book.id} ${ch.chapter}`;
      if (ch.chapter !== i + 1) errors.push(`${at}: chapters must be numbered 1..n in order (expected ${i + 1})`);
      availableChapters.add(`${book.id}.${ch.chapter}`);
      let last = 0;
      for (const v of ch.verses) {
        verseCount++;
        if (v.verse <= last) errors.push(`${at}:${v.verse}: verse numbers must ascend (previous ended at ${last})`);
        if (v.verse_end !== undefined && v.verse_end <= v.verse) errors.push(`${at}:${v.verse}: verse_end must be greater than verse`);
        last = v.verse_end ?? v.verse;
        if (!v.text.trim()) errors.push(`${at}:${v.verse}: empty verse text`);
        else if (USFM_RESIDUE.test(v.text)) errors.push(`${at}:${v.verse}: leftover USFM markup in text: "${v.text.slice(0, 60)}"`);
        else if (v.text !== v.text.trim() || /\s{2,}/.test(v.text)) warnings.push(`${at}:${v.verse}: untidy whitespace`);
      }
      const expected = mb.verses[i];
      if (expected !== undefined && last !== expected) {
        errors.push(`${at}: last verse is ${last}; manifest says ${expected}`);
      }
    });
  }
}

for (const id of sources.keys()) {
  if (!existsSync(join(TRANSLATIONS_DIR, id, 'manifest.json'))) {
    warnings.push(`${rel(join(SOURCES_DIR, `${id}.json`))}: not ingested yet (run npm run ingest -- ${id})`);
  }
}

// ---------- plans ----------
const knownBooks = new Set(BOOKS.map((b) => b.id));
const planIds = new Set<string>();
const planFiles = jsonFiles(PLANS_DIR);

for (const path of planFiles) {
  const file = rel(path);
  const data = load(path, validatePlan);
  if (!data) continue;
  if (basename(path, '.json') !== data.id) errors.push(`${file}: file name must equal plan id ("${data.id}.json")`);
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
for (const w of warnings.slice(0, 50)) console.warn(`warning: ${w}`);
if (warnings.length > 50) console.warn(`warning: ... ${warnings.length - 50} more`);
if (errors.length > 0) {
  for (const e of errors.slice(0, 200)) console.error(`error: ${e}`);
  if (errors.length > 200) console.error(`error: ... ${errors.length - 200} more`);
  console.error(`\nContent validation failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(
  `Content validation passed: ${sourceFiles.length} source(s), ${translationCount} translation(s) (${verseCount} verses), ` +
    `${planFiles.length} plan file(s), ${warnings.length} warning(s).`,
);
