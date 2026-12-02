import { SLUG_MAX } from './rules';

// "Gestión de año nuevo" becomes "gestion-de-ano-nuevo". Empty when there is nothing to use.
export const slugify = (text: string) =>
  text
    // Splits each letter from its accent, and drops the accent.
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, SLUG_MAX)
    // Also the one that cutting it short can leave at the end.
    .replace(/-$/, '');
