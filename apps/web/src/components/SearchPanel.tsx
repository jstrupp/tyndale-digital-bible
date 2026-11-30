import { useMemo, useState } from 'react';
import { formatReference, searchVerses, type SearchResult, type TranslationFile } from '@tyndale/bible-data';

interface Props {
  file: TranslationFile;
  onSelect: (result: SearchResult) => void;
  onClose: () => void;
}

const LIMIT = 50;

export function SearchPanel({ file, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchVerses(file, query, LIMIT), [file, query]);
  const trimmed = query.trim();

  return (
    <section className="search-panel" aria-label="Search">
      <div className="search-row">
        <input
          type="search"
          autoFocus
          placeholder={`Search ${file.translation.abbreviation ?? file.translation.name}`}
          aria-label="Search text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
        />
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>
      {trimmed && (
        <p className="search-count" role="status">
          {results.length === 0
            ? 'No verses found.'
            : `${results.length}${results.length === LIMIT ? '+' : ''} verse${results.length === 1 ? '' : 's'} found`}
        </p>
      )}
      <ul className="search-results">
        {results.map((r) => (
          <li key={`${r.bookId}.${r.chapter}.${r.verse}`}>
            <button type="button" onClick={() => onSelect(r)}>
              <strong>{formatReference(r.bookName, r.chapter, r.verse)}</strong>
              <span>{r.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
