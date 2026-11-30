import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  adjacentChapters,
  findBook,
  getBookInfo,
  listChapters,
  sortBooks,
  type SearchResult,
  type TranslationFile,
} from '@tyndale/bible-data';
import { loadTranslation, loadTranslationIndex, type TranslationIndexEntry } from './content';
import { formatHash, parseHash, type ReaderRoute } from './route';
import { ChapterView } from './components/ChapterView';
import { SearchPanel } from './components/SearchPanel';
import { VersionSelect } from './components/VersionSelect';
import { Credits } from './components/Credits';

const LAST_ROUTE_KEY = 'tyndale:lastRoute';

function readInitialHash(): string {
  if (window.location.hash) return window.location.hash;
  try {
    return localStorage.getItem(LAST_ROUTE_KEY) ?? '';
  } catch {
    return '';
  }
}

function persistRoute(r: ReaderRoute): void {
  const hash = formatHash(r);
  if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  try {
    localStorage.setItem(LAST_ROUTE_KEY, hash);
  } catch {
    /* storage unavailable (private mode); ignore */
  }
}

/** Snaps a requested location to a chapter that exists in the primary translation. */
function resolveRoute(
  requested: ReaderRoute | undefined,
  translationId: string,
  compareId: string | undefined,
  primary: TranslationFile,
): ReaderRoute {
  const chapters = listChapters(primary);
  const exact = chapters.find((c) => c.bookId === requested?.bookId && c.chapter === requested?.chapter);
  const place = exact ?? chapters.find((c) => c.bookId === requested?.bookId) ?? chapters[0];
  return {
    translationId,
    compareId,
    bookId: place?.bookId ?? requested?.bookId ?? 'GEN',
    chapter: place?.chapter ?? 1,
    verse: exact ? requested?.verse : undefined,
  };
}

export function App() {
  const [index, setIndex] = useState<TranslationIndexEntry[]>();
  const [files, setFiles] = useState<Record<string, TranslationFile>>({});
  const [error, setError] = useState<string>();
  const [requested, setRequested] = useState<ReaderRoute | undefined>(() => parseHash(readInitialHash()));
  const [searchOpen, setSearchOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    loadTranslationIndex()
      .then(setIndex)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const onHash = () => {
      const r = parseHash(window.location.hash);
      if (r) setRequested(r);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((r: ReaderRoute) => {
    setRequested(r);
    persistRoute(r);
  }, []);

  const byId = useMemo(() => new Map((index ?? []).map((t) => [t.id, t])), [index]);

  // Resolve the requested location against what actually exists (derived during
  // render, not via effects): unknown versions fall back to the first one.
  const primaryEntry = index
    ? ((requested && byId.get(requested.translationId)) ?? index[0])
    : undefined;
  const compareEntry =
    requested?.compareId && requested.compareId !== primaryEntry?.id ? byId.get(requested.compareId) : undefined;
  const primary = primaryEntry ? files[primaryEntry.id] : undefined;
  const compare = compareEntry ? files[compareEntry.id] : undefined;
  const route = useMemo(
    () => (primaryEntry && primary ? resolveRoute(requested, primaryEntry.id, compareEntry?.id, primary) : undefined),
    [requested, primaryEntry, compareEntry, primary],
  );

  // Keep the URL in sync with the resolved location (external system, no state).
  useEffect(() => {
    if (route) persistRoute(route);
  }, [route]);

  // Load the translation files we need.
  useEffect(() => {
    for (const entry of [primaryEntry, compareEntry]) {
      if (!entry || files[entry.id]) continue;
      loadTranslation(entry)
        .then((f) => setFiles((prev) => ({ ...prev, [entry.id]: f })))
        .catch((e: Error) => setError(e.message));
    }
  }, [primaryEntry, compareEntry, files]);

  if (error) {
    return (
      <Shell onSearch={undefined} onCredits={undefined}>
        <p className="error" role="alert">
          Something went wrong: {error}
        </p>
      </Shell>
    );
  }

  if (!index || !route || !primary) {
    return (
      <Shell onSearch={undefined} onCredits={undefined}>
        <p className="loading" role="status">
          Loading…
        </p>
      </Shell>
    );
  }

  const books = sortBooks(primary.books);
  const book = findBook(primary, route.bookId);
  const bookName = book?.name ?? getBookInfo(route.bookId)?.name ?? route.bookId;
  const chapterNumbers = book ? book.chapters.map((c) => c.chapter).sort((a, b) => a - b) : [];
  const { prev, next } = adjacentChapters(primary, route.bookId, route.chapter);
  const anySample = index.some((t) => t.sample);

  const onSelectResult = (r: SearchResult) => {
    navigate({ ...route, bookId: r.bookId, chapter: r.chapter, verse: r.verse });
    setSearchOpen(false);
  };

  const toggleCompare = () => {
    if (route.compareId) {
      navigate({ ...route, compareId: undefined });
    } else {
      const other = index.find((t) => t.id !== route.translationId);
      if (other) navigate({ ...route, compareId: other.id });
    }
  };

  return (
    <Shell onSearch={() => setSearchOpen((o) => !o)} onCredits={() => setCreditsOpen(true)}>
      {anySample && (
        <p className="sample-banner">
          Sample data: this build includes only a few public-domain chapters (Genesis 1, Psalm 23, John 1).
        </p>
      )}

      <nav className="toolbar" aria-label="Reader controls">
        <div className="toolbar-group">
          <label>
            <span className="sr-only">Book</span>
            <select
              aria-label="Book"
              value={route.bookId}
              onChange={(e) => {
                const b = findBook(primary, e.target.value);
                const first = b ? Math.min(...b.chapters.map((c) => c.chapter)) : 1;
                navigate({ ...route, bookId: e.target.value, chapter: first, verse: undefined });
              }}
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Chapter</span>
            <select
              aria-label="Chapter"
              value={route.chapter}
              onChange={(e) => navigate({ ...route, chapter: Number(e.target.value), verse: undefined })}
            >
              {chapterNumbers.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="toolbar-group">
          <VersionSelect
            label="Version"
            translations={index}
            value={route.translationId}
            onChange={(id) => navigate({ ...route, translationId: id, compareId: route.compareId === id ? undefined : route.compareId })}
          />
          <button type="button" className={route.compareId ? 'toggle on' : 'toggle'} aria-pressed={!!route.compareId} onClick={toggleCompare} disabled={index.length < 2}>
            Compare
          </button>
          {route.compareId && (
            <VersionSelect
              label="Compare with"
              translations={index.filter((t) => t.id !== route.translationId)}
              value={route.compareId}
              onChange={(id) => navigate({ ...route, compareId: id })}
            />
          )}
        </div>
      </nav>

      {searchOpen && <SearchPanel file={primary} onSelect={onSelectResult} onClose={() => setSearchOpen(false)} />}

      <main className={compare ? 'reader compare' : 'reader'}>
        <ChapterView file={primary} bookId={route.bookId} bookName={bookName} chapter={route.chapter} highlightVerse={route.verse} />
        {route.compareId &&
          (compare ? (
            <ChapterView file={compare} bookId={route.bookId} bookName={bookName} chapter={route.chapter} highlightVerse={route.verse} />
          ) : (
            <p className="loading" role="status">
              Loading…
            </p>
          ))}
      </main>

      <nav className="pager" aria-label="Chapter navigation">
        <button type="button" disabled={!prev} onClick={() => prev && navigate({ ...route, ...prev, verse: undefined })}>
          ← Previous
        </button>
        <button type="button" disabled={!next} onClick={() => next && navigate({ ...route, ...next, verse: undefined })}>
          Next →
        </button>
      </nav>

      {creditsOpen && <Credits translations={index} onClose={() => setCreditsOpen(false)} />}
    </Shell>
  );
}

function Shell({
  children,
  onSearch,
  onCredits,
}: {
  children: ReactNode;
  onSearch: (() => void) | undefined;
  onCredits: (() => void) | undefined;
}) {
  return (
    <div className="app">
      <header className="app-header">
        <a className="brand" href="#" aria-label="Tyndale Digital Bible home">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <span>Tyndale Digital Bible</span>
        </a>
        <div className="header-actions">
          {onSearch && (
            <button type="button" className="ghost" onClick={onSearch}>
              Search
            </button>
          )}
          {onCredits && (
            <button type="button" className="ghost" onClick={onCredits}>
              Credits
            </button>
          )}
        </div>
      </header>
      {children}
      <footer className="app-footer">
        Open source. Scripture text is used under each translation&apos;s license; see Credits.
      </footer>
    </div>
  );
}
