import { useEffect, useRef } from 'react';
import type { Chapter, TranslationMeta } from '@tyndale/bible-data';

interface Props {
  translation: TranslationMeta;
  bookName: string;
  chapterNumber: number;
  /** Chapter text; undefined while loading or when the translation lacks it. */
  chapter: Chapter | undefined;
  loading?: boolean;
  highlightVerse?: number;
}

export function ChapterView({ translation, bookName, chapterNumber, chapter, loading, highlightVerse }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!highlightVerse || !chapter) return;
    const el = ref.current?.querySelector<HTMLElement>(`[data-verse="${highlightVerse}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [highlightVerse, chapter]);

  const label = translation.abbreviation ?? translation.name;
  return (
    <article
      ref={ref}
      className="chapter"
      lang={translation.language}
      aria-label={`${bookName} ${chapterNumber}, ${translation.name}`}
      aria-busy={loading || undefined}
    >
      <header className="chapter-header">
        <h2>
          {bookName} {chapterNumber}
        </h2>
        <span className="version-tag" title={translation.name}>
          {label}
        </span>
      </header>
      {chapter ? (
        <p className="verses">
          {chapter.verses.map((v) => {
            const on = highlightVerse !== undefined && highlightVerse >= v.verse && highlightVerse <= (v.verse_end ?? v.verse);
            return (
              <span key={v.verse} data-verse={v.verse} className={on ? 'verse highlighted' : 'verse'}>
                <sup className="verse-num">{v.verse_end ? `${v.verse}-${v.verse_end}` : v.verse}</sup>
                {v.text}{' '}
              </span>
            );
          })}
        </p>
      ) : loading ? (
        <p className="loading" role="status">
          Loading…
        </p>
      ) : (
        <p className="empty">
          {bookName} {chapterNumber} is not available in {translation.name}.
        </p>
      )}
    </article>
  );
}
