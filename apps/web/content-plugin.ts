import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const TRANSLATIONS_DIR = join(here, '../../packages/bible-data/translations');
const URL_PREFIX = '/content/translations/';

function translationFiles(): string[] {
  return readdirSync(TRANSLATIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
}

/** index.json: metadata only, so the app can list versions without loading text. */
function buildIndex(): string {
  const translations = translationFiles().map((f) => {
    const data = JSON.parse(readFileSync(join(TRANSLATIONS_DIR, f), 'utf8')) as {
      translation: Record<string, unknown>;
    };
    return { ...data.translation, file: f };
  });
  return JSON.stringify({ translations });
}

function readTranslation(file: string): string {
  // Re-serialize to strip whitespace and the editor-only $schema key.
  const data = JSON.parse(readFileSync(join(TRANSLATIONS_DIR, file), 'utf8')) as Record<string, unknown>;
  delete data.$schema;
  return JSON.stringify(data);
}

/**
 * Exposes the translation JSON files from packages/bible-data to the web app:
 * served by middleware in dev, emitted as static assets in build.
 */
export function contentPlugin(): Plugin {
  return {
    name: 'tyndale-content',
    configureServer(server) {
      server.watcher.add(TRANSLATIONS_DIR);
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.startsWith(URL_PREFIX)) return next();
        const name = url.slice(URL_PREFIX.length);
        try {
          let body: string;
          if (name === 'index.json') body = buildIndex();
          else if (translationFiles().includes(name)) body = readTranslation(name);
          else return next();
          res.setHeader('Content-Type', 'application/json');
          res.end(body);
        } catch (e) {
          next(e);
        }
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: `${URL_PREFIX.slice(1)}index.json`, source: buildIndex() });
      for (const f of translationFiles()) {
        this.emitFile({ type: 'asset', fileName: `${URL_PREFIX.slice(1)}${f}`, source: readTranslation(f) });
      }
    },
  };
}
