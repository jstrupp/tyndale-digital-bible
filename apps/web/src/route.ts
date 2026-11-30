/** Reader location, serialized in the URL hash so links and reloads keep the place. */
export interface ReaderRoute {
  translationId: string;
  bookId: string;
  chapter: number;
  /** Second translation shown side by side, if comparing. */
  compareId?: string;
  /** Verse to highlight and scroll to. */
  verse?: number;
}

const HASH_RE = /^#\/([a-z0-9-]+)\/([1-3A-Z][A-Z0-9]{2})\/(\d+)(?::(\d+))?(?:\?vs=([a-z0-9-]+))?$/;

/** Parses "#/web-sample/JHN/1:14?vs=kjv-sample". Returns undefined for anything else. */
export function parseHash(hash: string): ReaderRoute | undefined {
  const m = HASH_RE.exec(hash);
  if (!m) return undefined;
  const chapter = Number(m[3]);
  if (chapter < 1) return undefined;
  const route: ReaderRoute = { translationId: m[1], bookId: m[2], chapter };
  if (m[4]) route.verse = Number(m[4]);
  if (m[5]) route.compareId = m[5];
  return route;
}

export function formatHash(r: ReaderRoute): string {
  const verse = r.verse ? `:${r.verse}` : '';
  const compare = r.compareId ? `?vs=${r.compareId}` : '';
  return `#/${r.translationId}/${r.bookId}/${r.chapter}${verse}${compare}`;
}
