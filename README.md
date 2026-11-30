# Tyndale Digital Bible

An open-source Bible reader for phone, tablet and desktop. It is built as one installable
Progressive Web App (PWA), and anyone can contribute code, translations and reading plans by pull request.

> **Status: M0 Foundation / start of M1 Reader.** The reader shell works with a **small sample
> dataset** (Genesis 1, Psalm 23 and John 1 from the public-domain WEB and KJV). Full translations,
> notes, plans, sync and audio come in later milestones; see [the roadmap](#roadmap).

## Features today

- Book and chapter navigation, previous/next chapter
- Version picker grouped by language
- Side-by-side compare of two versions (stacks on small screens)
- Simple verse search in the current version (case-, accent- and punctuation-insensitive)
- Installable PWA; the app shell and bundled translations are cached for offline use
- Credits dialog showing the license and attribution of every translation
- Shareable links: the location lives in the URL, e.g. `#/web-sample/JHN/1:14?vs=kjv-sample`

## Repository layout

```
apps/web/                 Vite + React + TypeScript PWA (the reader)
packages/bible-data/      Translation JSON files, translation.schema.json, TypeScript helpers
packages/plans/           Reading plan JSON files, plan.schema.json, TypeScript helpers
scripts/validate-content.ts   Validates every translation and plan file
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
| `npm run validate:content` | Validate translations and plans against their JSON schemas plus extra rules |
| `npm run build` | Production build of the PWA into `apps/web/dist` |
| `npm run preview` | Serve the production build locally (service worker active) |
| `npm run ci` | Everything CI runs, in order |

## Content: translations and plans

Content is data, not code. To add a translation or plan you add one JSON file:

- Translations: `packages/bible-data/translations/<id>.json`, schema in
  [`packages/bible-data/schemas/translation.schema.json`](packages/bible-data/schemas/translation.schema.json)
- Plans: `packages/plans/plans/<id>.json`, schema in
  [`packages/plans/schemas/plan.schema.json`](packages/plans/schemas/plan.schema.json)

Every content PR must name the **source, the license and the permission**. Commercial translations
need written permission from the rights holder. Content from YouVersion (text, plans, audio,
images, name or logo) is never accepted. Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/LICENSING.md](docs/LICENSING.md) first.

## Roadmap

1. **M0 Foundation:** repo, CI, contribution files, PWA shell *(this release)*
2. **M1 Reader:** import 3 to 5 openly licensed translations, navigation, search, compare *(started)*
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
