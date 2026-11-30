import { BOOKS, getBookInfo, sortBooks, type BookFile, type TranslationManifest } from '../../packages/bible-data/src/index';
import { parseUsfm } from './usfm';

/** A registry entry from packages/bible-data/sources/<id>.json. */
export interface SourceEntry {
  $schema?: string;
  id: string;
  name: string;
  abbreviation?: string;
  language: string;
  language_name?: string;
  source_url: string;
  download_url: string;
  format: 'usfm-zip';
  license: string;
  license_url: string;
  attribution: string;
  sha256: string;
  retrieved?: string;
  notes?: string;
}

export interface BuildResult {
  manifest: TranslationManifest;
  books: BookFile[];
  /** Human-readable log lines (skipped books, parser warnings). */
  log: string[];
}

const USFM_FILE = /\.(usfm|sfm)$/i;

/**
 * Turns the USFM files of one archive into a manifest and per-book files.
 * Books outside the 66-book Protestant canon (front matter, glossary,
 * deuterocanon/apocrypha) are skipped and logged.
 */
export function buildTranslation(source: SourceEntry, files: Record<string, string>, sha256: string): BuildResult {
  const log: string[] = [];
  const byId = new Map<string, BookFile>();

  for (const name of Object.keys(files).filter((f) => USFM_FILE.test(f)).sort()) {
    const parsed = parseUsfm(files[name]);
    const info = getBookInfo(parsed.id);
    if (!info) {
      log.push(`skip ${parsed.id || name}: not in the 66-book canon`);
      continue;
    }
    if (byId.has(parsed.id)) throw new Error(`${name}: book ${parsed.id} appears in more than one file`);
    for (const w of parsed.warnings) log.push(`${parsed.id}: ${w}`);
    byId.set(parsed.id, {
      translation_id: source.id,
      id: parsed.id,
      name: parsed.name || info.name,
      chapters: parsed.chapters
        .filter((c) => c.verses.length > 0)
        .map((c) => ({
          chapter: c.chapter,
          verses: c.verses.map((v) => (v.verse_end ? { verse: v.verse, verse_end: v.verse_end, text: v.text } : { verse: v.verse, text: v.text })),
        })),
    });
  }

  const books = sortBooks([...byId.values()]);
  if (books.length === 0) throw new Error(`no canonical USFM books found for ${source.id}`);
  const complete = books.length === BOOKS.length;
  if (!complete) {
    const missing = BOOKS.filter((b) => !byId.has(b.id)).map((b) => b.id);
    log.push(`partial translation: missing ${missing.join(', ')}`);
  }

  const manifest: TranslationManifest = {
    $schema: '../../schemas/translation-manifest.schema.json',
    translation: {
      id: source.id,
      language: source.language,
      ...(source.language_name ? { language_name: source.language_name } : {}),
      name: source.name,
      ...(source.abbreviation ? { abbreviation: source.abbreviation } : {}),
      license: source.license,
      license_url: source.license_url,
      attribution: source.attribution,
      source_url: source.source_url,
      source_id: source.id,
      source_sha256: sha256,
      audio_available: false,
      complete,
    },
    books: books.map((b) => ({
      id: b.id,
      name: b.name,
      file: `${b.id}.json`,
      chapters: b.chapters.length,
      verses: b.chapters.map((c) => {
        const last = c.verses[c.verses.length - 1];
        return last.verse_end ?? last.verse;
      }),
    })),
  };
  return { manifest, books, log };
}

/**
 * Serializes a book file with one verse per line: compact, yet diffs stay
 * readable when a source is re-ingested.
 */
export function formatBookFile(book: BookFile): string {
  const chapters = book.chapters.map((c) => {
    const verses = c.verses.map((v) => `        ${JSON.stringify(v)}`).join(',\n');
    return `    {\n      "chapter": ${c.chapter},\n      "verses": [\n${verses}\n      ]\n    }`;
  });
  return (
    `{\n  "$schema": "../../schemas/book.schema.json",\n` +
    `  "translation_id": ${JSON.stringify(book.translation_id)},\n` +
    `  "id": ${JSON.stringify(book.id)},\n` +
    `  "name": ${JSON.stringify(book.name)},\n` +
    `  "chapters": [\n${chapters.join(',\n')}\n  ]\n}\n`
  );
}

export function formatManifest(manifest: TranslationManifest): string {
  const { books, ...rest } = manifest;
  const head = JSON.stringify(rest, null, 2).replace(/\n}$/, '');
  const lines = books.map((b) => `    ${JSON.stringify(b)}`).join(',\n');
  return `${head},\n  "books": [\n${lines}\n  ]\n}\n`;
}
