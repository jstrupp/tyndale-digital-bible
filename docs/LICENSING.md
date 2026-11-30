# Content licensing checklist

Use this checklist for every translation, reading plan or audio recording before it is merged.
Maintainers must be able to tick every box from public evidence or a linked permission letter.

## 1. Translations (text)

- [ ] **Source** recorded in the registry entry (`packages/bible-data/sources/<id>.json`): official publisher or
      distributor page in `source_url`, archive in `download_url`, pinned `sha256`, and in the PR.
- [ ] **License verified at the source**, not from a third-party mirror. Record it in `license` and `license_url`.
- [ ] License allows redistribution in an open-source app (Public Domain, CC0, CC BY, CC BY-SA, or similar).
      If it is ND (no derivatives), confirm that reformatting into JSON is allowed.
- [ ] **Commercial or copyrighted translations** (for example NIV, ESV, NLT, NKJV, CSB): written permission
      from the rights holder is attached or linked. Without it, the PR is rejected.
- [ ] `attribution` contains the exact credit line the license requires; it is shown in the app's Credits.
- [ ] Trademarks respected (some public-domain texts have trademarked names; follow their naming rules).
- [ ] Text is not copied from YouVersion, Bible.com or any app whose terms forbid reuse.
- [ ] Partial imports are not marked complete (the pipeline sets `complete` only when all 66 books are present).
- [ ] Generated files come from `npm run ingest`, not hand edits, so the manifest's `source_sha256` matches the registry.

## 2. Reading plans

- [ ] Days contain **references only** (book, chapter, verses), never Bible text.
- [ ] Devotional text is original to this project or openly licensed, with author and license recorded.
- [ ] Plan is not copied, translated or paraphrased from a YouVersion plan or any other proprietary plan.
- [ ] `author`, `license` (and `license_url` when available) are filled in.

## 3. Audio

- [ ] Audio rights are checked **separately** from text rights, per recording and per translation.
- [ ] Recording license, narrator/producer credit and source URL are recorded.
- [ ] `audio_available` is set to `true` only after the recording is cleared.

## 4. Never accepted

- Any text, plan, devotional, audio, image, logo or name from YouVersion, Bible.com or Life.Church.
- Content scraped from sites whose terms forbid it.
- Content whose source, license or permission cannot be verified.

## 5. How to add a translation via the ingestion pipeline

1. Verify the license on the source's own page (for eBible.org: `https://ebible.org/Scriptures/details.php?id=<code>`).
   Record the exact license wording, the license URL and the required credit line.
2. Create `packages/bible-data/sources/<id>.json` with `source_url`, `download_url` (USFM zip), `license`,
   `license_url`, `attribution` and `notes` for anything unusual (trademarks, regional restrictions).
3. Run `npm run ingest -- <id> --accept-checksum` once to pin the archive's sha256, then `npm run validate:content`.
4. The license and attribution are copied from the registry into `translations/<id>/manifest.json` and shown in
   the app's Credits dialog; the validator fails if they drift apart.
5. If the upstream archive later changes, `npm run ingest -- <id>` stops with a checksum mismatch. Re-check the
   license page before re-pinning with `--accept-checksum`.

Contributor details are in [CONTRIBUTING.md](../CONTRIBUTING.md#adding-a-translation).

## 6. Current bundled content

| Content | License | Verified at | Notes |
|---|---|---|---|
| `packages/bible-data/translations/web/` (registry: `sources/web.json`) | Public Domain | https://ebible.org/Scriptures/details.php?id=eng-web (checked 2026-11-30) | Full 66 books, from `eng-web_usfm.zip` (sha256 `9d0fc137…5966`). "World English Bible" is a trademark of eBible.org (the imported text is unmodified apart from removing notes and markup). The archive also contains deuterocanonical books, which are not imported. |
| `packages/bible-data/translations/kjv/` (registry: `sources/kjv.json`) | Public Domain outside the United Kingdom | https://ebible.org/Scriptures/details.php?id=eng-kjv2006 (checked 2026-11-30) | Full 66 books, from `eng-kjv2006_usfm.zip` (sha256 `b6faa671…480b`). In the United Kingdom, Crown rights apply under letters patent (held by Cambridge University Press, Oxford University Press and Collins); UK distribution may need their permission. |
| `packages/plans/plans/sample-light-and-shepherd.json` | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | Original sample plan written for this project. |

Before the first public release, maintainers should re-verify each source page directly.
