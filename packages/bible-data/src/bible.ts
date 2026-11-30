import { bookOrder } from './books';
import type { Book, Chapter, ChapterRef, SearchResult, TranslationFile } from './types';

export function sortBooks(books: Book[]): Book[] {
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

/** A flat, canonically ordered list of every chapter available in a translation file. */
export function listChapters(file: TranslationFile): ChapterRef[] {
  return sortBooks(file.books).flatMap((b) =>
    [...b.chapters]
      .sort((x, y) => x.chapter - y.chapter)
      .map((c) => ({ bookId: b.id, chapter: c.chapter })),
  );
}

/** Returns the previous and next available chapters around the given one. */
export function adjacentChapters(
  file: TranslationFile,
  bookId: string,
  chapter: number,
): { prev?: ChapterRef; next?: ChapterRef } {
  const all = listChapters(file);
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
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Simple case-, accent- and punctuation-insensitive search. Every word in the
 * query must appear in the verse (in any order). Results are in canonical order.
 */
export function searchVerses(file: TranslationFile, query: string, limit = 100): SearchResult[] {
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (terms.length === 0) return [];
  const results: SearchResult[] = [];
  for (const book of sortBooks(file.books)) {
    for (const ch of book.chapters) {
      for (const v of ch.verses) {
        const text = normalizeText(v.text);
        if (terms.every((t) => text.includes(t))) {
          results.push({
            translationId: file.translation.id,
            bookId: book.id,
            bookName: book.name,
            chapter: ch.chapter,
            verse: v.verse,
            text: v.text,
          });
          if (results.length >= limit) return results;
        }
      }
    }
  }
  return results;
}

export function formatReference(bookName: string, chapter: number, verse?: number): string {
  return verse === undefined ? `${bookName} ${chapter}` : `${bookName} ${chapter}:${verse}`;
}
