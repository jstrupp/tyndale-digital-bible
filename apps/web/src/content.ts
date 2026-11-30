import type { TranslationFile, TranslationMeta } from '@tyndale/bible-data';

export interface TranslationIndexEntry extends TranslationMeta {
  file: string;
}

const BASE = `${import.meta.env.BASE_URL}content/translations/`;
const cache = new Map<string, Promise<TranslationFile>>();

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (HTTP ${res.status})`);
  return (await res.json()) as T;
}

/** Lists available translations (metadata only). */
export async function loadTranslationIndex(): Promise<TranslationIndexEntry[]> {
  const data = await getJson<{ translations: TranslationIndexEntry[] }>(`${BASE}index.json`);
  return data.translations;
}

/** Loads one translation file; repeated calls share one request. */
export function loadTranslation(entry: TranslationIndexEntry): Promise<TranslationFile> {
  let p = cache.get(entry.id);
  if (!p) {
    p = getJson<TranslationFile>(`${BASE}${entry.file}`);
    p.catch(() => cache.delete(entry.id));
    cache.set(entry.id, p);
  }
  return p;
}
