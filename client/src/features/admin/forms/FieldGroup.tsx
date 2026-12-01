import type { ReactNode } from 'react';
import { strings } from '../strings';

interface FieldGroupProps {
  legend: string;
  // Language of the labels and the content, when it is not Spanish.
  lang?: 'en';
  children: ReactNode;
}

export function FieldGroup({ legend, lang, children }: FieldGroupProps) {
  return (
    <fieldset
      lang={lang}
      className="m-0 flex min-w-0 flex-col gap-5 rounded-card border border-border bg-surface p-5"
    >
      {/* Floating takes the legend off the border, so it lines up and spaces like the fields. */}
      <legend className="float-left w-full p-0 text-lg font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

interface BilingualFieldsProps {
  // The fields of one language. They are drawn twice, with the suffix of each one's names.
  children: (language: 'Es' | 'En') => ReactNode;
}

// The two blocks of every bilingual form: side by side from 1024 px, stacked below that. The
// English one says so (lang="en"), so a screen reader pronounces its labels and content in English.
export function BilingualFields({ children }: BilingualFieldsProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <FieldGroup legend={strings.form.spanish}>{children('Es')}</FieldGroup>
      <FieldGroup legend={strings.form.english} lang="en">
        {children('En')}
      </FieldGroup>
    </div>
  );
}
