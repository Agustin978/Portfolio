import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type Resolver,
  type UseFormRegister,
  type UseFormReset,
  type UseFormSetValue,
  type UseFormWatch,
} from 'react-hook-form';
import type { z } from 'zod';
import { isGone, serverFieldErrors } from '../adminErrors';

interface AdminFormOptions<Fields extends FieldValues, Values extends FieldValues> {
  schema: z.ZodType<Values, Fields>;
  // Every field, in the order of the form: the error summary follows it.
  labels: Record<keyof Fields & string, string>;
  defaultValues: Fields;
  // Receives the validated values. It rejects if saving fails.
  save: (values: Values) => Promise<void>;
  // The record no longer exists, so there is nothing left to save.
  onGone?: (error: unknown) => void;
}

export interface AdminFormState<Fields extends FieldValues> {
  fieldId: (name: string) => string;
  labelOf: (name: string) => string;
  errorOf: (name: string) => string | undefined;
  register: UseFormRegister<Fields>;
  watch: UseFormWatch<Fields>;
  reset: UseFormReset<Fields>;
  setValue: UseFormSetValue<Fields>;
  submit: (event?: FormEvent) => void;
  submitButton: RefObject<HTMLButtonElement | null>;
  // What ErrorSummary needs.
  summary: { id: string; message?: string }[];
  attempt: number;
  sending: boolean;
  dirty: boolean;
  // A failure that does not belong to any field.
  failure: unknown;
}

// A date input with only part of the date says it is empty, and saving that would clear the date.
// This gives it a value that is not a date, so the schema rejects it.
function withUnfinishedDates<Fields extends FieldValues>(values: Fields, fields: object): Fields {
  const unfinished = Object.entries(fields as Record<string, { ref?: unknown } | undefined>)
    .filter(([, field]) => {
      const input = field?.ref;
      return input instanceof HTMLInputElement && input.type === 'date' && input.validity.badInput;
    })
    .map(([name]) => [name, 'unfinished']);
  return { ...values, ...Object.fromEntries(unfinished) };
}

// How every form of the panel behaves; AdminForm draws it. While it saves, the focus waits on the
// button and the fields are locked, so nothing typed in the meantime can be lost.
export function useAdminForm<Fields extends FieldValues, Values extends FieldValues>({
  schema,
  labels,
  defaultValues,
  save,
  onGone,
}: AdminFormOptions<Fields, Values>): AdminFormState<Fields> {
  const ids = useId();
  const busy = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  // The resolver's types cannot follow a generic schema. The options above already tie the schema
  // to Fields and Values.
  const resolve = zodResolver(schema as never) as unknown as Resolver<Fields, unknown, Values>;

  const {
    register,
    watch,
    reset,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isDirty, submitCount },
  } = useForm<Fields, unknown, Values>({
    resolver: (values, context, options) =>
      resolve(withUnfinishedDates(values, options.fields), context, options),
    mode: 'onTouched',
    // The focus goes to the summary, which links to each field.
    shouldFocusError: false,
    defaultValues: defaultValues as DefaultValues<Fields>,
  });

  const names = Object.keys(labels) as (keyof Fields & string)[];
  const fieldId = (name: string) => `${ids}-${name}`;
  const labelOf = (name: string) => labels[name as keyof Fields & string];
  const errorOf = (name: string) => {
    const message = (errors as Record<string, { message?: unknown } | undefined>)[name]?.message;
    return typeof message === 'string' ? message : undefined;
  };

  const run = handleSubmit(async (values) => {
    // A ref, because two quick clicks can both get here before a re-render. And not isSubmitting:
    // dropping the second click would turn it off with the first request still on its way.
    if (busy.current) return;
    busy.current = true;
    // Before locking the fields: one that had the focus would lose it.
    submitButton.current?.focus();
    setSending(true);
    setFailure(null);
    try {
      await save(values);
    } catch (error) {
      const fields = Object.entries(serverFieldErrors(error));
      const known = fields.filter(([name]) => Object.hasOwn(labels, name));
      for (const [name, message] of known) {
        setError(name as Path<Fields>, { type: 'server', message });
      }
      if (onGone && isGone(error)) onGone(error);
      // Something the form has no field for: say it, or it would fail in silence.
      else if (known.length === 0 || known.length < fields.length) setFailure(error);
    } finally {
      busy.current = false;
      setSending(false);
    }
  });

  return {
    fieldId,
    labelOf,
    errorOf,
    register,
    watch,
    reset,
    setValue,
    submit: (event) => {
      event?.preventDefault();
      void run();
    },
    submitButton,
    // With the label, so it is clear on its own: "Completá este campo" could be any of them.
    summary: names.map((name) => {
      const message = errorOf(name);
      return { id: fieldId(name), message: message && `${labels[name]}: ${message}` };
    }),
    attempt: submitCount,
    sending,
    dirty: isDirty,
    failure,
  };
}
