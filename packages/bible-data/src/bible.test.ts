import { describe, expect, it } from 'vitest';
import webManifest from '../translations/web/manifest.json';
import kjvManifest from '../translations/kjv/manifest.json';
import webPsalms from '../translations/web/PSA.json';
import kjvPsalms from '../translations/kjv/PSA.json';
import kjvJohn from '../translations/kjv/JHN.json';
import {
  BOOKS,
  adjacentChapters,
  formatReference,
  getBookInfo,
  getChapter,
  listChapters,
  normalizeText,
  searchVerses,
  type BookFile,
  type TranslationFile,
  type TranslationManifest,
} from './index';

const WEB_MANIFEST = webManifest as TranslationManifest;
const KJV_MANIFEST = kjvManifest as TranslationManifest;
const KJV: TranslationFile = {
  translation: KJV_MANIFEST.translation,
  books: [kjvPsalms as BookFile, kjvJohn as BookFile],
};
const WEB: TranslationFile = { translation: WEB_MANIFEST.translation, books: [webPsalms as BookFile] };

/** A tiny inline translation for edge cases. */
const TINY: TranslationManifest = {
  translation: { id: 'tiny', language: 'en', name: 'Tiny', license: 'CC0-1.0', license_url: 'x', attribution: 'x', audio_available: false },
  books: [
    { id: 'JHN', name: 'John', file: 'JHN.json', chapters: 2, verses: [51, 25] },
    { id: 'GEN', name: 'Genesis', file: 'GEN.json', chapters: 1, verses: [31] },
  ],
};

describe('book catalog', () => {
  it('has 66 books with unique USFM codes', () => {
    expect(BOOKS).toHaveLength(66);
    expect(new Set(BOOKS.map((b) => b.id)).size).toBe(66);
    expect(BOOKS.filter((b) => b.testament === 'NT')).toHaveLength(27);
  });

  it('looks up books by code', () => {
    expect(getBookInfo('JHN')).toMatchObject({ name: 'John', chapters: 21 });
    expect(getBookInfo('XYZ')).toBeUndefined();
  });
});

describe('full translations', () => {
  it('are complete public-domain texts, not samples', () => {
    for (const m of [WEB_MANIFEST, KJV_MANIFEST]) {
      expect(m.translation.complete).toBe(true);
      expect(m.translation.sample).toBeFalsy();
      expect(m.translation.license).toMatch(/^Public Domain/);
      expect(m.translation.source_sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(m.books).toHaveLength(66);
      expect(m.books.reduce((n, b) => n + b.chapters, 0)).toBe(1189);
    }
    expect(KJV_MANIFEST.translation.attribution).toMatch(/United Kingdom/);
  });

  it('contains known verses', () => {
    expect(getChapter(KJV, 'PSA', 23)?.verses).toHaveLength(6);
    expect(getChapter(KJV, 'PSA', 119)?.verses).toHaveLength(176);
    expect(getChapter(KJV, 'JHN', 1)?.verses[0].text).toBe(
      'In the beginning was the Word, and the Word was with God, and the Word was God.',
    );
    expect(getChapter(WEB, 'PSA', 23)?.verses[0].text).toBe('Yahweh is my shepherd; I shall lack nothing.');
    expect(getChapter(WEB, 'JHN', 1)).toBeUndefined();
  });
});

describe('navigation', () => {
  it('lists chapters in canonical order', () => {
    expect(listChapters(TINY)).toEqual([
      { bookId: 'GEN', chapter: 1 },
      { bookId: 'JHN', chapter: 1 },
      { bookId: 'JHN', chapter: 2 },
    ]);
    expect(listChapters(WEB_MANIFEST)).toHaveLength(1189);
  });

  it('finds previous and next chapters across books', () => {
    expect(adjacentChapters(TINY, 'JHN', 1)).toEqual({
      prev: { bookId: 'GEN', chapter: 1 },
      next: { bookId: 'JHN', chapter: 2 },
    });
    expect(adjacentChapters(WEB_MANIFEST, 'MAL', 4)).toEqual({
      prev: { bookId: 'MAL', chapter: 3 },
      next: { bookId: 'MAT', chapter: 1 },
    });
    expect(adjacentChapters(WEB_MANIFEST, 'GEN', 1).prev).toBeUndefined();
    expect(adjacentChapters(WEB_MANIFEST, 'REV', 22).next).toBeUndefined();
    expect(adjacentChapters(TINY, 'REV', 1)).toEqual({});
  });

  it('formats references', () => {
    expect(formatReference('John', 1)).toBe('John 1');
    expect(formatReference('John', 1, 14)).toBe('John 1:14');
    expect(formatReference('Acts', 19, 40, 41)).toBe('Acts 19:40-41');
  });
});

describe('search', () => {
  it('ignores case, apostrophes and punctuation and requires every word', () => {
    expect(normalizeText('  The LORD, is my  shepherd! ')).toBe('the lord is my shepherd');
    expect(normalizeText('God’s')).toBe('gods');
    const results = searchVerses(KJV, 'lord SHEPHERD want');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ bookId: 'PSA', chapter: 23, verse: 1 });
  });

  it('returns results in canonical order and respects the limit', () => {
    const results = searchVerses(KJV, 'word', 1000);
    expect(results.length).toBeGreaterThan(5);
    expect(results[0].bookId).toBe('PSA');
    expect(results.at(-1)?.bookId).toBe('JHN');
    expect(searchVerses(KJV, 'word', 3)).toHaveLength(3);
  });

  it('returns nothing for an empty query', () => {
    expect(searchVerses(WEB, '   ')).toEqual([]);
    expect(searchVerses(WEB, 'zzzz-not-a-word')).toEqual([]);
  });
});
