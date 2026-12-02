import type { ReactNode } from 'react';
import { strings } from '../strings';

interface FieldGroupProps {
  legend: string;
  // Language of the labels and the content, when it is not Spanish.
  lang?: 'en';
  // Shown next to the legend, always in Spanish.
  note?: string;
  children: ReactNode;
}

export function FieldGroup({ legend, lang, note, children }: FieldGroupProps) {
  return (
    <fieldset
      lang={lang}
      className="m-0 flex min-w-0 flex-col gap-5 rounded-card border border-border bg-surface p-5"
    >
      {/* Floating takes the legend off the border, so it lines up and spaces like the fields. */}
      <legend className="float-left w-full p-0 text-lg font-semibold">
        {legend}
        {note && (
          <>
            {' '}
            <span
              lang="es"
              className="ml-2 rounded-pill bg-warning-soft px-3 py-1 text-sm font-medium text-warning"
            >
              {note}
            </span>
          </>
        )}
      </legend>
      {children}
    </fieldset>
  );
}

interface BilingualFieldsProps {
  // Next to the title of each block, such as "Incompleto".
  noteOf?: (language: 'Es' | 'En') => string | undefined;
  // The fields of one language. They are drawn twice, with the suffix of each one's names.
  children: (language: 'Es' | 'En') => ReactNode;
}

// The two blocks of every bilingual form: side by side from 1024 px, stacked below that. The
// English one says so (lang="en"), so a screen reader pronounces its labels and content in English.
export function BilingualFields({ noteOf, children }: BilingualFieldsProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <FieldGroup legend={strings.form.spanish} note={noteOf?.('Es')}>
        {children('Es')}
      </FieldGroup>
      <FieldGroup legend={strings.form.english} lang="en" note={noteOf?.('En')}>
        {children('En')}
      </FieldGroup>
    </div>
  );
}
