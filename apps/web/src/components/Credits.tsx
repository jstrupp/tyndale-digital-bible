import type { TranslationMeta } from '@tyndale/bible-data';

interface Props {
  translations: TranslationMeta[];
  onClose: () => void;
}

/** Shows license and attribution for every bundled translation. */
export function Credits({ translations, onClose }: Props) {
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="credits-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2 id="credits-title">Credits and licenses</h2>
        <ul className="credits">
          {translations.map((t) => (
            <li key={t.id}>
              <strong>{t.name}</strong>
              {t.sample && <span className="badge">sample</span>}
              {t.complete && <span className="badge">complete</span>}
              <div>
                License:{' '}
                <a href={t.license_url} target="_blank" rel="noreferrer">
                  {t.license}
                </a>
              </div>
              <div>{t.attribution}</div>
              <div>Audio: {t.audio_available ? 'available' : 'unavailable'}</div>
            </li>
          ))}
        </ul>
        <p className="muted">
          Tyndale Digital Bible is an independent open-source project. It is not affiliated with any other Bible
          app or publisher.
        </p>
        <button type="button" autoFocus onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}
