import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const TRANSLATIONS_DIR = join(here, '../../packages/bible-data/translations');
const URL_PREFIX = '/content/translations/';
const SAFE_NAME = /^[a-z0-9-]+\/(manifest|[1-3A-Z][A-Z0-9]{2})\.json$/;

/** Translation folders that contain a manifest.json. */
function translationIds(): string[] {
  return readdirSync(TRANSLATIONS_DIR)
    .filter((d) => statSync(join(TRANSLATIONS_DIR, d)).isDirectory() && existsSync(join(TRANSLATIONS_DIR, d, 'manifest.json')))
    .sort();
}

/** Reads a JSON file and re-serializes it compactly without the editor-only $schema key. */
function minified(path: string): string {
  const data = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  delete data.$schema;
  return JSON.stringify(data);
}

/** index.json: translation metadata only, so the app can list versions without loading text. */
function buildIndex(): string {
  const translations = translationIds().map((id) => {
    const m = JSON.parse(readFileSync(join(TRANSLATIONS_DIR, id, 'manifest.json'), 'utf8')) as {
      translation: Record<string, unknown>;
    };
    return m.translation;
  });
  return JSON.stringify({ translations });
}

/** Every content file to publish, as [url path relative to URL_PREFIX, absolute file path]. */
function contentFiles(): [string, string][] {
  return translationIds().flatMap((id) =>
    readdirSync(join(TRANSLATIONS_DIR, id))
      .filter((f) => f.endsWith('.json'))
      .map((f): [string, string] => [`${id}/${f}`, join(TRANSLATIONS_DIR, id, f)]),
  );
}

/**
 * Publishes packages/bible-data/translations to the web app:
 *   /content/translations/index.json            list of translations (metadata)
 *   /content/translations/<id>/manifest.json    books, chapter and verse counts
 *   /content/translations/<id>/<BOOK>.json      text of one book
 * Served by middleware in dev; emitted as static assets in build. The text is
 * never part of the JS bundle.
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
          else if (SAFE_NAME.test(name) && existsSync(join(TRANSLATIONS_DIR, name))) body = minified(join(TRANSLATIONS_DIR, name));
          else return next();
          res.setHeader('Content-Type', 'application/json');
          res.end(body);
        } catch (e) {
          next(e);
        }
      });
    },
    generateBundle() {
      const prefix = URL_PREFIX.slice(1);
      this.emitFile({ type: 'asset', fileName: `${prefix}index.json`, source: buildIndex() });
      for (const [name, path] of contentFiles()) {
        this.emitFile({ type: 'asset', fileName: `${prefix}${name}`, source: minified(path) });
      }
    },
  };
}
