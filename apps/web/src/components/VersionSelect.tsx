import type { TranslationMeta } from '@tyndale/bible-data';

interface Props {
  label: string;
  translations: TranslationMeta[];
  value: string;
  onChange: (id: string) => void;
}

/** Version picker grouped by language. */
export function VersionSelect({ label, translations, value, onChange }: Props) {
  const groups = new Map<string, TranslationMeta[]>();
  for (const t of translations) {
    const lang = t.language_name ?? t.language;
    groups.set(lang, [...(groups.get(lang) ?? []), t]);
  }
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {[...groups.entries()].map(([lang, list]) => (
          <optgroup key={lang} label={lang}>
            {list.map((t) => (
              <option key={t.id} value={t.id}>
                {t.abbreviation ? `${t.abbreviation}: ${t.name}` : t.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
