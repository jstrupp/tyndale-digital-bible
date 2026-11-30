import { bookOrder } from './books';
import type { Book, Chapter, ChapterRef, SearchResult, TranslationFile, TranslationManifest } from './types';

export function sortBooks<T extends { id: string }>(books: readonly T[]): T[] {
  return [...books].sort((a, b) => bookOrder(a.id) - bookOrder(b.id));
}

export function findBook(file: TranslationFile, bookId: string): Book | undefined {
  return file.books.find((b) => b.id === bookId);
}

export function getChapter(
  file: TranslationFile,
  bookId: string,
  chapter: number,
): Chapter | undefined {
  return findBook(file, bookId)?.chapters.find((c) => c.chapter === chapter);
}

/** A flat, canonically ordered list of every chapter listed in a manifest. */
export function listChapters(manifest: TranslationManifest): ChapterRef[] {
  return sortBooks(manifest.books).flatMap((b) =>
    Array.from({ length: b.chapters }, (_, i) => ({ bookId: b.id, chapter: i + 1 })),
  );
}

/** Returns the previous and next chapters around the given one (crossing book boundaries). */
export function adjacentChapters(
  manifest: TranslationManifest,
  bookId: string,
  chapter: number,
): { prev?: ChapterRef; next?: ChapterRef } {
  const all = listChapters(manifest);
  const i = all.findIndex((c) => c.bookId === bookId && c.chapter === chapter);
  if (i === -1) return {};
  return { prev: all[i - 1], next: all[i + 1] };
}

/** Lowercases, strips accents and punctuation, and collapses whitespace. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2019]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchEntry extends SearchResult {
  normalized: string;
}

/** Precomputes normalized verse text so repeated searches stay fast on full translations. */
export function buildSearchIndex(file: TranslationFile): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const book of sortBooks(file.books)) {
    for (const ch of book.chapters) {
      for (const v of ch.verses) {
        entries.push({
          translationId: file.translation.id,
          bookId: book.id,
          bookName: book.name,
          chapter: ch.chapter,
          verse: v.verse,
          text: v.text,
          normalized: normalizeText(v.text),
        });
      }
    }
  }
  return entries;
}

/**
 * Case-, accent- and punctuation-insensitive search. Every word in the query
 * must appear in the verse (in any order). Results keep canonical order.
 */
export function searchIndex(index: readonly SearchEntry[], query: string, limit = 100): SearchResult[] {
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (terms.length === 0) return [];
  const results: SearchResult[] = [];
  for (const e of index) {
    if (terms.every((t) => e.normalized.includes(t))) {
      const { normalized: _normalized, ...result } = e;
      void _normalized;
      results.push(result);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function searchVerses(file: TranslationFile, query: string, limit = 100): SearchResult[] {
  return searchIndex(buildSearchIndex(file), query, limit);
}

export function formatReference(bookName: string, chapter: number, verse?: number, verseEnd?: number): string {
  if (verse === undefined) return `${bookName} ${chapter}`;
  return verseEnd ? `${bookName} ${chapter}:${verse}-${verseEnd}` : `${bookName} ${chapter}:${verse}`;
}
