/**
 * Minimal USFM -> plain verse text parser for Tyndale Digital Bible.
 *
 * Keeps: canonical verse text, including words inside character styles
 *        (\w, \wj, \add, \nd, \qs, \tl, \bk, \k, ...).
 * Drops: footnotes (\f, \fe), cross references (\x), published/alternate
 *        numbers (\vp, \va, \ca), headings and titles (\s, \ms, \mt, \d, \sp,
 *        \r, \cl, ...), introductions (\i*), and word attributes (|strong="...").
 *
 * Verse bridges (\v 18-19) become one verse with verse_end. Segment letters
 * (\v 3a / \v 3b) are merged into one verse.
 */

export interface ParsedVerse {
  verse: number;
  verse_end?: number;
  text: string;
}

export interface ParsedChapter {
  chapter: number;
  verses: ParsedVerse[];
}

export interface ParsedBook {
  /** USFM book code from \id, e.g. "GEN". */
  id: string;
  /** Display name from \toc2, else \h, else the code. */
  name: string;
  chapters: ParsedChapter[];
  /** Non-fatal issues found while parsing. */
  warnings: string[];
}

/** Notes and alternate numbers whose whole content is removed. */
const STRIPPED_SPANS = ['f', 'fe', 'ef', 'x', 'ex', 'vp', 'va', 'ca', 'fig', 'rq'];

/** Paragraph/poetry markers whose content belongs to the current verse. */
const VERSE_PARAGRAPHS =
  /^(p|m|mi|nb|pc|pr|pmo|pm|pmc|pmr|ph\d*|pi\d*|q\d*|qr|qc|qd|qm\d*|li\d*|lim\d*|lf|b|tr|tc\d*|tcr\d*|th\d*|thr\d*|cls)$/;

/** Markers whose content until the next paragraph marker is ignored. */
const SKIPPED_PARAGRAPHS =
  /^(id|ide|h\d*|toc\d*|toca\d*|mt\d*|mte\d*|ms\d*|mr|s\d*|sr|r|d|sp|sd\d*|cl|cd|cp|rem|sts|usfm|restore|lit|qa|i[a-z]*\d*|periph)$/;

function collapse(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/** Removes notes, alternate numbers and \w attributes before tokenizing. */
export function preprocess(usfm: string): string {
  let s = usfm.replace(/\r\n?/g, '\n');
  for (const tag of STRIPPED_SPANS) {
    // Non-greedy: these spans never nest within themselves.
    s = s.replace(new RegExp(`\\\\${tag}(?=[\\s*])[\\s\\S]*?\\\\${tag}\\*`, 'g'), '');
  }
  // Word-level attributes: \w grace|strong="G5485"\w*  ->  \w grace\w*
  s = s.replace(/\|[^\\|\n]*(?=\\\+?[a-z][a-z0-9]*\*)/g, '');
  return s;
}

const MARKER_RE = /\\(\+?)([a-z][a-z0-9]*(?:-[se])?)(\*?)/g;

export function parseUsfm(usfm: string): ParsedBook {
  const src = preprocess(usfm);
  const warnings: string[] = [];
  const book: ParsedBook = { id: '', name: '', chapters: [], warnings };
  const lineValues: Record<string, string> = {};

  let chapter: ParsedChapter | undefined;
  let verse: ParsedVerse | undefined;
  let buffer = '';
  /** Where text between markers goes: the current verse, a header field, or nowhere. */
  let sink: 'verse' | 'skip' | { field: string } = 'skip';
  const unknown = new Set<string>();

  const flushVerse = () => {
    if (verse) {
      verse.text = collapse(`${verse.text} ${buffer}`);
    }
    buffer = '';
  };

  const appendText = (text: string) => {
    if (sink === 'verse') {
      if (verse) buffer += text;
      else if (text.trim()) warnings.push(`text outside a verse dropped in chapter ${chapter?.chapter ?? 0}: "${collapse(text).slice(0, 40)}"`);
    } else if (sink !== 'skip') {
      lineValues[sink.field] = (lineValues[sink.field] ?? '') + text;
    }
  };

  let pos = 0;
  MARKER_RE.lastIndex = 0;
  for (let m = MARKER_RE.exec(src); m; m = MARKER_RE.exec(src)) {
    appendText(src.slice(pos, m.index));
    pos = MARKER_RE.lastIndex;
    const [, , name, closing] = m;
    if (closing) continue; // end of a character style: keep surrounding text
    // One whitespace character after an opening marker is a separator, not text.
    if (/\s/.test(src[pos] ?? '')) {
      pos += 1;
      MARKER_RE.lastIndex = pos;
    }

    if (name === 'c' || name === 'v') {
      const num = /^(\d+)([a-z]?)(?:-(\d+)[a-z]?)?\s?/.exec(src.slice(pos));
      if (!num) {
        warnings.push(`\\${name} without a number near offset ${m.index}`);
        continue;
      }
      pos += num[0].length;
      MARKER_RE.lastIndex = pos;
      const n = Number(num[1]);
      flushVerse();
      if (name === 'c') {
        chapter = { chapter: n, verses: [] };
        book.chapters.push(chapter);
        verse = undefined;
        sink = 'skip';
      } else {
        if (!chapter) {
          warnings.push(`verse ${n} before any chapter`);
          continue;
        }
        const last = chapter.verses[chapter.verses.length - 1];
        if (last && last.verse === n && num[2]) {
          verse = last; // \v 3b continues \v 3a
        } else {
          verse = { verse: n, text: '' };
          const end = num[3] ? Number(num[3]) : undefined;
          if (end !== undefined && end > n) verse.verse_end = end;
          chapter.verses.push(verse);
        }
        sink = 'verse';
      }
      continue;
    }

    if (VERSE_PARAGRAPHS.test(name)) {
      if (chapter) {
        buffer += ' ';
        sink = 'verse';
      }
      continue;
    }
    if (SKIPPED_PARAGRAPHS.test(name)) {
      flushVerse();
      sink = name === 'id' || name === 'h' || name === 'toc2' ? { field: name } : 'skip';
      if (sink !== 'skip') lineValues[name] = '';
      continue;
    }
    // Anything else is treated as an inline character style: drop the marker, keep the text.
    if (!/^(w|wj|add|nd|qs|qac|tl|bk|k|it|bd|bdit|em|sc|sup|no|pn|png|ord|sig|sls|dc|rb|wg|wh|wa|lik|liv\d*|litl|ndx|pro|jmp|fv|fl|fk|fq|fqa|ft|fr|xt|xo)$/.test(name)) {
      unknown.add(name);
    }
  }
  appendText(src.slice(pos));
  flushVerse();

  const idLine = collapse(lineValues.id ?? '');
  book.id = idLine.split(' ')[0]?.toUpperCase() ?? '';
  book.name = collapse(lineValues.toc2 ?? '') || collapse(lineValues.h ?? '') || book.id;
  if (!book.id) warnings.push('missing \\id');
  for (const u of unknown) warnings.push(`unknown marker \\${u} treated as inline`);
  // Some translations keep a verse number but move its text to a footnote
  // (e.g. WEB Acts 8:37). Such verses are omitted rather than kept empty.
  for (const ch of book.chapters) {
    ch.verses = ch.verses.filter((v) => {
      if (v.text) return true;
      warnings.push(`${book.id} ${ch.chapter}:${v.verse} has no text and was omitted`);
      return false;
    });
  }
  return book;
}
