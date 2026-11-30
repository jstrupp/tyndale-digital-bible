# Translations

Everything in this folder is **generated** by the ingestion pipeline (`npm run ingest -- <id>`) from a
registry entry in [`../sources/`](../sources/). Do not edit these files by hand; see
[CONTRIBUTING.md](../../../CONTRIBUTING.md#adding-a-translation).

Layout, one folder per translation:

```
<id>/manifest.json   translation metadata (license, attribution, source sha256) and the book list
                     with chapter and verse counts; schema: ../schemas/translation-manifest.schema.json
<id>/<BOOK>.json     the text of one book (USFM code, e.g. GEN.json); schema: ../schemas/book.schema.json
```

The web app serves these as static files under `/content/translations/` (plus a generated `index.json`),
loads one book at a time, and the service worker caches each book on first read.

| Folder | Translation | License | Source |
|---|---|---|---|
| `web/` | World English Bible (66 books) | Public Domain | https://ebible.org/Scriptures/details.php?id=eng-web |
| `kjv/` | King James Version (66 books) | Public Domain outside the United Kingdom (Crown letters patent apply in the UK) | https://ebible.org/Scriptures/details.php?id=eng-kjv2006 |
