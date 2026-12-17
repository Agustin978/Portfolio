import { z } from 'zod';
import { parseIsoDate } from '../../../lib/dates';
import { strings } from '../strings';

// Mirror of server/src/shared/validation/fields.ts, with our texts. It is only there to help while
// filling in a form: the server has the last word. Keep both files in step.
export const SLUG_MAX = 80;
export const URL_MAX = 2048;
export const EMAIL_MAX = 254;
export const SORT_ORDER_LIMIT = 1_000_000;
// Characters of the longest valid order, "-1000000".
export const SORT_ORDER_MAX_LENGTH = String(-SORT_ORDER_LIMIT).length;

const text = (max: number) => z.string().trim().max(max, strings.form.tooLong(max));
const emptyToNull = (value: string) => (value === '' ? null : value);

const isHttpUrl = (value: string) => z.url({ protocol: /^https?$/ }).safeParse(value).success;
const isEmail = (value: string) => z.email().safeParse(value).success;

export const requiredText = (max: number) =>
  z.string().trim().min(1, strings.form.required).max(max, strings.form.tooLong(max));

// An empty field clears the column.
export const optionalText = (max: number) => text(max).transform(emptyToNull);

export const slugRule = requiredText(SLUG_MAX).regex(
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  strings.form.slug,
);

export const urlRule = requiredText(URL_MAX).refine(isHttpUrl, strings.form.url);

// refine, not a union with "": a union would replace our text with a generic one.
export const optionalUrlOf = (max: number) =>
  text(max)
    .refine((value) => value === '' || isHttpUrl(value), strings.form.url)
    .transform(emptyToNull);

export const optionalUrl = optionalUrlOf(URL_MAX);

// YYYY-MM-DD, as date inputs give it and the server stores it.
export const optionalDate = z
  .string()
  .refine((value) => value === '' || parseIsoDate(value) !== null, strings.form.date)
  .transform(emptyToNull);

export const requiredDate = z
  .string()
  .min(1, strings.form.required)
  .refine((value) => value === '' || parseIsoDate(value) !== null, strings.form.date);

// Lowercase, as the server stores it. Otherwise a capital letter would look like a change.
export const optionalEmail = text(EMAIL_MAX)
  .toLowerCase()
  .refine((value) => value === '' || isEmail(value), strings.form.email)
  .transform(emptyToNull);

// Typed as text: a number input changes by accident when scrolling over it.
export const sortOrderRule = z
  .string()
  .trim()
  .min(1, strings.form.required)
  .regex(/^-?\d+$/, strings.form.integer)
  .refine(
    (value) => Math.abs(Number(value)) <= SORT_ORDER_LIMIT,
    strings.form.integerRange(-SORT_ORDER_LIMIT, SORT_ORDER_LIMIT),
  )
  .transform(Number);

// The server accepts up to this many technologies (idListSchema).
export const TECHNOLOGIES_MAX = 100;

// The ids have no order of their own. Always sorting them keeps the order in which they were
// ticked, or came from the server, from looking like a change.
export const sortIds = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);

// Not z.array: zod puts its code in the chunk that the public contact form shares with the panel,
// about 5 kB the site would download for nothing. The panel builds this value itself, always as a
// list of ids; the server checks it in full.
export const technologyIdsRule = z.custom<number[]>(
  (ids) => Array.isArray(ids) && ids.length <= TECHNOLOGIES_MAX,
  strings.form.tooManyTechnologies(TECHNOLOGIES_MAX),
);
