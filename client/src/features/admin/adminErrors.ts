import { errorKind } from '../../lib/apiErrors';
import { ApiError } from '../../services/apiClient';
import { strings } from './strings';

// Codes that mean the same on every screen. Each screen adds the ones of its own resource. The
// server's message is never shown.
const BY_CODE: Record<string, string> = {
  UNAUTHENTICATED: strings.errors.unauthenticated,
  FORBIDDEN_ORIGIN: strings.errors.forbiddenOrigin,
  INVALID_BODY: strings.errors.invalidBody,
  PROJECT_NOT_FOUND: strings.errors.projectNotFound,
  PROJECT_ALREADY_DEACTIVATED: strings.errors.projectDeactivated,
  PROJECT_NOT_DEACTIVATED: strings.errors.projectActive,
  MISSING_COVER: strings.projects.missingCover,
  // Only when the server does not name any field the form has.
  INCOMPLETE_TRANSLATION: strings.projects.missingUnknown,
  EXPERIENCE_NOT_FOUND: strings.errors.experienceNotFound,
  EXPERIENCE_ALREADY_DEACTIVATED: strings.errors.experienceDeactivated,
  EXPERIENCE_NOT_DEACTIVATED: strings.errors.experienceActive,
  CATEGORY_NOT_FOUND: strings.errors.categoryNotFound,
  TECHNOLOGY_NOT_FOUND: strings.errors.technologyNotFound,
  SOCIAL_LINK_NOT_FOUND: strings.errors.socialLinkNotFound,
  CONTACT_MESSAGE_NOT_FOUND: strings.errors.messageNotFound,
  IMAGE_NOT_FOUND: strings.errors.imageNotFound,
  COVER_REQUIRED: strings.errors.coverRequired,
  CANNOT_UNSET_COVER: strings.errors.cannotUnsetCover,
  COVER_CONFLICT: strings.errors.coverConflict,
  IMAGE_LIMIT_REACHED: strings.errors.imageLimit,
  IMAGE_TOO_LARGE: strings.errors.imageTooLarge,
  UNSUPPORTED_IMAGE: strings.errors.unsupportedImage,
  IMAGE_UPLOAD_FAILED: strings.errors.imageUploadFailed,
  STORAGE_NOT_CONFIGURED: strings.errors.storageNotConfigured,
  INVALID_IMAGE_ORDER: strings.images.orderChanged,
  PROFILE_NOT_FOUND: strings.errors.profileNotFound,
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

// The record itself no longer exists, as opposed to a wrong URL (plain NOT_FOUND).
export const isGone = (error: unknown) =>
  error instanceof ApiError && error.status === 404 && error.code.endsWith('_NOT_FOUND');

export const hasCode = (error: unknown, ...codes: string[]) =>
  error instanceof ApiError && codes.includes(error.code);

// The record is already in the state that was asked for: what is on screen is out of date.
export const isOutdated = (error: unknown) =>
  hasCode(
    error,
    'PROJECT_ALREADY_DEACTIVATED',
    'PROJECT_NOT_DEACTIVATED',
    'EXPERIENCE_ALREADY_DEACTIVATED',
    'EXPERIENCE_NOT_DEACTIVATED',
  );

// The fields that are missing to publish, or null if the error is about something else.
export function missingToPublish(error: unknown): string[] | null {
  if (!hasCode(error, 'INCOMPLETE_TRANSLATION')) return null;
  const { missing } = errorDetails(error);
  return Array.isArray(missing) ? missing.filter((name) => typeof name === 'string') : [];
}

const REFERENCES: Record<string, string> = {
  categoryId: strings.errors.categoryGone,
  technologyIds: strings.errors.technologiesGone,
};

// The server errors that belong to a field, by field name. "details" only says which fields
// failed: the texts are always ours.
export function serverFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const details = errorDetails(error);
  switch (error.code) {
    case 'SLUG_TAKEN':
      return {
        slug:
          details.deactivated === true
            ? strings.errors.slugTakenDeactivated
            : strings.errors.slugTaken,
      };
    case 'SLUG_LOCKED':
      return { slug: strings.projects.slugRestored };
    case 'PLATFORM_TAKEN':
      return { platform: strings.errors.platformTaken };
    case 'INVALID_REFERENCE':
      return Object.fromEntries(
        Object.entries(REFERENCES).filter(([field]) => Object.hasOwn(details, field)),
      );
    case 'VALIDATION_ERROR':
      return Object.fromEntries(
        Object.keys(details).map((field) => [field, strings.form.rejected]),
      );
    default:
      return {};
  }
}

// "details" can be anything, or null. This is always safe to read from.
export function errorDetails(error: unknown): Record<string, unknown> {
  const details = error instanceof ApiError ? error.details : null;
  return typeof details === 'object' && details !== null
    ? (details as Record<string, unknown>)
    : {};
}

// Both failures are a 401: only the code tells a wrong password from an expired session. The text
// never says which of the two fields is wrong.
export const loginErrorMessage = (error: unknown) =>
  error instanceof ApiError && error.code === 'INVALID_CREDENTIALS'
    ? strings.login.invalidCredentials
    : adminErrorMessage(error);
