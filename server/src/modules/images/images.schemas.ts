import { z } from 'zod';
import {
  atLeastOneField,
  atLeastOneFieldMessage,
  nullableText,
  positiveIdSchema,
  sortOrderSchema,
} from '../../shared/validation/fields.js';

const ALT_MAX = 300;

// multipart fields arrive as strings: an empty one means "no alt text", same as null.
const altShape = {
  altEs: nullableText(ALT_MAX),
  altEn: nullableText(ALT_MAX),
};

export const uploadImageBody = z.strictObject(altShape).partial();

export const updateProjectImageBody = z
  .strictObject({ ...altShape, sortOrder: sortOrderSchema, isCover: z.boolean() })
  .partial()
  .refine(atLeastOneField, atLeastOneFieldMessage);

// Experiences have no cover, so isCover is an unknown key there and strictObject rejects it.
export const updateExperienceImageBody = z
  .strictObject({ ...altShape, sortOrder: sortOrderSchema })
  .partial()
  .refine(atLeastOneField, atLeastOneFieldMessage);

// Not the shared idListSchema: that one drops repeated ids, and here a repeat must be rejected.
// Whether the ids match the owner's images is checked by the service, under the lock.
export const reorderImagesBody = z.strictObject({ imageIds: z.array(positiveIdSchema) });

export type UploadImageInput = z.output<typeof uploadImageBody>;
export type UpdateImageInput = z.output<typeof updateProjectImageBody>;
