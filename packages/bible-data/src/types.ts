/** Metadata for one translation. Mirrors the `translation` block of schemas/translation-manifest.schema.json. */
export interface TranslationMeta {
  id: string;
  /** BCP 47 language tag, e.g. "en", "es", "pt-BR". */
  language: string;
  language_name?: string;
  name: string;
  abbreviation?: string;
  license: string;
  license_url: string;
  attribution: string;
  source_url?: string;
  /** Registry entry (packages/bible-data/sources/<id>.json) this was generated from. */
  source_id?: string;
  source_sha256?: string;
  audio_available: boolean;
  /** True when the translation claims the full 66-book Protestant canon. */
  complete?: boolean;
  /** True when only a small sample of the translation is included. */
  sample?: boolean;
}

export interface Verse {
  verse: number;
  /** Last verse of a verse bridge, e.g. 18-19 is verse 18 with verse_end 19. */
  verse_end?: number;
  text: string;
}

export interface Chapter {
  chapter: number;
  verses: Verse[];
}

export interface Book {
  /** USFM book code, e.g. "JHN". */
  id: string;
  name: string;
  chapters: Chapter[];
}

/** translations/<id>/<BOOK>.json. Mirrors schemas/book.schema.json. */
export interface BookFile extends Book {
  $schema?: string;
  translation_id: string;
}

/** One entry of a manifest's book list. */
export interface ManifestBook {
  id: string;
  name: string;
  /** File name of the book inside the translation folder, e.g. "GEN.json". */
  file: string;
  /** Number of chapters in the book file. */
  chapters: number;
  /** Highest verse number of each chapter, in order. */
  verses: number[];
}

/** translations/<id>/manifest.json. Mirrors schemas/translation-manifest.schema.json. */
export interface TranslationManifest {
  $schema?: string;
  translation: TranslationMeta;
  books: ManifestBook[];
}

/**
 * A translation with some or all of its books loaded in memory. Used by
 * search and chapter lookup; the on-disk format is a manifest plus book files.
 */
export interface TranslationFile {
  translation: TranslationMeta;
  books: Book[];
}

export interface ChapterRef {
  bookId: string;
  chapter: number;
}

export interface SearchResult {
  translationId: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}
