import { describe, expect, it } from 'vitest';
import { BOOKS } from '../../packages/bible-data/src/index';
import { buildTranslation, formatBookFile, formatManifest, type SourceEntry } from './build';

const SOURCE: SourceEntry = {
  id: 'test',
  name: 'Test Bible',
  abbreviation: 'TST',
  language: 'en',
  source_url: 'https://example.org/test',
  download_url: 'https://example.org/test.zip',
  format: 'usfm-zip',
  license: 'Public Domain',
  license_url: 'https://example.org/license',
  attribution: 'Test Bible, public domain.',
  sha256: 'a'.repeat(64),
};
const SHA = 'b'.repeat(64);

const book = (id: string, chapters = 1) =>
  `\\id ${id}\n\\toc2 ${id} name\n` +
  Array.from({ length: chapters }, (_, i) => `\\c ${i + 1}\n\\p\n\\v 1 First.\n\\v 2-3 Bridged.`).join('\n');

describe('buildTranslation', () => {
  it('skips books outside the 66-book canon and logs them', () => {
    const { manifest, books, log } = buildTranslation(
      SOURCE,
      {
        '02-GENtest.usfm': book('GEN', 2),
        '00-FRTtest.usfm': '\\id FRT\n\\mt Front matter',
        '47-TOBtest.usfm': book('TOB'),
        '70-MATtest.usfm': book('MAT'),
        'readme.txt': 'ignored',
      },
      SHA,
    );
    expect(books.map((b) => b.id)).toEqual(['GEN', 'MAT']);
    expect(log).toContain('skip FRT: not in the 66-book canon');
    expect(log).toContain('skip TOB: not in the 66-book canon');
    expect(log.some((l) => l.startsWith('partial translation: missing EXO'))).toBe(true);
    expect(manifest.translation).toMatchObject({
      id: 'test',
      source_id: 'test',
      source_sha256: SHA,
      complete: false,
      audio_available: false,
    });
    expect(manifest.books[0]).toEqual({ id: 'GEN', name: 'GEN name', file: 'GEN.json', chapters: 2, verses: [3, 3] });
    expect(books[0].chapters[0].verses[1]).toEqual({ verse: 2, verse_end: 3, text: 'Bridged.' });
  });

  it('marks a translation with all 66 books as complete', () => {
    const files = Object.fromEntries(BOOKS.map((b) => [`${b.id}.usfm`, book(b.id)]));
    const { manifest, log } = buildTranslation(SOURCE, files, SHA);
    expect(manifest.translation.complete).toBe(true);
    expect(manifest.books.map((b) => b.id)).toEqual(BOOKS.map((b) => b.id));
    expect(log).toEqual([]);
  });

  it('rejects archives with no canonical books or duplicate books', () => {
    expect(() => buildTranslation(SOURCE, { 'a.usfm': book('TOB') }, SHA)).toThrow(/no canonical USFM books/);
    expect(() => buildTranslation(SOURCE, { 'a.usfm': book('GEN'), 'b.usfm': book('GEN') }, SHA)).toThrow(/more than one file/);
  });

  it('serializes files as valid JSON', () => {
    const { manifest, books } = buildTranslation(SOURCE, { 'g.usfm': book('GEN') }, SHA);
    expect(JSON.parse(formatManifest(manifest))).toEqual(manifest);
    const parsed = JSON.parse(formatBookFile(books[0]));
    expect(parsed).toMatchObject({ translation_id: 'test', id: 'GEN', chapters: books[0].chapters });
  });
});
