import type { ReactNode } from 'react';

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
  counter?: { length: number; max: number };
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
      {error && (
        <p id={errorId} lang="es" className="m-0 text-sm leading-normal text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
