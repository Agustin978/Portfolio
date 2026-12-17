import type { ReactNode } from 'react';
import { strings } from '../strings';

export interface FieldA11y {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
  'aria-required'?: true;
}

interface FormFieldProps {
  // The id of the control. ErrorSummary links to it.
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  // Shown as "n/max", and read with the field (aria-describedby), never on each key.
  counter?: { length: number; max: number };
  // The control has reached its maxLength: the browser cuts what is typed or pasted beyond it
  // without a word, so this says it once, politely.
  limit?: { reached: boolean; max: number };
  // Receives what ties the control to its label, hint, counter and error.
  children: (a11y: FieldA11y) => ReactNode;
}

// The label is always visible, never just a placeholder. Hints and errors are always in Spanish,
// even inside a block in another language, so they say so.
export function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  counter,
  limit,
  children,
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const counterId = `${id}-counter`;
  // The error goes first, so it is the first thing a screen reader says about the field.
  const describedBy = [error && errorId, hint && hintId, counter && counterId]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(required ? { 'aria-required': true as const } : {}),
      })}
      {hint && (
        <p id={hintId} lang="es" className="m-0 text-sm leading-normal text-muted">
          {hint}
        </p>
      )}
      {counter && (
        <p id={counterId} className="m-0 font-mono text-[13px] text-muted">
          {counter.length}/{counter.max}
        </p>
      )}
      {limit && (
        // Always in the page, empty until the limit is reached: a live region that appears with its
        // text already inside is not announced. While empty it takes no room (sr-only), but stays
        // in the accessibility tree.
        <p
          role="status"
          aria-atomic="true"
          lang="es"
          className="m-0 text-sm leading-normal text-muted empty:sr-only"
        >
          {limit.reached ? strings.form.maxReached(limit.max) : ''}
        </p>
      )}
      {error && (
        <p id={errorId} lang="es" className="m-0 text-sm leading-normal text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
