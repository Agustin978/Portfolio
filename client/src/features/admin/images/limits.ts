// The limits of the images, in one place: the checks and every text that names them read them from
// here. The server has its own, which it still enforces.
export const MAX_IMAGES = 12;
export const MAX_IMAGE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;
export const MAX_MEGAPIXELS = 16;
export const MAX_PIXELS = MAX_MEGAPIXELS * 1_000_000;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
