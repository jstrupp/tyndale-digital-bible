import { useEffect, useRef } from 'react';
import { getChapter, type TranslationFile } from '@tyndale/bible-data';

interface Props {
  file: TranslationFile;
  bookId: string;
  bookName: string;
  chapter: number;
  highlightVerse?: number;
}

export function ChapterView({ file, bookId, bookName, chapter, highlightVerse }: Props) {
  const ch = getChapter(file, bookId, chapter);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!highlightVerse) return;
    const el = ref.current?.querySelector<HTMLElement>(`[data-verse="${highlightVerse}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [highlightVerse, bookId, chapter]);

  const label = file.translation.abbreviation ?? file.translation.name;
  return (
    <article
      ref={ref}
      className="chapter"
      lang={file.translation.language}
      aria-label={`${bookName} ${chapter}, ${file.translation.name}`}
    >
      <header className="chapter-header">
        <h2>
          {bookName} {chapter}
        </h2>
        <span className="version-tag" title={file.translation.name}>
          {label}
        </span>
      </header>
      {ch ? (
        <p className="verses">
          {ch.verses.map((v) => (
            <span
              key={v.verse}
              data-verse={v.verse}
              className={v.verse === highlightVerse ? 'verse highlighted' : 'verse'}
            >
              <sup className="verse-num">{v.verse}</sup>
              {v.text}{' '}
            </span>
          ))}
        </p>
      ) : (
        <p className="empty">
          {bookName} {chapter} is not available in {file.translation.name}.
        </p>
      )}
    </article>
  );
}
