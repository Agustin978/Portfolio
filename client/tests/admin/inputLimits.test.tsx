import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EMAIL_MAX } from '../../src/features/admin/auth/loginSchema';
import { CATEGORY_NAME_MAX } from '../../src/features/admin/catalog/CategoriesPage';
import { PROFILE_LIMITS } from '../../src/features/admin/catalog/ProfilePage';
import { PLATFORM_MAX } from '../../src/features/admin/catalog/SocialLinksPage';
import { TECHNOLOGY_NAME_MAX } from '../../src/features/admin/catalog/TechnologiesPage';
import { EXPERIENCE_LIMITS } from '../../src/features/admin/experiences/experienceFields';
import { SLUG_MAX, SORT_ORDER_MAX_LENGTH, URL_MAX } from '../../src/features/admin/forms/rules';
import { ALT_MAX } from '../../src/features/admin/images/AltTextForm';
import { PROJECT_LIMITS } from '../../src/features/admin/projects/projectFields';
import type { AdminExperience } from '../../src/services/admin/experiences.service';
import type { AdminImage } from '../../src/services/admin/images.service';
import type { AdminProfile } from '../../src/services/admin/profile.service';
import type { AdminProject } from '../../src/services/admin/projects.service';
import { mockSignedIn, signedOut } from '../helpers/admin';
import { mockApi, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const NOW = '2026-12-01T12:00:00.000Z';
const slow = { timeout: 5000 };

// Controls whose text has no length: the browser ignores maxLength on them. The password is left
// out on purpose: cutting a pasted password would change it without a word.
const NO_TEXT = new Set(['checkbox', 'radio', 'file', 'date', 'hidden', 'password']);

// Every text control inside root has a maxLength, and it is the constant of its field: the same
// one its rule uses. A field missing from "expected" fails too, so a new one cannot slip by.
function expectLimits(root: HTMLElement, expected: Record<string, number>) {
  const controls = [
    ...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
  ].filter((control) => !NO_TEXT.has(control.type));
  const found = Object.fromEntries(
    controls.map((control) => [control.name, control.getAttribute('maxlength')]),
  );
  expect(found).toEqual(
    Object.fromEntries(Object.entries(expected).map(([name, max]) => [name, String(max)])),
  );
}

const both = (name: string, max: number) => ({ [`${name}Es`]: max, [`${name}En`]: max });

const image: AdminImage = {
  id: 51,
  url: 'https://res.cloudinary.com/demo/image/upload/v1/demo.webp',
  width: 1600,
  height: 900,
  altEs: null,
  altEn: null,
  sortOrder: 0,
};

const project: AdminProject = {
  id: 12,
  slug: 'rucvm',
  categoryId: 1,
  titleEs: 'RUCVM',
  titleEn: 'RUCVM',
  summaryEs: null,
  summaryEn: null,
  descriptionEs: null,
  descriptionEn: null,
  repoUrl: null,
  liveUrl: null,
  startedAt: null,
  endedAt: null,
  status: 'draft',
  isFeatured: false,
  sortOrder: 0,
  publishedAt: null,
  deactivatedAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  technologyIds: [],
  images: [{ ...image, isCover: true }],
};

const experience: AdminExperience = {
  id: 4,
  company: 'Acme',
  companyUrl: null,
  location: null,
  roleEs: null,
  roleEn: null,
  descriptionEs: null,
  descriptionEn: null,
  startDate: '2022-01-01',
  endDate: null,
  status: 'draft',
  sortOrder: 0,
  deactivatedAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  technologyIds: [],
  images: [image],
};

const profile: AdminProfile = {
  fullName: 'Ana Pérez',
  location: null,
  publicEmail: null,
  cvUrlEs: null,
  cvUrlEn: null,
  roleEs: null,
  roleEn: null,
  headlineEs: null,
  headlineEn: null,
  introEs: null,
  introEn: null,
  bioEs: null,
  bioEn: null,
  availabilityEs: null,
  availabilityEn: null,
  updatedAt: NOW,
};

const lookups = () =>
  mockSignedIn()
    .on('GET /admin/project-categories', ok([]))
    .on('GET /admin/technologies', ok([]))
    .on('GET /admin/social-links', ok([]));

const PROJECT = {
  slug: SLUG_MAX,
  sortOrder: SORT_ORDER_MAX_LENGTH,
  repoUrl: URL_MAX,
  liveUrl: URL_MAX,
  ...both('title', PROJECT_LIMITS.title),
  ...both('summary', PROJECT_LIMITS.summary),
  ...both('description', PROJECT_LIMITS.description),
};
const EXPERIENCE = {
  company: EXPERIENCE_LIMITS.company,
  companyUrl: EXPERIENCE_LIMITS.companyUrl,
  location: EXPERIENCE_LIMITS.location,
  ...both('role', EXPERIENCE_LIMITS.role),
  ...both('description', EXPERIENCE_LIMITS.description),
};

describe('every text field of the panel has its limit as maxLength', () => {
  it('login', async () => {
    mockApi().on('GET /auth/me', signedOut());
    renderSite('/admin/login');
    const form = (await screen.findByLabelText('Email', {}, slow)).closest('form') as HTMLElement;
    expectLimits(form, { email: EMAIL_MAX });
    expect(screen.getByLabelText('Contraseña')).not.toHaveAttribute('maxlength');
  });

  it('profile', async () => {
    lookups().on('GET /admin/profile', ok(profile));
    renderSite('/admin/profile');
    const form = (await screen.findByLabelText('Nombre completo', {}, slow)).closest(
      'form',
    ) as HTMLElement;
    expectLimits(form, {
      fullName: PROFILE_LIMITS.fullName,
      location: PROFILE_LIMITS.location,
      publicEmail: EMAIL_MAX,
      ...both('role', PROFILE_LIMITS.role),
      ...both('headline', PROFILE_LIMITS.headline),
      ...both('intro', PROFILE_LIMITS.intro),
      ...both('bio', PROFILE_LIMITS.bio),
      ...both('availability', PROFILE_LIMITS.availability),
      ...both('cvUrl', URL_MAX),
    });
  });

  it.each([
    [
      'categories',
      'Nueva categoría',
      { ...both('name', CATEGORY_NAME_MAX), slug: SLUG_MAX, sortOrder: SORT_ORDER_MAX_LENGTH },
    ],
    [
      'technologies',
      'Nueva tecnología',
      { name: TECHNOLOGY_NAME_MAX, slug: SLUG_MAX, sortOrder: SORT_ORDER_MAX_LENGTH },
    ],
    [
      'social-links',
      'Nueva red',
      { platform: PLATFORM_MAX, url: URL_MAX, sortOrder: SORT_ORDER_MAX_LENGTH },
    ],
  ])('%s', async (path, create, expected) => {
    lookups();
    renderSite(`/admin/${path}`);
    await userEvent.click(await screen.findByRole('button', { name: create }, slow));
    expectLimits(screen.getByRole('dialog'), expected);
  });

  it('new project', async () => {
    lookups();
    renderSite('/admin/projects/new');
    await screen.findByLabelText('Slug', {}, slow);
    expectLimits(document.querySelector('main') as HTMLElement, PROJECT);
  });

  it('project with an image, and its alternative texts', async () => {
    lookups().on('GET /admin/projects/12', ok(project));
    renderSite('/admin/projects/12');
    await screen.findByLabelText('Slug', {}, slow);
    expectLimits(document.querySelector('main') as HTMLElement, {
      ...PROJECT,
      ...both('alt', ALT_MAX),
    });
  });

  it('new experience', async () => {
    lookups();
    renderSite('/admin/experiences/new');
    await screen.findByLabelText('Empresa', {}, slow);
    expectLimits(document.querySelector('main') as HTMLElement, EXPERIENCE);
  });

  it('experience with an image, and its alternative texts', async () => {
    lookups().on('GET /admin/experiences/4', ok(experience));
    renderSite('/admin/experiences/4');
    await screen.findByLabelText('Empresa', {}, slow);
    expectLimits(document.querySelector('main') as HTMLElement, {
      ...EXPERIENCE,
      ...both('alt', ALT_MAX),
    });
  });
});

describe('reaching the limit', () => {
  const reached = (max: number) => `Llegaste al máximo de ${max} caracteres.`;
  const notices = (max: number) =>
    screen.getAllByRole('status').filter((status) => status.textContent === reached(max));

  it('shows the counter with the field, without announcing each key', async () => {
    lookups();
    renderSite('/admin/experiences/new');
    const description = await screen.findByLabelText('Descripción', {}, slow);

    expect(description.tagName).toBe('TEXTAREA');
    expect(description).toHaveAttribute('maxlength', '4000');
    expect(description).toHaveAccessibleDescription(/0\/4000$/);
    await userEvent.type(description, 'Hola');
    expect(description).toHaveAccessibleDescription(/4\/4000$/);
    // The counter is read with the field, not as it changes.
    const counter = screen.getByText('4/4000');
    expect(counter).not.toHaveAttribute('role');
    expect(counter).not.toHaveAttribute('aria-live');
    expect(notices(4000)).toEqual([]);
  });

  it('says once, politely, that a paste was cut at the limit', async () => {
    lookups();
    renderSite('/admin/experiences/new');
    const role = await screen.findByLabelText('Puesto', {}, slow);
    // Present before it has anything to say, or it would not be announced.
    const region = within(role.parentElement as HTMLElement).getByRole('status');
    expect(region).toBeEmptyDOMElement();

    await userEvent.click(role);
    await userEvent.paste('x'.repeat(150));

    expect(role).toHaveValue('x'.repeat(120));
    expect(region).toHaveTextContent(reached(120));
    expect(region).toHaveAttribute('lang', 'es');
    expect(notices(120)).toEqual([region]);
    // More keys change nothing: the same text, so nothing new to announce.
    await userEvent.type(role, 'yy');
    expect(role).toHaveValue('x'.repeat(120));
    expect(notices(120)).toEqual([region]);

    await userEvent.type(role, '{Backspace}');
    await waitFor(() => expect(region).toBeEmptyDOMElement());
    expect(screen.getByLabelText('Puesto')).toHaveAccessibleDescription('119/120');
  });

  it('does the same in the email of the login', async () => {
    mockApi().on('GET /auth/me', signedOut());
    renderSite('/admin/login');
    const email = await screen.findByLabelText('Email', {}, slow);
    await userEvent.click(email);
    await userEvent.paste(`${'a'.repeat(250)}@example.com`);

    expect((email as HTMLInputElement).value).toHaveLength(EMAIL_MAX);
    expect(notices(EMAIL_MAX)).toHaveLength(1);
  });
});
