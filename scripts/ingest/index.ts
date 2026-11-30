/**
 * Bible text ingestion CLI.
 *
 *   npm run ingest -- web                 # one source
 *   npm run ingest -- web kjv             # several
 *   npm run ingest -- --all               # every entry in packages/bible-data/sources/
 *   npm run ingest -- web --archive ./eng-web_usfm.zip   # use a local archive (no download)
 *   npm run ingest -- web --accept-checksum              # source changed upstream: re-pin sha256
 *
 * Reads packages/bible-data/sources/<id>.json, downloads the archive (cached
 * in .cache/ingest/), verifies its SHA-256 against the pinned value, parses
 * the USFM, and rewrites packages/bible-data/translations/<id>/.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { buildTranslation, formatBookFile, formatManifest, type SourceEntry } from './build';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCES_DIR = join(root, 'packages/bible-data/sources');
const TRANSLATIONS_DIR = join(root, 'packages/bible-data/translations');
const BLOCKED_SOURCES = /youversion|bible\.com|lifechurch|life\.church/i;

interface Options {
  ids: string[];
  all: boolean;
  archive?: string;
  acceptChecksum: boolean;
  cacheDir: string;
  verbose: boolean;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { ids: [], all: false, acceptChecksum: false, cacheDir: join(root, '.cache/ingest'), verbose: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--accept-checksum') opts.acceptChecksum = true;
    else if (a === '--verbose' || a === '-v') opts.verbose = true;
    else if (a === '--archive') opts.archive = argv[++i];
    else if (a === '--cache-dir') opts.cacheDir = argv[++i];
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else if (a.startsWith('-')) throw new Error(`unknown option ${a}`);
    else opts.ids.push(a);
  }
  if (opts.all) opts.ids = readdirSync(SOURCES_DIR).filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json')).sort();
  if (opts.ids.length === 0) throw new Error('name at least one source id, or pass --all (see --help)');
  if (opts.archive && opts.ids.length !== 1) throw new Error('--archive works with exactly one source id');
  return opts;
}

function loadSource(id: string): { entry: SourceEntry; path: string } {
  const path = join(SOURCES_DIR, `${id}.json`);
  if (!existsSync(path)) throw new Error(`no registry entry ${relative(root, path)}`);
  const entry = JSON.parse(readFileSync(path, 'utf8')) as SourceEntry;
  if (entry.id !== id) throw new Error(`${relative(root, path)}: id "${entry.id}" does not match file name`);
  if (entry.format !== 'usfm-zip') throw new Error(`${id}: unsupported format "${entry.format}"`);
  for (const url of [entry.download_url, entry.source_url]) {
    if (BLOCKED_SOURCES.test(url)) throw new Error(`${id}: ${url} is a blocked source`);
  }
  return { entry, path };
}

async function fetchArchive(entry: SourceEntry, opts: Options): Promise<Uint8Array> {
  if (opts.archive) return new Uint8Array(readFileSync(opts.archive));
  mkdirSync(opts.cacheDir, { recursive: true });
  const cached = join(opts.cacheDir, basename(new URL(entry.download_url).pathname));
  if (existsSync(cached)) {
    const data = new Uint8Array(readFileSync(cached));
    if (sha256(data) === entry.sha256) {
      console.log(`  using cached ${relative(root, cached)}`);
      return data;
    }
  }
  console.log(`  downloading ${entry.download_url}`);
  const res = await fetch(entry.download_url, { headers: { 'User-Agent': 'tyndale-digital-bible-ingest' } });
  if (!res.ok) throw new Error(`${entry.id}: download failed (HTTP ${res.status})`);
  const data = new Uint8Array(await res.arrayBuffer());
  writeFileSync(cached, data);
  return data;
}

function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

async function ingest(id: string, opts: Options): Promise<void> {
  console.log(`\n${id}`);
  const { entry, path } = loadSource(id);
  const archive = await fetchArchive(entry, opts);
  const hash = sha256(archive);
  if (hash !== entry.sha256) {
    if (!opts.acceptChecksum) {
      throw new Error(
        `${id}: checksum mismatch\n  pinned:   ${entry.sha256}\n  received: ${hash}\n` +
          `The upstream archive changed. Review the source's license page, then re-run with --accept-checksum to pin the new archive.`,
      );
    }
    entry.sha256 = hash;
    entry.retrieved = new Date().toISOString().slice(0, 10);
    writeFileSync(path, `${JSON.stringify(entry, null, 2)}\n`);
    console.log(`  pinned new checksum ${hash} in ${relative(root, path)}`);
  }

  const zip = unzipSync(archive);
  const files: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(zip)) {
    if (/\.(usfm|sfm)$/i.test(name)) files[basename(name)] = strFromU8(bytes);
  }
  const { manifest, books, log } = buildTranslation(entry, files, hash);

  const outDir = join(TRANSLATIONS_DIR, id);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const b of books) writeFileSync(join(outDir, `${b.id}.json`), formatBookFile(b));
  writeFileSync(join(outDir, 'manifest.json'), formatManifest(manifest));

  const verses = books.reduce((n, b) => n + b.chapters.reduce((m, c) => m + c.verses.length, 0), 0);
  const chapters = books.reduce((n, b) => n + b.chapters.length, 0);
  const skipped = log.filter((l) => l.startsWith('skip '));
  const warnings = log.filter((l) => !l.startsWith('skip '));
  for (const l of skipped) console.log(`  ${l}`);
  for (const l of opts.verbose ? warnings : warnings.slice(0, 15)) console.log(`  warning: ${l}`);
  if (!opts.verbose && warnings.length > 15) console.log(`  ... ${warnings.length - 15} more warning(s); use --verbose`);
  console.log(
    `  wrote ${relative(root, outDir)}/: ${books.length} books, ${chapters} chapters, ${verses} verses` +
      (manifest.translation.complete ? ' (complete canon)' : ' (partial)'),
  );
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  for (const id of opts.ids) await ingest(id, opts);
  console.log('\nDone. Run `npm run validate:content` next.');
}

main().catch((e: Error) => {
  console.error(`\nerror: ${e.message}`);
  process.exit(1);
});
