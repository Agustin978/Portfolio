import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { AdminProfile } from '../../src/services/admin/profile.service';
import { mockSignedIn } from '../helpers/admin';
import { apiError, hang, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const profile: AdminProfile = {
  fullName: 'Ana Pérez',
  location: 'Córdoba',
  publicEmail: 'ana@example.com',
  cvUrlEs: 'https://example.com/cv-es.pdf',
  cvUrlEn: null,
  roleEs: 'Desarrolladora',
  roleEn: 'Developer',
  headlineEs: 'Titular',
  headlineEn: 'Headline',
  introEs: 'Intro',
  introEn: 'Intro EN',
  bioEs: 'Uno\n\nDos',
  bioEn: null,
  availabilityEs: null,
  availabilityEn: null,
  updatedAt: '2026-10-21T15:30:00.000Z',
};

const GET = 'GET /admin/profile';
const PATCH = 'PATCH /admin/profile';
type Api = ReturnType<typeof mockSignedIn>;

const patches = (api: Api) =>
  api.calls.filter(({ route }) => route === PATCH).map(({ body }) => body);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
const statuses = () => screen.getAllByRole('status').map((status) => status.textContent);

async function openProfile(api: Api) {
  api.on(GET, ok(profile));
  const view = renderSite('/admin/profile');
  await screen.findByLabelText('Nombre completo', {}, { timeout: 5000 });
  return view;
}

describe('profile', () => {
  it('is one form with both languages side by side, and a CV URL for each', async () => {
    await openProfile(mockSignedIn());

    const spanish = screen.getByRole('group', { name: 'Español' });
    const english = screen.getByRole('group', { name: 'English' });
    expect(within(spanish).getAllByRole('textbox')).toHaveLength(6);
    expect(within(english).getAllByRole('textbox')).toHaveLength(6);
    expect(screen.getAllByRole('textbox')).toHaveLength(15);

    expect(within(spanish).getByLabelText('CV en español (URL)')).toHaveValue(profile.cvUrlEs);
    expect(within(english).getByLabelText('CV in English (URL)')).toHaveValue('');
    expect(within(spanish).getByLabelText('Biografía')).toHaveValue('Uno\n\nDos');
    expect(within(spanish).getByLabelText('Biografía')).toHaveAccessibleDescription(
      'Separá los párrafos con una línea en blanco. 8/4000',
    );
    // No two labels are the same, so the error summary is never ambiguous.
    const names = screen.getAllByRole('textbox').map((field) => field.getAttribute('id'));
    const labels = names.map((id) => document.querySelector(`label[for="${id}"]`)!.textContent);
    expect(new Set(labels).size).toBe(15);
  });

  it('marks the English block as English, and its hints and errors as Spanish', async () => {
    await openProfile(mockSignedIn());
    const english = screen.getByRole('group', { name: 'English' });
    const languageOf = (element: Element) => element.closest('[lang]')?.getAttribute('lang');
    await userEvent.clear(screen.getByLabelText('Nombre completo'));
    const cv = within(english).getByLabelText('CV in English (URL)');
    await userEvent.type(cv, 'cv.pdf');
    await save();
    await screen.findByRole('alert');

    expect(english).toHaveAttribute('lang', 'en');
    expect(languageOf(within(english).getByText('English'))).toBe('en');
    const fields = within(english).getAllByRole('textbox');
    expect(fields).toHaveLength(6);
    for (const field of fields) {
      expect(languageOf(field)).toBe('en');
      expect(languageOf(document.querySelector(`label[for="${field.id}"]`)!)).toBe('en');
    }
    const hint = within(english).getByText('Separá los párrafos con una línea en blanco.');
    expect(languageOf(hint)).toBe('es');
    expect(languageOf(document.getElementById(`${cv.id}-error`)!)).toBe('es');

    // Everything outside that block is in the language of the page.
    for (const name of ['Datos generales', 'Español']) {
      const block = screen.getByRole('group', { name });
      expect(block).not.toHaveAttribute('lang');
      for (const field of within(block).getAllByRole('textbox')) {
        expect(languageOf(field)).toBe('es');
      }
    }
    // The summary still tells which language each field belongs to.
    expect(screen.getByRole('alert')).toHaveTextContent('CV in English (URL): Ingresá una URL');
  });

  it('sends only what changed, empties with null, and starts over from what was saved', async () => {
    const updated = { ...profile, headlineEs: 'Nuevo', location: null };
    const api = mockSignedIn().on(PATCH, ok(updated), ok({ ...updated, roleEn: 'Engineer' }));
    const { client } = await openProfile(api);
    client.setQueryData(['profile', 'es'], {});
    client.setQueryData(['profile', 'en'], {});

    await userEvent.clear(screen.getByLabelText('Titular'));
    await userEvent.type(screen.getByLabelText('Titular'), ' Nuevo ');
    await userEvent.clear(screen.getByLabelText('Ubicación'));
    api.on(GET, ok(updated));
    await save();

    const notice = await screen.findByText('Se guardó el perfil.');
    expect(notice).toBeVisible();
    // Above the button: below it, at the end of the page, it would be off screen.
    const order = notice.compareDocumentPosition(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    );
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(statuses()).toContain('Se guardó el perfil.');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toHaveFocus();
    expect(screen.getByLabelText('Titular')).toHaveValue('Nuevo');
    expect(client.getQueryState(['profile', 'es'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['profile', 'en'])?.isInvalidated).toBe(true);

    await userEvent.clear(screen.getByLabelText('Role'));
    await userEvent.type(screen.getByLabelText('Role'), 'Engineer');
    await save();
    await waitFor(() =>
      expect(patches(api)).toEqual([
        { location: null, headlineEs: 'Nuevo' },
        { roleEn: 'Engineer' },
      ]),
    );
  });

  it('sends nothing when nothing changed', async () => {
    const api = mockSignedIn();
    await openProfile(api);

    await userEvent.type(screen.getByLabelText('Titular'), '  ');
    await save();

    expect(await screen.findByText('No había cambios para guardar.')).toBeVisible();
    expect(screen.getByLabelText('Titular')).toHaveValue('Titular');
    expect(patches(api)).toEqual([]);
  });

  it('lists the errors of both languages, with labels that tell them apart', async () => {
    const api = mockSignedIn();
    await openProfile(api);
    await userEvent.clear(screen.getByLabelText('Nombre completo'));
    await userEvent.type(screen.getByLabelText('Email público'), ' x');
    await userEvent.type(screen.getByLabelText('CV in English (URL)'), 'cv.pdf');

    await save();

    const summary = await screen.findByRole('alert');
    expect(summary).toHaveFocus();
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Nombre completo: Completá este campo.',
      'Email público: Ingresá un email válido.',
      'CV in English (URL): Ingresá una URL completa que empiece con http:// o https://.',
    ]);
    expect(patches(api)).toEqual([]);
  });

  it('puts the fields the server rejects in the summary, with our own text', async () => {
    const api = mockSignedIn().on(
      PATCH,
      apiError(400, 'VALIDATION_ERROR', { cvUrlEs: ['Invalid URL'] }),
    );
    await openProfile(api);
    await userEvent.type(screen.getByLabelText('CV en español (URL)'), '?v=2');

    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'CV en español (URL): El servidor no aceptó este valor. Revisalo.',
    );
    expect(screen.queryByText(/Invalid URL/)).toBeNull();
  });

  it('asks before leaving with changes, and not after saving them', async () => {
    const api = mockSignedIn().on(PATCH, ok({ ...profile, roleEs: 'Desarrolladora web' }));
    const { router } = await openProfile(api);
    const goHome = () => userEvent.click(screen.getByRole('link', { name: 'Inicio' }));

    await userEvent.type(screen.getByLabelText('Rol'), ' web');
    await goHome();
    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe('/admin/profile');

    await save();
    await screen.findByText('Se guardó el perfil.');
    await goHome();
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
  });

  it('keeps comparing with what it loaded when a refresh brings other data', async () => {
    const api = mockSignedIn().on(PATCH, ok(profile));
    const { client } = await openProfile(api);

    api.on(GET, ok({ ...profile, location: 'Rosario' }));
    await client.invalidateQueries({ queryKey: ['admin', 'profile'] });
    await userEvent.type(screen.getByLabelText('Rol'), ' web');
    await save();

    await waitFor(() => expect(patches(api)).toEqual([{ roleEs: 'Desarrolladora web' }]));
  });

  it('loads it again each time it opens, never from an old copy', async () => {
    const api = mockSignedIn();
    const { router } = await openProfile(api);

    await router.navigate('/admin');
    await screen.findByRole('heading', { level: 1, name: 'Inicio' });
    // Garbage collection runs on a timer, even when it is set to zero.
    await new Promise((resolve) => setTimeout(resolve, 20));
    api.on(GET, hang);
    await router.navigate('/admin/profile');

    await screen.findByRole('heading', { level: 1, name: 'Perfil' });
    expect(screen.queryByLabelText('Nombre completo')).toBeNull();
    expect(statuses()).toContain('Cargando…');
  });

  it('explains a missing profile, without a retry that cannot help', async () => {
    mockSignedIn().on(GET, apiError(404, 'PROFILE_NOT_FOUND'));
    renderSite('/admin/profile');

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(alert).toHaveTextContent('El perfil todavía no existe: hay que correr el seed');
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });
});
