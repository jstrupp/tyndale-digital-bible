import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  buildSearchIndex,
  formatReference,
  searchIndex,
  type Book,
  type SearchResult,
  type TranslationMeta,
} from '@tyndale/bible-data';

export type SearchScope = 'book' | 'bible';

interface Props {
  translation: TranslationMeta;
  /** The book currently open (searched in "book" scope). */
  currentBook: Book | undefined;
  /** Loads every book of the translation for "bible" scope. */
  loadAll: (onProgress: (loaded: number, total: number) => void) => Promise<Book[]>;
  onSelect: (result: SearchResult) => void;
  onClose: () => void;
}

const LIMIT = 100;

export function SearchPanel({ translation, currentBook, loadAll, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('book');
  const [allBooks, setAllBooks] = useState<Book[]>();
  const [progress, setProgress] = useState<{ loaded: number; total: number }>();
  const [error, setError] = useState<string>();
  const deferredQuery = useDeferredValue(query);

  // Whole-Bible scope loads every book once (then served from memory / the service worker cache).
  useEffect(() => {
    if (scope !== 'bible' || allBooks) return;
    let cancelled = false;
    loadAll((loaded, total) => !cancelled && setProgress({ loaded, total }))
      .then((books) => !cancelled && setAllBooks(books))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [scope, allBooks, loadAll]);

  const index = useMemo(() => {
    const books = scope === 'bible' ? allBooks : currentBook ? [currentBook] : undefined;
    return books ? buildSearchIndex({ translation, books }) : [];
  }, [scope, allBooks, currentBook, translation]);
  const results = useMemo(() => searchIndex(index, deferredQuery, LIMIT), [index, deferredQuery]);
  const trimmed = deferredQuery.trim();
  const loadingAll = scope === 'bible' && !allBooks && !error;

  return (
    <section className="search-panel" aria-label="Search">
      <div className="search-row">
        <input
          type="search"
          autoFocus
          placeholder={`Search ${translation.abbreviation ?? translation.name}`}
          aria-label="Search text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
        />
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="search-scope" role="radiogroup" aria-label="Search scope">
        <label>
          <input type="radio" name="scope" checked={scope === 'book'} onChange={() => setScope('book')} />
          {currentBook ? currentBook.name : 'This book'}
        </label>
        <label>
          <input type="radio" name="scope" checked={scope === 'bible'} onChange={() => setScope('bible')} />
          Whole Bible
        </label>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loadingAll && (
        <p className="search-count" role="status">
          Loading books for search{progress ? ` (${progress.loaded} of ${progress.total})` : ''}…
        </p>
      )}
      {trimmed && !loadingAll && (
        <p className="search-count" role="status">
          {results.length === 0
            ? 'No verses found.'
            : `${results.length}${results.length === LIMIT ? '+' : ''} verse${results.length === 1 ? '' : 's'} found`}
        </p>
      )}
      <ul className="search-results">
        {results.map((r) => (
          <li key={`${r.bookId}.${r.chapter}.${r.verse}`}>
            <button type="button" onClick={() => onSelect(r)}>
              <strong>{formatReference(r.bookName, r.chapter, r.verse)}</strong>
              <span>{r.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
