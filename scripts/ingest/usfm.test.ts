import { describe, expect, it } from 'vitest';
import { parseUsfm, preprocess } from './usfm';

const verses = (usfm: string, chapter = 1) =>
  parseUsfm(usfm).chapters.find((c) => c.chapter === chapter)?.verses ?? [];

describe('parseUsfm: structure', () => {
  it('reads the book code, display name, chapters and verses', () => {
    const book = parseUsfm(String.raw`\id JHN Example text
\h John
\toc1 The Good News According to John
\toc2 John
\mt1 John
\c 1
\p
\v 1 In the beginning was the Word.
\v 2 The same was in the beginning with God.
\c 2
\p
\v 1 On the third day there was a wedding.`);
    expect(book.id).toBe('JHN');
    expect(book.name).toBe('John');
    expect(book.chapters.map((c) => c.chapter)).toEqual([1, 2]);
    expect(book.chapters[0].verses).toEqual([
      { verse: 1, text: 'In the beginning was the Word.' },
      { verse: 2, text: 'The same was in the beginning with God.' },
    ]);
    expect(book.warnings).toEqual([]);
  });

  it('falls back to \\h when there is no \\toc2', () => {
    expect(parseUsfm('\\id RUT\n\\h Ruth\n\\c 1\n\\p\n\\v 1 x').name).toBe('Ruth');
  });

  it('skips headings, titles, introductions and parallel-passage references', () => {
    expect(
      verses(String.raw`\id MRK
\imt Introduction
\ip This paragraph introduces the book.
\c 1
\s1 John the Baptizer prepares the way
\r (Matthew 3:1-12)
\p
\v 1 The beginning of the Good News.
\ms2 A major section
\s2 Another heading
\p
\v 2 As it is written.`),
    ).toEqual([
      { verse: 1, text: 'The beginning of the Good News.' },
      { verse: 2, text: 'As it is written.' },
    ]);
  });
});

describe('parseUsfm: notes and markup', () => {
  it('strips footnotes, including their nested character markers', () => {
    expect(
      verses(String.raw`\id GEN
\c 1
\p
\v 1 In the beginning, God\f + \fr 1:1 \ft The Hebrew word rendered “God” is \fq Elohim\fq*.\f* created the heavens.
\v 2 The earth was formless\fe + \fr 1:2 \ft endnote text\fe* and empty.`),
    ).toEqual([
      { verse: 1, text: 'In the beginning, God created the heavens.' },
      { verse: 2, text: 'The earth was formless and empty.' },
    ]);
  });

  it('strips cross references', () => {
    expect(
      verses(String.raw`\id JHN
\c 3
\p
\v 16 For God so loved the world,\x - \xo 3:16 \xt Romans 5:8\x* that he gave his only Son.`, 3),
    ).toEqual([{ verse: 16, text: 'For God so loved the world, that he gave his only Son.' }]);
  });

  it('keeps the words of \\w markup and drops Strong’s attributes', () => {
    expect(
      verses(String.raw`\id GEN
\c 1
\p
\v 1 \w In|strong="H7225"\w* \w the beginning|strong="H7225"\w* \w God|strong="H0430" x-morph="He,Ncmpa"\w* \w created|strong="H1254"\w*.`),
    ).toEqual([{ verse: 1, text: 'In the beginning God created.' }]);
  });

  it('keeps words of Jesus, supplied words, divine names and nested \\+w markers', () => {
    expect(
      verses(String.raw`\id JHN
\c 11
\p
\v 35 \wj \+w Jesus|strong="G2424"\+w* \+w wept|strong="G1145"\+w*.\wj*
\v 36 The \nd Lord\nd* \add is\add* near; \bk Psalms\bk* say \qs Selah\qs*.`, 11),
    ).toEqual([
      { verse: 35, text: 'Jesus wept.' },
      { verse: 36, text: 'The Lord is near; Psalms say Selah.' },
    ]);
  });

  it('removes published and alternate verse numbers', () => {
    expect(verses('\\id PSA\n\\c 3\n\\q1\n\\v 1 \\va 2\\va* \\vp 1a\\vp* Yahweh, how my adversaries have increased!', 3)).toEqual([
      { verse: 1, text: 'Yahweh, how my adversaries have increased!' },
    ]);
  });

  it('preprocess leaves no notes or attributes behind', () => {
    const out = preprocess('a\\f + \\ft note\\f* b \\w c|strong="H1"\\w* d\\x - \\xt ref\\x*');
    expect(out).toBe('a b \\w c\\w* d');
  });
});

describe('parseUsfm: verse numbering', () => {
  it('turns verse bridges into one verse with verse_end', () => {
    expect(
      verses(String.raw`\id ACT
\c 19
\p
\v 39 But if you seek anything else, it will be settled.
\v 40-41 For indeed we are in danger. When he had said this, he dismissed the assembly.`, 19),
    ).toEqual([
      { verse: 39, text: 'But if you seek anything else, it will be settled.' },
      { verse: 40, verse_end: 41, text: 'For indeed we are in danger. When he had said this, he dismissed the assembly.' },
    ]);
  });

  it('merges lettered verse segments', () => {
    expect(verses('\\id PSA\n\\c 1\n\\q1\n\\v 3a He will be like a tree\n\\q2\n\\v 3b planted by the streams.')).toEqual([
      { verse: 3, text: 'He will be like a tree planted by the streams.' },
    ]);
  });

  it('omits verses left empty and warns about them', () => {
    const book = parseUsfm(String.raw`\id LUK
\c 17
\p
\v 35 Two will be grinding grain together.
\v 36 \f + \fr 17:36 \ft Some manuscripts add this verse.\f*
\v 37 They, answering, asked him, “Where, Lord?”`);
    expect(book.chapters[0].verses.map((v) => v.verse)).toEqual([35, 37]);
    expect(book.warnings.join('\n')).toMatch(/17:36/);
  });
});

describe('parseUsfm: poetry', () => {
  it('joins poetry lines and stanza breaks into the verse text and skips Psalm titles', () => {
    expect(
      verses(String.raw`\id PSA
\c 23
\d A Psalm by David.
\q1
\v 1 Yahweh is my shepherd;
\q2 I shall lack nothing.
\b
\q1
\v 2 He makes me lie down in green pastures.
\qs Selah.\qs*`, 23),
    ).toEqual([
      { verse: 1, text: 'Yahweh is my shepherd; I shall lack nothing.' },
      { verse: 2, text: 'He makes me lie down in green pastures. Selah.' },
    ]);
  });

  it('skips speaker labels in the Song of Songs', () => {
    expect(verses('\\id SNG\n\\c 1\n\\sp Beloved\n\\q1\n\\v 2 Let him kiss me\n\\sp Lover\n\\q1 with the kisses of his mouth;')).toEqual([
      { verse: 2, text: 'Let him kiss me with the kisses of his mouth;' },
    ]);
  });
});
