import type { BookFile, ManifestBook, TranslationManifest, TranslationMeta } from '@tyndale/bible-data';

const BASE = `${import.meta.env.BASE_URL}content/translations/`;
const manifests = new Map<string, Promise<TranslationManifest>>();
const books = new Map<string, Promise<BookFile>>();

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (HTTP ${res.status})`);
  return (await res.json()) as T;
}

/** Shares one request per key and forgets failures so they can be retried. */
function cached<T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let p = map.get(key);
  if (!p) {
    p = load();
    p.catch(() => map.delete(key));
    map.set(key, p);
  }
  return p;
}

/** Lists available translations (metadata only). */
export async function loadTranslationIndex(): Promise<TranslationMeta[]> {
  const data = await getJson<{ translations: TranslationMeta[] }>(`${BASE}index.json`);
  return data.translations;
}

/** Loads a translation's manifest (book list with chapter and verse counts, no text). */
export function loadManifest(translationId: string): Promise<TranslationManifest> {
  return cached(manifests, translationId, () => getJson<TranslationManifest>(`${BASE}${translationId}/manifest.json`));
}

/** Loads the text of one book. */
export function loadBook(translationId: string, book: ManifestBook): Promise<BookFile> {
  return cached(books, `${translationId}/${book.id}`, () => getJson<BookFile>(`${BASE}${translationId}/${book.file}`));
}

/** Loads every book of a translation (used by whole-Bible search), reporting progress. */
export async function loadAllBooks(
  manifest: TranslationManifest,
  onProgress?: (loaded: number, total: number) => void,
): Promise<BookFile[]> {
  const total = manifest.books.length;
  let loaded = 0;
  const result: BookFile[] = new Array(total);
  const queue = manifest.books.map((b, i) => [b, i] as const);
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [b, i] = item;
      result[i] = await loadBook(manifest.translation.id, b);
      onProgress?.(++loaded, total);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return result;
}
