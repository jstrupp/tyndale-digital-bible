import { describe, expect, it } from 'vitest';
import web from '../translations/web-sample.json';
import kjv from '../translations/kjv-sample.json';
import {
  BOOKS,
  adjacentChapters,
  formatReference,
  getBookInfo,
  getChapter,
  listChapters,
  normalizeText,
  searchVerses,
  type TranslationFile,
} from './index';

const WEB = web as TranslationFile;
const KJV = kjv as TranslationFile;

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

describe('sample translations', () => {
  it('are clearly marked as samples', () => {
    for (const t of [WEB, KJV]) {
      expect(t.translation.sample).toBe(true);
      expect(t.translation.name).toMatch(/sample/i);
      expect(t.translation.license).toBe('Public Domain');
    }
  });

  it('contains John 1 with 51 verses and Psalm 23 with 6 verses', () => {
    expect(getChapter(WEB, 'JHN', 1)?.verses).toHaveLength(51);
    expect(getChapter(KJV, 'PSA', 23)?.verses).toHaveLength(6);
    expect(getChapter(KJV, 'JHN', 1)?.verses[0].text).toBe(
      'In the beginning was the Word, and the Word was with God, and the Word was God.',
    );
    expect(getChapter(WEB, 'JHN', 2)).toBeUndefined();
  });
});

describe('navigation', () => {
  it('lists chapters in canonical order', () => {
    expect(listChapters(WEB)).toEqual([
      { bookId: 'GEN', chapter: 1 },
      { bookId: 'PSA', chapter: 23 },
      { bookId: 'JHN', chapter: 1 },
    ]);
  });

  it('finds previous and next chapters', () => {
    expect(adjacentChapters(WEB, 'PSA', 23)).toEqual({
      prev: { bookId: 'GEN', chapter: 1 },
      next: { bookId: 'JHN', chapter: 1 },
    });
    expect(adjacentChapters(WEB, 'GEN', 1).prev).toBeUndefined();
    expect(adjacentChapters(WEB, 'REV', 1)).toEqual({});
  });

  it('formats references', () => {
    expect(formatReference('John', 1)).toBe('John 1');
    expect(formatReference('John', 1, 14)).toBe('John 1:14');
  });
});

describe('search', () => {
  it('ignores case and punctuation and requires every word', () => {
    expect(normalizeText('  The LORD, is my  shepherd! ')).toBe('the lord is my shepherd');
    const results = searchVerses(KJV, 'lord SHEPHERD');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ bookId: 'PSA', chapter: 23, verse: 1 });
  });

  it('returns results in canonical order and respects the limit', () => {
    const results = searchVerses(WEB, 'god');
    expect(results.length).toBeGreaterThan(5);
    expect(results[0].bookId).toBe('GEN');
    expect(searchVerses(WEB, 'god', 3)).toHaveLength(3);
  });

  it('returns nothing for an empty query', () => {
    expect(searchVerses(WEB, '   ')).toEqual([]);
    expect(searchVerses(WEB, 'zzzz-not-a-word')).toEqual([]);
  });
});
