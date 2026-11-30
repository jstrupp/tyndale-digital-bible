# Translations

Each `.json` file in this folder is one translation, validated against
[`../schemas/translation.schema.json`](../schemas/translation.schema.json) by `npm run validate:content`.
The file name must equal `translation.id` (for example `web-sample.json` has `"id": "web-sample"`).

**The files here now are SAMPLES** (`"sample": true`). They contain only Genesis 1, Psalm 23 and
John 1 from two public-domain translations, so the reader can be built and tested.

| File | Translation | License | Source |
|---|---|---|---|
| `web-sample.json` | World English Bible (sample) | Public Domain | https://ebible.org/web/ (text retrieved via https://bible-api.com/) |
| `kjv-sample.json` | King James Version (sample) | Public Domain (outside the UK) | https://bible-api.com/ |

Rules for adding a translation are in [CONTRIBUTING.md](../../../CONTRIBUTING.md) and
[docs/LICENSING.md](../../../docs/LICENSING.md). In short: name the source, the license and the
permission. Content copied from YouVersion is never accepted.
