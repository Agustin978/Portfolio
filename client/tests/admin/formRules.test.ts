import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { adminErrorMessage, isGone, serverFieldErrors } from '../../src/features/admin/adminErrors';
import { categorySchema } from '../../src/features/admin/catalog/CategoriesPage';
import { PROFILE_LIMITS, profileSchema } from '../../src/features/admin/catalog/ProfilePage';
import {
  KNOWN_PLATFORMS,
  socialLinkSchema,
} from '../../src/features/admin/catalog/SocialLinksPage';
import { technologySchema } from '../../src/features/admin/catalog/TechnologiesPage';
import { changedFields } from '../../src/features/admin/forms/saveChanges';
import { slugify } from '../../src/features/admin/forms/slugify';
import { projectSchema, toProjectFields } from '../../src/features/admin/projects/projectFields';
import { strings } from '../../src/features/admin/strings';
import es from '../../src/i18n/es.json';
import { ApiError } from '../../src/services/apiClient';
import { SKILL_GROUPS } from '../../src/services/admin/technologies.service';

const REQUIRED = 'Completá este campo.';
const SLUG = 'Usá solo minúsculas sin tildes, números y guiones simples.';
const URL = 'Ingresá una URL completa que empiece con http:// o https://.';
const INTEGER = 'Ingresá un número entero.';
const RANGE = 'Tiene que estar entre -1000000 y 1000000.';
const PLATFORM =
  'Usá hasta 30 minúsculas sin tildes, números o guiones. No puede empezar con un guion.';
const tooLong = (max: number) => `Puede tener hasta ${max} caracteres.`;
const a = (length: number) => 'a'.repeat(length);
const url = (length: number) => `https://example.com/${a(length - 20)}`;

const firstError = (schema: z.ZodType, values: object) =>
  schema.safeParse(values).error?.issues[0]?.message ?? null;

// These numbers are the server's limits (its *.schemas.ts files). If one changes there, change it
// here and in the panel together.
describe('category rules', () => {
  const valid = { nameEs: 'Web', nameEn: 'Web', slug: 'web', sortOrder: '0' };

  it.each([
    [{}, null],
    [{ nameEs: '   ' }, REQUIRED],
    [{ nameEs: ` ${a(120)} ` }, null],
    [{ nameEs: a(121) }, tooLong(120)],
    [{ nameEn: a(121) }, tooLong(120)],
    [{ slug: '' }, REQUIRED],
    [{ slug: a(80) }, null],
    [{ slug: a(81) }, tooLong(80)],
    [{ slug: 'diseño' }, SLUG],
    [{ slug: 'Web' }, SLUG],
    [{ slug: 'a--b' }, SLUG],
    [{ slug: '-web' }, SLUG],
    [{ slug: 'web-2' }, null],
    [{ sortOrder: '' }, REQUIRED],
    [{ sortOrder: '1.5' }, INTEGER],
    [{ sortOrder: 'uno' }, INTEGER],
    [{ sortOrder: '-1000000' }, null],
    [{ sortOrder: '1000000' }, null],
    [{ sortOrder: '1000001' }, RANGE],
  ])('%o gives %s', (values, expected) => {
    expect(firstError(categorySchema, { ...valid, ...values })).toBe(expected);
  });

  it('trims the texts and turns the order into a number', () => {
    expect(categorySchema.parse({ ...valid, nameEs: ' Web ', sortOrder: ' -5 ' })).toEqual({
      nameEs: 'Web',
      nameEn: 'Web',
      slug: 'web',
      sortOrder: -5,
    });
  });
});

describe('project rules', () => {
  const valid = { ...toProjectFields(null), slug: 'rucvm', categoryId: '3' };
  const DATE = 'Completá la fecha (día, mes y año) o dejala vacía.';
  const ids = (length: number) => Array.from({ length }, (_, index) => index + 1);

  it.each([
    [{}, null],
    [{ slug: a(80) }, null],
    [{ slug: a(81) }, tooLong(80)],
    [{ categoryId: '' }, 'Elegí una opción de la lista.'],
    [{ titleEs: a(160), summaryEs: a(400), descriptionEs: a(8000) }, null],
    [{ titleEn: a(160), summaryEn: a(400), descriptionEn: a(8000) }, null],
    [{ titleEs: a(161) }, tooLong(160)],
    [{ titleEn: a(161) }, tooLong(160)],
    [{ summaryEs: a(401) }, tooLong(400)],
    [{ summaryEn: a(401) }, tooLong(400)],
    [{ descriptionEs: a(8001) }, tooLong(8000)],
    [{ descriptionEn: a(8001) }, tooLong(8000)],
    [{ repoUrl: 'javascript:alert(1)' }, URL],
    [{ liveUrl: 'example.com' }, URL],
    [{ liveUrl: url(2048) }, null],
    [{ liveUrl: url(2049) }, tooLong(2048)],
    [{ sortOrder: '1000001' }, RANGE],
    [{ startedAt: '2024-02-29' }, null],
    [{ startedAt: '2026-02-31' }, DATE],
    [{ endedAt: 'unfinished' }, DATE],
    [{ startedAt: '2024-03-05', endedAt: '2024-03-05' }, null],
    [{ startedAt: '2024-03-05', endedAt: '2024-03-04' }, 'No puede ser anterior al inicio.'],
    [{ endedAt: '2024-03-04' }, null],
    [{ technologyIds: ids(100) }, null],
    [{ technologyIds: ids(101) }, 'Podés elegir hasta 100 tecnologías.'],
  ])('case %#', (values, expected) => {
    expect(firstError(projectSchema, { ...valid, ...values })).toBe(expected);
  });

  it('puts the error about the order of the dates on the end date', () => {
    const values = { ...valid, startedAt: '2024-03-05', endedAt: '2024-03-04' };
    expect(projectSchema.safeParse(values).error?.issues[0]?.path).toEqual(['endedAt']);
  });

  it('turns the empty fields into null and the category into a number', () => {
    expect(projectSchema.parse(valid)).toMatchObject({
      categoryId: 3,
      sortOrder: 0,
      isFeatured: false,
      startedAt: null,
      repoUrl: null,
      titleEs: null,
      technologyIds: [],
    });
  });
});

describe('slugify', () => {
  it.each([
    ['Gestión de Años: Ñandú 2.0', 'gestion-de-anos-nandu-2-0'],
    ['  --Hola   mundo--  ', 'hola-mundo'],
    ['¿¡!?', ''],
    ['', ''],
    [a(90), a(80)],
    // Cutting it short must not leave a hyphen at the end.
    [`${a(79)} b`, a(79)],
  ])('"%s" gives "%s"', (text, expected) => {
    expect(slugify(text)).toBe(expected);
  });
});

describe('technology rules', () => {
  const valid = {
    name: 'Laravel',
    slug: 'laravel',
    skillGroup: 'development',
    showInSkills: true,
    sortOrder: '0',
  };

  it.each([
    [{ name: a(80) }, null],
    [{ name: a(81) }, tooLong(80)],
    [{ slug: a(81) }, tooLong(80)],
    [{ skillGroup: 'cloud' }, 'Elegí una opción de la lista.'],
    ...SKILL_GROUPS.map((skillGroup): [object, null] => [{ skillGroup }, null]),
  ])('%o gives %s', (values, expected) => {
    expect(firstError(technologySchema, { ...valid, ...values })).toBe(expected);
  });

  it('names the groups as the site does', () => {
    expect(strings.technologies.groups).toEqual(es.skills.groups);
  });
});

describe('social link rules', () => {
  const valid = { platform: 'github', url: 'https://x.test', isVisible: true, sortOrder: '0' };

  it.each([
    [{ platform: '' }, REQUIRED],
    [{ platform: a(30) }, null],
    [{ platform: a(31) }, PLATFORM],
    [{ platform: '-x' }, PLATFORM],
    [{ platform: 'stack overflow' }, PLATFORM],
    [{ platform: 'stack-overflow' }, null],
    [{ url: '' }, REQUIRED],
    [{ url: url(2048) }, null],
    [{ url: url(2049) }, tooLong(2048)],
    [{ url: 'github.com/ana' }, URL],
    [{ url: 'javascript:alert(1)' }, URL],
    [{ url: 'http://example.com' }, null],
  ])('%o gives %s', (values, expected) => {
    expect(firstError(socialLinkSchema, { ...valid, ...values })).toBe(expected);
  });

  it('stores the key in lowercase, like the server', () => {
    expect(socialLinkSchema.parse({ ...valid, platform: ' GitHub ' }).platform).toBe('github');
  });

  it('suggests exactly the keys the site has a name for', () => {
    expect(KNOWN_PLATFORMS).toEqual(Object.keys(es.social));
  });
});

describe('profile rules', () => {
  const empty = Object.fromEntries(Object.keys(profileSchema.shape).map((name) => [name, '']));
  const valid = { ...empty, fullName: 'Ana' };

  it('has the limits of the server', () => {
    expect(PROFILE_LIMITS).toEqual({
      fullName: 120,
      location: 120,
      role: 120,
      headline: 200,
      intro: 600,
      bio: 4000,
      availability: 200,
    });
  });

  it.each([
    ['location', 120],
    ['roleEs', 120],
    ['headlineEn', 200],
    ['introEs', 600],
    ['bioEn', 4000],
    ['availabilityEs', 200],
  ])('%s can have up to %d characters', (name, max) => {
    expect(firstError(profileSchema, { ...valid, [name]: a(max) })).toBeNull();
    expect(firstError(profileSchema, { ...valid, [name]: a(max + 1) })).toBe(tooLong(max));
  });

  it.each([
    [{ fullName: ' ' }, REQUIRED],
    [{ fullName: a(121) }, tooLong(120)],
    [{ publicEmail: 'ana' }, 'Ingresá un email válido.'],
    [{ cvUrlEs: 'cv.pdf' }, URL],
    [{ cvUrlEn: 'ftp://example.com/cv.pdf' }, URL],
    [{ cvUrlEn: url(2049) }, tooLong(2048)],
  ])('%o gives %s', (values, expected) => {
    expect(firstError(profileSchema, { ...valid, ...values })).toBe(expected);
  });

  it('turns every empty optional field into null, and the email into lowercase', () => {
    const { fullName, ...optional } = profileSchema.parse({ ...valid, bioEs: '  ' });
    expect(fullName).toBe('Ana');
    expect(Object.keys(optional)).toHaveLength(14);
    expect(Object.values(optional).every((value) => value === null)).toBe(true);
    expect(profileSchema.parse({ ...valid, publicEmail: ' Ana@Example.COM ' })).toMatchObject({
      publicEmail: 'ana@example.com',
    });
  });
});

describe('changedFields', () => {
  it('keeps only what differs, including null, false, 0 and lists', () => {
    const saved = { a: 'x', b: 'x', c: true, d: 5, e: [1, 2], f: [1] };
    expect(
      changedFields<object>(saved, { a: 'x', b: null, c: false, d: 0, e: [2], f: [1] }),
    ).toEqual({ b: null, c: false, d: 0, e: [2] });
  });

  it('ignores what the form does not edit', () => {
    expect(changedFields<object>({ id: 1, a: 'x', projectsCount: 3 }, { a: 'x' })).toEqual({});
  });
});

describe('server errors in the panel', () => {
  const error = (status: number, code: string, details: unknown = null) =>
    new ApiError(status, code, 'server text', details);

  it.each([
    [error(409, 'SLUG_TAKEN', { slug: ['x'] }), { slug: 'Ese slug ya está en uso' }],
    [
      error(409, 'SLUG_TAKEN', { slug: ['x'], deactivated: true }),
      { slug: 'Ese slug ya lo usa un proyecto desactivado' },
    ],
    [
      error(409, 'SLUG_TAKEN', { slug: ['x'], deactivated: null }),
      { slug: 'Ese slug ya está en uso' },
    ],
    [error(409, 'PLATFORM_TAKEN'), { platform: 'Ya existe una red con esa clave' }],
    [
      error(422, 'INVALID_REFERENCE', { categoryId: ['x'] }),
      { categoryId: 'La categoría elegida ya no existe' },
    ],
    [
      error(422, 'INVALID_REFERENCE', { technologyIds: ['x'] }),
      { technologyIds: 'Alguna de las tecnologías elegidas ya no existe' },
    ],
    [
      error(400, 'VALIDATION_ERROR', { url: ['Invalid URL'] }),
      { url: 'El servidor no aceptó este valor. Revisalo.' },
    ],
    [error(400, 'VALIDATION_ERROR'), {}],
    [error(500, 'INTERNAL_ERROR', { slug: ['x'] }), {}],
    [new Error('other'), {}],
  ])('%o belongs to the fields %o', (failure, expected) => {
    expect(serverFieldErrors(failure)).toEqual(expected);
  });

  it.each([
    ['PROJECT_NOT_FOUND', 'Este proyecto ya no existe'],
    ['EXPERIENCE_NOT_FOUND', 'Esta experiencia ya no existe'],
    ['CATEGORY_NOT_FOUND', 'Esta categoría ya no existe'],
    ['TECHNOLOGY_NOT_FOUND', 'Esta tecnología ya no existe'],
    ['SOCIAL_LINK_NOT_FOUND', 'Esta red ya no existe'],
    ['CONTACT_MESSAGE_NOT_FOUND', 'Este mensaje ya no existe'],
    ['IMAGE_NOT_FOUND', 'Esta imagen ya no existe'],
    ['PROFILE_NOT_FOUND', 'El perfil todavía no existe: hay que correr el seed'],
  ])('%s says "%s"', (code, message) => {
    expect(adminErrorMessage(error(404, code))).toBe(message);
    expect(isGone(error(404, code))).toBe(true);
  });

  it('does not take a wrong URL for a deleted record', () => {
    expect(isGone(error(404, 'NOT_FOUND'))).toBe(false);
  });
});
