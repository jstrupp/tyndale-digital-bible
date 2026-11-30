# Contributing to Tyndale Digital Bible

Thank you for helping. Code, translations, reading plans, documentation and bug reports are all welcome.
By taking part you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report a bug or suggest a feature:** open an issue with the matching template.
- **Code:** pick an issue labelled `good first issue` or `help wanted`, comment that you are working on it, then open a PR.
- **Translations and plans:** see [Content contributions](#content-contributions) below. Read this section fully first.

## Development setup

```bash
npm install
npm run dev
```

Before you open a PR, run everything CI runs:

```bash
npm run ci   # lint, typecheck, test, validate:content, build
```

## Pull requests

1. Fork the repo and create a branch from `main` (`feat/…`, `fix/…`, `content/…`).
2. Keep PRs focused: one feature, fix, translation or plan per PR.
3. Add or update tests for code changes.
4. Fill in the pull request template, including the content-licensing checklist.
5. At least one maintainer review is required. Content and license files also need a CODEOWNERS review.

Commit messages: short imperative summary (`Add chapter picker`, `Fix search for accented words`).

## Content contributions

Content is data. You add or change JSON files (translations are generated from a registry entry by the
ingestion pipeline); no app code changes are needed.

### Licensing rules (required for every translation, plan or audio PR)

Your PR **must** state all three:

1. **Source:** where the content comes from (URL of the original publisher or official distributor).
2. **License:** the exact license (for example Public Domain, CC BY-SA 4.0, CC BY 4.0) and a URL where it can be verified.
3. **Permission:** either the license itself allows redistribution in an open-source app, or you attach / link
   written permission from the rights holder. Commercial translations (NIV, ESV, NLT and others) always need
   written permission.

Additional rules:

- **No YouVersion content.** Do not copy, scrape, mirror or adapt text, plans, devotionals, audio, images,
  the logo or the name from YouVersion, Bible.com or Life.Church. The validator rejects files that point at these sources.
- **Do not scrape** any website whose terms forbid it.
- **Audio is a separate right** from text. A public-domain text does not mean the recording is free to use.
- **Plans contain references only** (book, chapter, verses), never copied Bible text. Devotional text must be
  your own original writing (or openly licensed, with attribution).
- Maintainers reject any content whose source, license or permission cannot be verified.

The full checklist is in [docs/LICENSING.md](docs/LICENSING.md).

### Adding a translation

Translations are imported by the ingestion pipeline, not typed in by hand. The pipeline currently
reads **USFM zip archives** (eBible.org publishes these for hundreds of openly licensed translations).

1. **Check the license at the source.** Open the publisher's or eBible.org's details page and confirm the
   text is public domain or openly licensed for redistribution (see [docs/LICENSING.md](docs/LICENSING.md)).
2. **Add a registry entry** `packages/bible-data/sources/<id>.json` (lowercase kebab-case id, e.g. `asv`,
   `rvr1909`), following [`source.schema.json`](packages/bible-data/schemas/source.schema.json):
   ```json
   {
     "$schema": "../schemas/source.schema.json",
     "id": "asv",
     "name": "American Standard Version",
     "abbreviation": "ASV",
     "language": "en",
     "language_name": "English",
     "source_url": "https://ebible.org/Scriptures/details.php?id=eng-asv",
     "download_url": "https://ebible.org/Scriptures/eng-asv_usfm.zip",
     "format": "usfm-zip",
     "license": "Public Domain",
     "license_url": "https://ebible.org/Scriptures/details.php?id=eng-asv",
     "attribution": "American Standard Version (1901), public domain. Text from eBible.org.",
     "sha256": "0000000000000000000000000000000000000000000000000000000000000000",
     "retrieved": "2026-01-01"
   }
   ```
3. **Import it:** `npm run ingest -- asv --accept-checksum` on the first run pins the real sha256 of the
   archive into the registry entry. Later runs (`npm run ingest -- asv`) refuse to import if the upstream
   archive changes, so every import is reproducible. Downloads are cached in `.cache/ingest/` (git-ignored).
   The output is `packages/bible-data/translations/<id>/manifest.json` plus one `<BOOK>.json` per book.
   Books outside the 66-book Protestant canon (front matter, glossaries, deuterocanon) are skipped and
   listed in the log; verses whose text exists only in a footnote are omitted with a warning.
4. **Validate:** `npm run validate:content` checks the registry entry, that the manifest matches it, that a
   translation marked complete has all 66 books with the canonical chapter counts, that verse numbers
   ascend, that no verse is empty, and that no USFM markup is left in the text.
5. Run `npm run ci`, then open a PR using the **new translation** checklist. Commit the registry entry and
   the generated folder together. Name the source, license and license URL in the PR.

Never edit the generated book files by hand: fix the parser (`scripts/ingest/usfm.ts`, with a unit test)
or the source, then re-run the import.

### Adding a reading plan

1. Create `packages/plans/plans/<id>.json` following `packages/plans/schemas/plan.schema.json`.
2. Number days `1..n` in order. Use USFM book codes.
3. Run `npm run validate:content`.
4. Open a PR using the **new plan** checklist.

## Code style

- TypeScript strict mode, ESLint (`npm run lint`), 2-space indentation (see `.editorconfig`).
- Prefer small, pure functions in `packages/*` with unit tests; keep React components thin.
- User-facing text is English for now; keep strings simple so they can be translated later.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).
