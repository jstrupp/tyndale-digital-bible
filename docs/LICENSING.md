# Content licensing checklist

Use this checklist for every translation, reading plan or audio recording before it is merged.
Maintainers must be able to tick every box from public evidence or a linked permission letter.

## 1. Translations (text)

- [ ] **Source** recorded: official publisher or distributor URL in `source_url` and in the PR.
- [ ] **License verified at the source**, not from a third-party mirror. Record it in `license` and `license_url`.
- [ ] License allows redistribution in an open-source app (Public Domain, CC0, CC BY, CC BY-SA, or similar).
      If it is ND (no derivatives), confirm that reformatting into JSON is allowed.
- [ ] **Commercial or copyrighted translations** (for example NIV, ESV, NLT, NKJV, CSB): written permission
      from the rights holder is attached or linked. Without it, the PR is rejected.
- [ ] `attribution` contains the exact credit line the license requires; it is shown in the app's Credits.
- [ ] Trademarks respected (some public-domain texts have trademarked names; follow their naming rules).
- [ ] Text is not copied from YouVersion, Bible.com or any app whose terms forbid reuse.
- [ ] Sample or partial files have `"sample": true` and "sample" in the name.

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

## 5. Current bundled content

| File | License | Verified at | Notes |
|---|---|---|---|
| `packages/bible-data/translations/web-sample.json` | Public Domain | https://ebible.org/web/copyright.htm | Sample (GEN 1, PSA 23, JHN 1). "World English Bible" is a trademark of eBible.org. Text retrieved via bible-api.com. |
| `packages/bible-data/translations/kjv-sample.json` | Public Domain (outside the UK; Crown rights apply in the UK) | https://en.wikipedia.org/wiki/King_James_Version#Copyright_status | Sample (GEN 1, PSA 23, JHN 1). Text retrieved via bible-api.com. |
| `packages/plans/plans/sample-light-and-shepherd.json` | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | Original sample plan written for this project. |

Before the first public release, maintainers should re-verify each source directly and replace the sample
files with full, verified imports.
