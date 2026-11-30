# Tyndale Digital Bible

An open-source Bible reader for phone, tablet and desktop. It is built as one installable
Progressive Web App (PWA), and anyone can contribute code, translations and reading plans by pull request.

> **Status: M1 Reader in progress.** The reader includes the **full text** of two public-domain
> translations, the World English Bible (WEB) and the King James Version (KJV), imported from
> eBible.org by the ingestion pipeline. Notes, plans, sync and audio come in later milestones; see
> [the roadmap](#roadmap).

## Features today

- Book and chapter navigation, previous/next chapter
- Version picker grouped by language
- Side-by-side compare of two versions (stacks on small screens)
- Verse search in the current book or the whole Bible (case-, accent- and punctuation-insensitive)
- Installable PWA; the app shell is precached and each book is cached the first time you read it
- Credits dialog showing the license and attribution of every translation
- Shareable links: the location lives in the URL, e.g. `#/web/JHN/1:14?vs=kjv`

## Repository layout

```
apps/web/                 Vite + React + TypeScript PWA (the reader)
packages/bible-data/
  sources/<id>.json       Source registry: where each translation comes from, license, pinned sha256
  translations/<id>/      Generated text: manifest.json plus one <BOOK>.json per book
  schemas/                JSON schemas (source, manifest, book)
  src/                    TypeScript helpers (canon metadata, navigation, search)
packages/plans/           Reading plan JSON files, plan.schema.json, TypeScript helpers
scripts/ingest/           Ingestion CLI: download, verify, parse USFM, write translation files
scripts/validate-content.ts   Validates every source, translation and plan file
docs/LICENSING.md         Content licensing checklist
.github/                  CI workflow, issue and pull request templates, CODEOWNERS
```

## Getting started

Requirements: Node.js 20.19 or newer (22 recommended, see `.nvmrc`) and npm 10 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the web app dev server |
| `npm run lint` | ESLint on the whole repo |
| `npm run typecheck` | TypeScript checks for every package, the app and scripts |
| `npm test` | Unit tests (Vitest) |
| `npm run ingest -- <id>` | Download, verify and import one registered source (e.g. `npm run ingest -- web`) |
| `npm run ingest -- --all` | Re-import every source in `packages/bible-data/sources/` |
| `npm run ingest -- <id> --archive <file.zip>` | Import from a local copy of the archive instead of downloading |
| `npm run ingest -- <id> --accept-checksum` | The upstream archive changed: re-check its license, then pin the new sha256 |
| `npm run validate:content` | Validate sources, translations and plans (schemas, canon coverage, verse order, leftover markup) |
| `npm run build` | Production build of the PWA into `apps/web/dist` |
| `npm run preview` | Serve the production build locally (service worker active) |
| `npm run ci` | Everything CI runs, in order |

## Content: translations and plans

Content is data, not code.

- Translations: add a registry entry `packages/bible-data/sources/<id>.json`
  ([schema](packages/bible-data/schemas/source.schema.json)), then run `npm run ingest -- <id>`. The
  pipeline writes `packages/bible-data/translations/<id>/manifest.json` and one JSON file per book.
  The text is served as static files, never bundled into the JavaScript.
- Plans: `packages/plans/plans/<id>.json`, schema in
  [`packages/plans/schemas/plan.schema.json`](packages/plans/schemas/plan.schema.json)

Every content PR must name the **source, the license and the permission**. Commercial translations
need written permission from the rights holder. Content from YouVersion (text, plans, audio,
images, name or logo) is never accepted. Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/LICENSING.md](docs/LICENSING.md) first.

## Roadmap

1. **M0 Foundation:** repo, CI, contribution files, PWA shell *(this release)*
2. **M1 Reader:** import 3 to 5 openly licensed translations, navigation, search, compare *(in progress: WEB and KJV imported)*
3. **M2 Personal study:** local highlights, notes, bookmarks
4. **M3 Accounts and sync**
5. **M4 Plans**
6. **M5 Offline hardening:** per-translation downloads, size budgets
7. **M6 Audio**, once a licensed source is secured

## License

Code is released under the [MIT License](LICENSE). This is a placeholder default: the project owner
may switch to AGPL-3.0 before the first public release. Scripture text and plans keep their own
licenses, recorded in each content file and shown in the app's Credits.

Tyndale Digital Bible is an independent project and is not affiliated with YouVersion, Life.Church
or any Bible publisher.
