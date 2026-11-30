import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  adjacentChapters,
  getBookInfo,
  listChapters,
  sortBooks,
  type BookFile,
  type SearchResult,
  type TranslationManifest,
  type TranslationMeta,
} from '@tyndale/bible-data';
import { loadAllBooks, loadBook, loadManifest, loadTranslationIndex } from './content';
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

/** Snaps a requested location to a chapter that exists in the primary translation's manifest. */
function resolveRoute(
  requested: ReaderRoute | undefined,
  translationId: string,
  compareId: string | undefined,
  manifest: TranslationManifest,
): ReaderRoute {
  const chapters = listChapters(manifest);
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

const bookKey = (translationId: string, bookId: string) => `${translationId}/${bookId}`;

export function App() {
  const [index, setIndex] = useState<TranslationMeta[]>();
  const [manifests, setManifests] = useState<Record<string, TranslationManifest>>({});
  const [books, setBooks] = useState<Record<string, BookFile>>({});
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
  const primaryMeta = index ? ((requested && byId.get(requested.translationId)) ?? index[0]) : undefined;
  const compareMeta =
    requested?.compareId && requested.compareId !== primaryMeta?.id ? byId.get(requested.compareId) : undefined;
  const primaryManifest = primaryMeta ? manifests[primaryMeta.id] : undefined;
  const compareManifest = compareMeta ? manifests[compareMeta.id] : undefined;
  const route = useMemo(
    () =>
      primaryMeta && primaryManifest
        ? resolveRoute(requested, primaryMeta.id, compareMeta?.id, primaryManifest)
        : undefined,
    [requested, primaryMeta, compareMeta, primaryManifest],
  );

  // Keep the URL in sync with the resolved location (external system, no state).
  useEffect(() => {
    if (route) persistRoute(route);
  }, [route]);

  // Load the manifests we need.
  useEffect(() => {
    for (const meta of [primaryMeta, compareMeta]) {
      if (!meta || manifests[meta.id]) continue;
      loadManifest(meta.id)
        .then((m) => setManifests((prev) => ({ ...prev, [meta.id]: m })))
        .catch((e: Error) => setError(e.message));
    }
  }, [primaryMeta, compareMeta, manifests]);

  // Load the current book's text for each visible translation.
  useEffect(() => {
    if (!route) return;
    for (const manifest of [primaryManifest, compareManifest]) {
      if (!manifest) continue;
      const id = manifest.translation.id;
      const entry = manifest.books.find((b) => b.id === route.bookId);
      if (!entry || books[bookKey(id, entry.id)]) continue;
      loadBook(id, entry)
        .then((b) => setBooks((prev) => ({ ...prev, [bookKey(id, b.id)]: b })))
        .catch((e: Error) => setError(e.message));
    }
  }, [route, primaryManifest, compareManifest, books]);

  const loadAll = useCallback(
    async (onProgress: (loaded: number, total: number) => void) =>
      primaryManifest ? loadAllBooks(primaryManifest, onProgress) : [],
    [primaryManifest],
  );

  if (error) {
    return (
      <Shell onSearch={undefined} onCredits={undefined}>
        <p className="error" role="alert">
          Something went wrong: {error}
        </p>
      </Shell>
    );
  }

  if (!index || !route || !primaryMeta || !primaryManifest) {
    return (
      <Shell onSearch={undefined} onCredits={undefined}>
        <p className="loading" role="status">
          Loading…
        </p>
      </Shell>
    );
  }

  const bookList = sortBooks(primaryManifest.books);
  const manifestBook = primaryManifest.books.find((b) => b.id === route.bookId);
  const bookName = manifestBook?.name ?? getBookInfo(route.bookId)?.name ?? route.bookId;
  const chapterNumbers = Array.from({ length: manifestBook?.chapters ?? 0 }, (_, i) => i + 1);
  const { prev, next } = adjacentChapters(primaryManifest, route.bookId, route.chapter);
  const sampleNames = index.filter((t) => t.sample).map((t) => t.abbreviation ?? t.name);

  const primaryBook = books[bookKey(primaryMeta.id, route.bookId)];
  const compareBook = compareMeta ? books[bookKey(compareMeta.id, route.bookId)] : undefined;
  const compareHasBook = !!compareManifest?.books.some((b) => b.id === route.bookId);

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
      {sampleNames.length > 0 && (
        <p className="sample-banner">
          Sample data: {sampleNames.join(', ')} {sampleNames.length === 1 ? 'includes' : 'include'} only part of the
          text.
        </p>
      )}

      <nav className="toolbar" aria-label="Reader controls">
        <div className="toolbar-group">
          <label>
            <span className="sr-only">Book</span>
            <select
              aria-label="Book"
              value={route.bookId}
              onChange={(e) => navigate({ ...route, bookId: e.target.value, chapter: 1, verse: undefined })}
            >
              {bookList.map((b) => (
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
            onChange={(id) =>
              navigate({ ...route, translationId: id, compareId: route.compareId === id ? undefined : route.compareId })
            }
          />
          <button
            type="button"
            className={route.compareId ? 'toggle on' : 'toggle'}
            aria-pressed={!!route.compareId}
            onClick={toggleCompare}
            disabled={index.length < 2}
          >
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

      {searchOpen && (
        <SearchPanel
          key={primaryMeta.id}
          translation={primaryMeta}
          currentBook={primaryBook}
          loadAll={loadAll}
          onSelect={onSelectResult}
          onClose={() => setSearchOpen(false)}
        />
      )}

      <main className={compareMeta ? 'reader compare' : 'reader'}>
        <ChapterView
          translation={primaryMeta}
          bookName={bookName}
          chapterNumber={route.chapter}
          chapter={primaryBook?.chapters.find((c) => c.chapter === route.chapter)}
          loading={!primaryBook}
          highlightVerse={route.verse}
        />
        {compareMeta && (
          <ChapterView
            translation={compareMeta}
            bookName={bookName}
            chapterNumber={route.chapter}
            chapter={compareBook?.chapters.find((c) => c.chapter === route.chapter)}
            loading={!compareManifest || (compareHasBook && !compareBook)}
            highlightVerse={route.verse}
          />
        )}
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
