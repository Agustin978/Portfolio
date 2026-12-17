import { z } from 'zod';
import { EMAIL_MAX } from '../forms/rules';
import { strings } from '../strings';

export { EMAIL_MAX };

// Same limits as loginBody and normalizedEmail on the server, which validates again. The password
// has no maxLength in its field: cutting what is pasted would change it without a word.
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
