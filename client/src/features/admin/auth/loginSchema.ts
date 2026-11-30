import { z } from 'zod';
import { strings } from '../strings';

// Same limits as loginBody and normalizedEmail on the server, which validates again.
export const EMAIL_MAX = 254;
export const PASSWORD_MAX = 256;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, strings.login.emailRequired)
    .max(EMAIL_MAX, strings.login.emailInvalid)
    .pipe(z.email(strings.login.emailInvalid)),
  // Not trimmed: a space can be part of a password.
  password: z
    .string()
    .min(1, strings.login.passwordRequired)
    .max(PASSWORD_MAX, strings.login.passwordTooLong),
});

export type LoginFields = z.input<typeof loginSchema>;
