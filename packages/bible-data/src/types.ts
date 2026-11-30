/** Metadata for one translation. Mirrors schemas/translation.schema.json. */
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
  audio_available: boolean;
  /** True when the file only contains a small sample of the translation. */
  sample?: boolean;
}

export interface Verse {
  verse: number;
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

/** A complete translation file as stored in packages/bible-data/translations. */
export interface TranslationFile {
  $schema?: string;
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
