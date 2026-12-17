import { useId, type HTMLAttributes } from 'react';
import type { FieldValues, Path } from 'react-hook-form';
import { strings } from '../strings';
import { FormField } from '../ui/FormField';
import { inputClassName } from '../ui/styles';
import { SORT_ORDER_MAX_LENGTH } from './rules';
import type { AdminFormState } from './useAdminForm';

interface FieldProps<Fields extends FieldValues> {
  form: AdminFormState<Fields>;
  name: Path<Fields>;
  hint?: string;
}

interface TextFieldProps<Fields extends FieldValues> extends FieldProps<Fields> {
  // The limit of the text, always the same constant as the field's rule: it is the maxLength of
  // the control, and it shows the counter unless counter is false.
  max?: number;
  counter?: boolean;
  required?: boolean;
  // Makes it a textarea with that many rows.
  rows?: number;
  type?: 'text' | 'email' | 'url' | 'date';
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  // Offered while typing. Any other value can still be typed.
  suggestions?: readonly string[];
  // For slugs, URLs and the like, where corrections only get in the way.
  technical?: boolean;
  // The value can be read and copied, but not changed.
  readOnly?: boolean;
}

export function TextField<Fields extends FieldValues>({
  form,
  name,
  hint,
  max,
  counter = true,
  required = false,
  rows,
  type = 'text',
  inputMode,
  suggestions,
  technical = false,
  readOnly = false,
}: TextFieldProps<Fields>) {
  const listId = useId();
  const value = String(form.watch(name) ?? '');
  // Without the spaces around it, which are not saved and do not count towards the limit.
  const length = value.trim().length;

  return (
    <FormField
      id={form.fieldId(name)}
      label={form.labelOf(name)}
      error={form.errorOf(name)}
      hint={hint}
      required={required}
      counter={max === undefined || !counter ? undefined : { length, max }}
      // What the browser stops at counts every character, spaces included.
      limit={max === undefined ? undefined : { reached: value.length >= max, max }}
    >
      {(a11y) =>
        rows ? (
          <textarea
            rows={rows}
            maxLength={max}
            className={`${inputClassName} resize-y py-3 leading-normal`}
            {...a11y}
            {...form.register(name)}
          />
        ) : (
          <>
            <input
              type={type}
              inputMode={inputMode}
              list={suggestions && listId}
              autoComplete="off"
              readOnly={readOnly}
              maxLength={max}
              {...(technical ? { spellCheck: false, autoCapitalize: 'none' } : {})}
              className={`${inputClassName} read-only:bg-subtle`}
              {...a11y}
              {...form.register(name)}
            />
            {suggestions && (
              <datalist id={listId}>
                {suggestions.map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            )}
          </>
        )
      }
    </FormField>
  );
}

interface SelectFieldProps<Fields extends FieldValues> extends FieldProps<Fields> {
  options: readonly { value: string; label: string }[];
}

export function SelectField<Fields extends FieldValues>({
  form,
  name,
  hint,
  options,
}: SelectFieldProps<Fields>) {
  return (
    <FormField
      id={form.fieldId(name)}
      label={form.labelOf(name)}
      error={form.errorOf(name)}
      hint={hint}
      required
    >
      {(a11y) => (
        <select className={inputClassName} {...a11y} {...form.register(name)}>
          {options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  );
}

// The label goes beside the box, and both respond to the click.
export function CheckboxField<Fields extends FieldValues>({
  form,
  name,
  hint,
}: FieldProps<Fields>) {
  const id = form.fieldId(name);
  const error = form.errorOf(name);
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-medium">
        <input
          type="checkbox"
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="size-5 shrink-0 accent-fg"
          {...form.register(name)}
        />
        {form.labelOf(name)}
      </label>
      {hint && (
        <p id={`${id}-hint`} lang="es" className="m-0 text-sm leading-normal text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} lang="es" className="m-0 text-sm leading-normal text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function SortOrderField<Fields extends FieldValues & { sortOrder: string }>({
  form,
}: {
  form: AdminFormState<Fields>;
}) {
  return (
    <TextField
      form={form}
      name={'sortOrder' as Path<Fields>}
      inputMode="numeric"
      max={SORT_ORDER_MAX_LENGTH}
      // A counter for eight digits would only add noise.
      counter={false}
      hint={strings.fields.sortOrderHint}
      required
      technical
    />
  );
}
