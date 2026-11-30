import { errorKind } from '../../lib/apiErrors';
import { ApiError } from '../../services/apiClient';
import { strings } from './strings';

// Codes that mean the same on every screen. Each screen adds the ones of its own resource. The
// server's message is never shown.
const BY_CODE: Record<string, string> = {
  UNAUTHENTICATED: strings.errors.unauthenticated,
  FORBIDDEN_ORIGIN: strings.errors.forbiddenOrigin,
  INVALID_BODY: strings.errors.invalidBody,
};

const BY_KIND: Record<ReturnType<typeof errorKind>, string> = {
  network: strings.errors.network,
  timeout: strings.errors.timeout,
  server: strings.errors.server,
  invalid: strings.errors.invalid,
  notFound: strings.errors.notFound,
  rateLimited: strings.login.tooManyAttempts,
  generic: strings.errors.generic,
};

export const adminErrorMessage = (error: unknown) =>
  (error instanceof ApiError ? BY_CODE[error.code] : undefined) ?? BY_KIND[errorKind(error)];

// Both failures are a 401: only the code tells a wrong password from an expired session. The text
// never says which of the two fields is wrong.
export const loginErrorMessage = (error: unknown) =>
  error instanceof ApiError && error.code === 'INVALID_CREDENTIALS'
    ? strings.login.invalidCredentials
    : adminErrorMessage(error);
