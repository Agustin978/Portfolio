import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type {
  AdminExperience,
  AdminExperienceRow,
} from '../../src/services/admin/experiences.service';
import type { AdminImage } from '../../src/services/admin/images.service';
import type { AdminTechnology } from '../../src/services/admin/technologies.service';
import { mockSignedIn } from '../helpers/admin';
import { apiError, hang, networkError, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const NOW = '2026-12-01T12:00:00.000Z';

const technology = (
  id: number,
  name: string,
  skillGroup: AdminTechnology['skillGroup'],
): AdminTechnology => ({
  id,
  slug: `tecnologia-${id}`,
  name,
  skillGroup,
  showInSkills: true,
  sortOrder: 0,
  projectsCount: 0,
  experiencesCount: 0,
});
const technologies = [
  technology(5, 'Laravel', 'development'),
  technology(6, 'React', 'development'),
  technology(7, 'PostgreSQL', 'data'),
];

// Experiences have no cover: their images do not even carry the field.
const image = (id: number): AdminImage => ({
  id,
  url: `https://res.cloudinary.com/demo/image/upload/v1/portfolio/development/${id}.webp`,
  width: 1600,
  height: 900,
  altEs: null,
  altEn: null,
  sortOrder: id,
});

// A complete draft, without images.
const experience = (overrides: Partial<AdminExperience> = {}): AdminExperience => ({
  id: 4,
  company: 'Acme',
  companyUrl: 'https://acme.example',
  location: 'Remoto',
  roleEs: 'Desarrolladora',
  roleEn: 'Developer',
  descriptionEs: 'Uno\n\nDos',
  descriptionEn: 'One\n\nTwo',
  startDate: '2022-01-01',
  endDate: null,
  status: 'draft',
  sortOrder: 0,
  deactivatedAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  // Out of order on purpose: the server does not sort them.
  technologyIds: [7, 5],
  images: [],
  ...overrides,
});
const published = (overrides: Partial<AdminExperience> = {}) =>
  experience({ status: 'published', ...overrides });

const row = (overrides: Partial<AdminExperienceRow> = {}): AdminExperienceRow => ({
  id: 4,
  company: 'Acme',
  roleEs: 'Desarrolladora',
  roleEn: 'Developer',
  startDate: '2022-01-01',
  endDate: null,
  status: 'published',
  sortOrder: 3,
  deactivatedAt: null,
  updatedAt: NOW,
  ...overrides,
});

const ACTIVE = 'GET /admin/experiences?includeDeactivated=false';
const ALL = 'GET /admin/experiences?includeDeactivated=true';
const TECHNOLOGIES = 'GET /admin/technologies';
const GET = 'GET /admin/experiences/4';
const PATCH = 'PATCH /admin/experiences/4';
const POST = 'POST /admin/experiences';
const DEACTIVATE = 'PATCH /admin/experiences/4/deactivate';
const REACTIVATE = 'PATCH /admin/experiences/4/reactivate';
const IMAGES = '/admin/experiences/4/images';
type Api = ReturnType<typeof mockSignedIn>;

const slow = { timeout: 5000 };
const heading = (name: string) => screen.findByRole('heading', { level: 1, name }, slow);
// React moves the focus just after it shows the new screen, so it may not be there yet.
const expectHeadingFocus = async (name: string) => {
  const title = await heading(name);
  await waitFor(() => expect(title).toHaveFocus());
};
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => userEvent.click(button(name));
const field = (name: string) => screen.getByLabelText(name);
const dialog = () => within(screen.getByRole('dialog'));
const statuses = () => screen.getAllByRole('status').map((status) => status.textContent);
const expectStatus = (message: string) => waitFor(() => expect(statuses()).toContain(message));
const expectAlert = (message: string) =>
  waitFor(() =>
    expect(screen.getAllByRole('alert').some((alert) => alert.textContent?.includes(message))).toBe(
      true,
    ),
  );
const writes = (api: Api) =>
  api.calls.filter(({ method }) => method !== 'GET').map(({ route, body }) => [route, body]);
const count = (api: Api, route: string) => api.calls.filter((call) => call.route === route).length;

const mockLookups = () => mockSignedIn().on(TECHNOLOGIES, ok(technologies));

async function openList(api: Api, rows: AdminExperienceRow[] = [row()]) {
  api.on(ACTIVE, ok(rows));
  const view = renderSite('/admin/experiences');
  await screen.findByRole('table', { name: 'Experiencia' }, slow);
  return view;
}

async function openNew(api: Api = mockLookups()) {
  const view = renderSite('/admin/experiences/new');
  await screen.findByLabelText('Empresa', {}, slow);
  return { ...view, api };
}

async function openExperience(data: AdminExperience, api: Api = mockLookups()) {
  api.on(GET, ok(data));
  const view = renderSite('/admin/experiences/4');
  await screen.findByLabelText('Empresa', {}, slow);
  return { ...view, api };
}

async function replace(label: string, value: string) {
  await userEvent.clear(field(label));
  if (value) await userEvent.type(field(label), value);
}

describe('experience list', () => {
  it('shows the company, the role, the period as the site does, and the status as text', async () => {
    await openList(mockLookups(), [
      row(),
      row({
        id: 5,
        company: 'Beta',
        roleEs: null,
        roleEn: 'Only English',
        startDate: '2019-03-01',
        endDate: '2021-12-31',
        status: 'draft',
      }),
    ]);

    const table = screen.getByRole('table', { name: 'Experiencia' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Empresa', 'Puesto', 'Período', 'Estado', 'Acciones']);

    const cells = (name: RegExp) =>
      within(within(table).getByRole('row', { name }))
        .getAllByRole('cell')
        .slice(0, 3)
        .map((td) => td.textContent);
    // In UTC: read in Argentina, 2022-01-01 would be December 2021.
    expect(cells(/^Acme /)).toEqual(['Desarrolladora', 'ene 2022 – Actualidad', 'Publicada']);
    expect(cells(/^Beta /)).toEqual(['Only English', 'mar 2019 – dic 2021', 'Borrador']);

    // The order is not editable, so it is not shown (decision D-C), and the page says how it works.
    expect(screen.queryByRole('columnheader', { name: 'Orden' })).toBeNull();
    expect(screen.getByText(/^El sitio las ordena solo: primero las actuales/)).toBeVisible();

    expect(screen.getByRole('link', { name: 'Editar Acme' })).toHaveAttribute(
      'href',
      '/admin/experiences/4',
    );
    expect(screen.getByRole('link', { name: 'Nueva experiencia' })).toHaveAttribute(
      'href',
      '/admin/experiences/new',
    );
    expect(screen.queryByRole('button', { name: /^Reactivar/ })).toBeNull();
  });

  it('shows the deactivated ones on request, and keeps that in the URL', async () => {
    const api = mockLookups().on(
      ALL,
      ok([row(), row({ id: 5, company: 'Beta', deactivatedAt: NOW })]),
    );
    const { router } = await openList(api);

    await userEvent.click(field('Mostrar desactivadas'));

    expect(await screen.findByText('Desactivada (publicada)')).toBeVisible();
    expect(button('Reactivar Beta')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reactivar Acme' })).toBeNull();
    expect(router.state.location.search).toBe('?deactivated=1');
    expect(field('Mostrar desactivadas')).toHaveFocus();
  });

  it('has loading, empty and error states', async () => {
    const api = mockLookups().on(ACTIVE, hang);
    const loading = renderSite('/admin/experiences');
    await heading('Experiencia');
    expect(statuses()).toContain('Cargando…');
    loading.unmount();

    api.on(ACTIVE, ok([])).on(ALL, ok([]));
    const empty = renderSite('/admin/experiences');
    expect(await screen.findByText(/^No hay experiencias activas\./, {}, slow)).toBeVisible();
    await userEvent.click(field('Mostrar desactivadas'));
    expect(await screen.findByText(/^Todavía no hay experiencias\./)).toBeVisible();
    empty.unmount();

    api.on(ACTIVE, apiError(500, 'INTERNAL_ERROR'), ok([row()]));
    renderSite('/admin/experiences');
    expect(await screen.findByRole('alert', {}, slow)).toHaveTextContent(
      'El servidor tuvo un problema.',
    );
    await click('Reintentar');
    expect(await screen.findByRole('table', { name: 'Experiencia' })).toBeVisible();
    await expectHeadingFocus('Experiencia');
  });

  describe('reactivating', () => {
    async function openDeactivated(overrides: Partial<AdminExperienceRow> = {}) {
      const api = mockLookups().on(
        ALL,
        ok([row({ deactivatedAt: NOW, ...overrides })]),
        ok([row(overrides)]),
      );
      renderSite('/admin/experiences?deactivated=1');
      await userEvent.click(await screen.findByRole('button', { name: 'Reactivar Acme' }, slow));
      return api;
    }

    it('names the experience, says what will happen, and moves the focus when its button goes', async () => {
      const api = (await openDeactivated()).on(REACTIVATE, ok(published()));
      expect(screen.getByRole('dialog', { name: 'Reactivar «Acme»' })).toBeVisible();
      expect(
        dialog().getByText('Está publicada, así que vuelve a verse en el sitio.'),
      ).toBeVisible();

      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

      await expectStatus('Se reactivó «Acme».');
      expect(writes(api)).toEqual([[REACTIVATE, undefined]]);
      await waitFor(() => expect(screen.queryByRole('button', { name: /^Reactivar/ })).toBeNull());
      await expectHeadingFocus('Experiencia');
    });

    it('says that a draft stays off the site', async () => {
      await openDeactivated({ status: 'draft' });
      expect(dialog().getByText(/^Es un borrador: no se ve en el sitio/)).toBeVisible();
    });

    it.each([
      [409, 'EXPERIENCE_NOT_DEACTIVATED', 'Esta experiencia ya estaba activa'],
      [404, 'EXPERIENCE_NOT_FOUND', 'Esta experiencia ya no existe'],
    ])('%i %s closes the dialog, says so and reloads', async (status, code, message) => {
      const api = (await openDeactivated()).on(REACTIVATE, apiError(status, code));
      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

      await expectAlert(message);
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(count(api, ALL)).toBe(2));
    });

    it('can be tried again after a network failure', async () => {
      (await openDeactivated()).on(REACTIVATE, networkError(), ok(published()));
      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));
      expect(await dialog().findByRole('alert')).toHaveTextContent('No se pudo conectar');

      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));
      await expectStatus('Se reactivó «Acme».');
    });
  });
});

describe('new experience', () => {
  it('has every field but the order, with the images disabled until it is saved', async () => {
    const { container } = await openNew();
    expect(await heading('Nueva experiencia')).toBeVisible();

    const general = screen.getByRole('group', { name: 'Datos generales' });
    for (const name of ['Empresa', 'Sitio de la empresa (URL)', 'Lugar', 'Inicio', 'Fin']) {
      expect(within(general).getByLabelText(name)).toBeVisible();
    }
    expect(within(general).getByRole('group', { name: 'Tecnologías' })).toBeVisible();
    // Decision D-C: the order is stored, but it changes nothing today.
    expect(screen.queryByLabelText('Orden')).toBeNull();
    expect(field('Empresa')).toHaveAccessibleDescription('0/120');
    expect(field('Lugar')).toHaveAccessibleDescription('0/120');
    expect(field('Inicio')).toHaveAttribute('type', 'date');
    expect(field('Fin')).toHaveAccessibleDescription(
      /^Si queda vacía, el sitio muestra «Actualidad»/,
    );

    const spanish = screen.getByRole('group', { name: /^Español/ });
    const english = screen.getByRole('group', { name: /^English/ });
    expect(spanish).not.toHaveAttribute('lang');
    expect(english).toHaveAttribute('lang', 'en');
    for (const [block, name, counter] of [
      [spanish, 'Puesto', '0/120'],
      [spanish, 'Descripción', /0\/4000$/],
      [english, 'Role', '0/120'],
      [english, 'Description', /0\/4000$/],
    ] as const) {
      expect(within(block).getByLabelText(name)).toHaveAccessibleDescription(counter);
    }
    // Both blocks are empty: neither can be published yet. The note is in Spanish.
    expect(screen.getByRole('group', { name: 'English Incompleto' })).toBeVisible();
    expect(within(english).getByText('Incompleto')).toHaveAttribute('lang', 'es');

    const images = screen.getByRole('region', { name: 'Imágenes' });
    expect(images).toHaveTextContent('Guardá la experiencia para poder subir imágenes');
    expect(within(images).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publicar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Desactivar' })).toBeNull();
    for (const control of container.querySelectorAll('a, button')) {
      expect(control).toHaveAccessibleName(/\S/);
    }
  });

  it('needs the company and the start date, and focuses the summary', async () => {
    const { api } = await openNew();
    await click('Crear borrador');

    const link = await screen.findByRole('link', { name: 'Empresa: Completá este campo.' });
    expect(link.closest('[role="alert"]')).toHaveFocus();
    await userEvent.click(screen.getByRole('link', { name: 'Inicio: Completá este campo.' }));
    expect(field('Inicio')).toHaveFocus();
    expect(field('Inicio')).toHaveAttribute('aria-invalid', 'true');
    expect(writes(api)).toEqual([]);
  });

  it('does not accept an end before the start, nor more than the limits', async () => {
    const { api } = await openNew();
    await userEvent.type(field('Empresa'), 'Acme');
    fireEvent.change(field('Inicio'), { target: { value: '2022-01-01' } });
    fireEvent.change(field('Fin'), { target: { value: '2021-12-31' } });
    fireEvent.change(field('Puesto'), { target: { value: 'x'.repeat(121) } });
    fireEvent.change(field('Description'), { target: { value: 'x'.repeat(4001) } });
    await click('Crear borrador');

    expect(
      await screen.findByRole('link', { name: 'Fin: No puede ser anterior al inicio.' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Puesto: Puede tener hasta 120 caracteres.' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Description: Puede tener hasta 4000 caracteres.' }),
    ).toBeVisible();
    expect(writes(api)).toEqual([]);
  });

  it('is created as a draft, without the order, and then opens to keep editing', async () => {
    const created = experience({ technologyIds: [5, 7] });
    const api = mockLookups()
      .on(POST, ok(created, {}, 201))
      .on(GET, ok(created));
    const { router, client } = await openNew(api);
    client.setQueryData(['experiences', 'es'], []);

    await userEvent.type(field('Empresa'), ' Acme ');
    fireEvent.change(field('Inicio'), { target: { value: '2022-01-01' } });
    await userEvent.type(field('Puesto'), 'Desarrolladora');
    // Ticked in the opposite order: they are always sent sorted.
    await userEvent.click(field('PostgreSQL'));
    await userEvent.click(field('Laravel'));
    await userEvent.dblClick(button('Crear borrador'));

    const title = await heading('Editar experiencia: Acme');
    expect(writes(api)).toEqual([
      [
        POST,
        {
          company: 'Acme',
          companyUrl: null,
          location: null,
          startDate: '2022-01-01',
          endDate: null,
          technologyIds: [5, 7],
          roleEs: 'Desarrolladora',
          descriptionEs: null,
          roleEn: null,
          descriptionEn: null,
        },
      ],
    ]);
    expect(router.state.location.pathname).toBe('/admin/experiences/4');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(title).toHaveFocus());
    await expectStatus('Se creó el borrador «Acme».');
    expect(client.getQueryState(['experiences', 'es'])?.isInvalidated).toBe(true);
  });

  it('marks a technology that no longer exists, and lets it be taken out', async () => {
    const api = mockLookups()
      .on(TECHNOLOGIES, ok(technologies), ok(technologies.slice(1)))
      .on(
        POST,
        apiError(422, 'INVALID_REFERENCE', { technologyIds: ['do not exist'] }),
        ok(experience(), {}, 201),
      )
      .on(GET, ok(experience()));
    await openNew(api);
    await userEvent.type(field('Empresa'), 'Acme');
    fireEvent.change(field('Inicio'), { target: { value: '2022-01-01' } });
    await userEvent.click(field('Laravel'));
    await userEvent.click(field('React'));
    await click('Crear borrador');

    await userEvent.click(
      await screen.findByRole('link', {
        name: 'Tecnologías: Alguna de las tecnologías elegidas ya no existe',
      }),
    );
    expect(screen.getByRole('group', { name: 'Tecnologías' })).toHaveFocus();
    await userEvent.click(await screen.findByLabelText('Ya no existe (n.º 5)'));
    await click('Crear borrador');
    await heading('Editar experiencia: Acme');
    expect(writes(api)[1]?.[1]).toMatchObject({ technologyIds: [6] });
  });

  it('can retry when the technologies fail to load', async () => {
    mockSignedIn().on(TECHNOLOGIES, apiError(500, 'INTERNAL_ERROR'), ok(technologies));
    renderSite('/admin/experiences/new');
    await screen.findByRole('alert', {}, slow);

    await click('Reintentar');
    expect(await screen.findByLabelText('Empresa')).toBeVisible();
    await expectHeadingFocus('Nueva experiencia');
  });

  it('asks before leaving with unsaved changes', async () => {
    const { router } = await openNew();
    await userEvent.type(field('Empresa'), 'A');
    await userEvent.click(screen.getByRole('link', { name: '← Experiencia' }));

    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await userEvent.click(dialog().getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe('/admin/experiences/new');
    expect(field('Empresa')).toHaveValue('A');
  });
});

describe('editing an experience', () => {
  it('sends only what changed, stays open, and refreshes the panel and the public site', async () => {
    const changed = experience({ location: 'Tucumán', technologyIds: [5] });
    const api = mockLookups().on(PATCH, ok(changed));
    const { client } = await openExperience(experience(), api);
    client.setQueryData(['experiences', 'es'], []);
    api.on(GET, ok(changed));

    expect(field('PostgreSQL')).toBeChecked();
    await replace('Lugar', ' Tucumán ');
    await userEvent.click(field('PostgreSQL'));
    await click('Guardar cambios');

    await expectStatus('Se guardó «Acme».');
    expect(writes(api)).toEqual([[PATCH, { location: 'Tucumán', technologyIds: [5] }]]);
    expect(button('Guardar cambios')).toHaveFocus();
    expect(client.getQueryState(['experiences', 'es'])?.isInvalidated).toBe(true);
    await waitFor(() => expect(count(api, GET)).toBe(2));

    await click('Guardar cambios');
    await expectStatus('No había cambios para guardar.');
    expect(writes(api)).toHaveLength(1);
  });

  it('can clear the end date and the optional texts, but not the start', async () => {
    const api = mockLookups().on(
      PATCH,
      ok(experience({ endDate: null, companyUrl: null, location: null })),
    );
    await openExperience(experience({ endDate: '2024-06-30' }), api);
    fireEvent.change(field('Fin'), { target: { value: '' } });
    await replace('Sitio de la empresa (URL)', '');
    await replace('Lugar', '');
    await click('Guardar cambios');

    await expectStatus('Se guardó «Acme».');
    expect(writes(api)).toEqual([[PATCH, { companyUrl: null, location: null, endDate: null }]]);

    fireEvent.change(field('Inicio'), { target: { value: '' } });
    await click('Guardar cambios');
    expect(await screen.findByRole('link', { name: 'Inicio: Completá este campo.' })).toBeVisible();
    expect(writes(api)).toHaveLength(1);
  });

  it('does not take half a start date for an empty one', async () => {
    const { api } = await openExperience(experience());
    fireEvent.change(field('Inicio'), { target: { value: '' } });
    Object.defineProperty(field('Inicio'), 'validity', { value: { badInput: true } });
    await click('Guardar cambios');

    expect(
      await screen.findByRole('link', {
        name: 'Inicio: Completá la fecha (día, mes y año) o dejala vacía.',
      }),
    ).toBeVisible();
    expect(writes(api)).toEqual([]);
  });

  it('lists what is missing if a published experience would end up incomplete', async () => {
    const api = mockLookups().on(
      PATCH,
      apiError(422, 'INCOMPLETE_TRANSLATION', { missing: ['roleEn'] }),
    );
    await openExperience(published(), api);
    await replace('Role', '');
    await click('Guardar cambios');

    const summary = (await screen.findByText('Para publicar falta completar:')).closest(
      '[role="alert"]',
    );
    await waitFor(() => expect(summary).toHaveFocus());
    await userEvent.click(screen.getByRole('link', { name: 'Role' }));
    expect(field('Role')).toHaveFocus();
    expect(statuses()).not.toContain('Se guardó «Acme».');
  });

  it('goes back to the list if the experience no longer exists, without asking', async () => {
    const api = mockLookups().on(PATCH, apiError(404, 'EXPERIENCE_NOT_FOUND')).on(ACTIVE, ok([]));
    const { router } = await openExperience(experience(), api);
    await replace('Lugar', 'Otro');
    await click('Guardar cambios');

    await expectHeadingFocus('Experiencia');
    expect(screen.queryByRole('dialog')).toBeNull();
    await expectAlert('Esta experiencia ya no existe');
    expect(router.state.location.pathname).toBe('/admin/experiences');
  });

  it('does the same when it opens on one that does not exist', async () => {
    mockLookups().on(GET, apiError(404, 'EXPERIENCE_NOT_FOUND')).on(ACTIVE, ok([]));
    renderSite('/admin/experiences/4');

    await heading('Experiencia');
    await expectAlert('Esta experiencia ya no existe');
  });

  it.each(['abc', '0', '1.5', '12345678901'])('does not ask the API for "%s"', async (id) => {
    const api = mockLookups();
    renderSite(`/admin/experiences/${id}`);

    await heading('Pantalla no encontrada');
    expect(api.calls.filter(({ route }) => route.includes('/admin/experiences'))).toEqual([]);
  });
});

describe('publishing an experience', () => {
  it('only sends the status, then links to its section of the site', async () => {
    const api = mockLookups().on(PATCH, ok(published()));
    const { client } = await openExperience(experience(), api);
    client.setQueryData(['experiences', 'es'], []);
    expect(screen.getByText('Borrador')).toBeVisible();
    api.on(GET, ok(published()));

    await userEvent.dblClick(button('Publicar'));

    await expectStatus('Se publicó «Acme».');
    expect(writes(api)).toEqual([[PATCH, { status: 'published' }]]);
    expect(screen.getByText('Publicada')).toBeVisible();
    expect(button('Despublicar')).toHaveFocus();
    const link = screen.getByRole('link', { name: 'Ver en el sitio ↗ (se abre en otra pestaña)' });
    expect(link).toHaveAttribute('href', '/es#experiencia');
    expect(client.getQueryState(['experiences', 'es'])?.isInvalidated).toBe(true);
  });

  it('needs no image', async () => {
    const api = mockLookups().on(PATCH, ok(published()));
    await openExperience(experience({ images: [] }), api);
    await click('Publicar');
    await expectStatus('Se publicó «Acme».');
  });

  it('lists the missing fields, each with a link, without sending anything', async () => {
    const { api } = await openExperience(experience({ roleEn: null, descriptionEs: '  ' }));
    await click('Publicar');

    const summary = (await screen.findByText('Para publicar falta completar:')).closest(
      '[role="alert"]',
    ) as HTMLElement;
    expect(summary).toHaveFocus();
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Descripción', 'Role']);
    expect(writes(api)).toEqual([]);
  });

  it('asks to save first if there are changes', async () => {
    const { api } = await openExperience(experience());
    await replace('Puesto', 'Otro');
    await click('Publicar');

    await expectAlert('Hay cambios sin guardar. Guardalos antes de publicar.');
    expect(writes(api)).toEqual([]);
  });

  it('shows what the server says is missing, and reloads', async () => {
    const api = mockLookups().on(
      PATCH,
      apiError(422, 'INCOMPLETE_TRANSLATION', { missing: ['descriptionEn'] }),
    );
    await openExperience(experience(), api);
    await click('Publicar');

    await screen.findByText('Para publicar falta completar:');
    expect(screen.getByRole('link', { name: 'Description' })).toBeVisible();
    await waitFor(() => expect(count(api, GET)).toBe(2));
  });

  it('ignores more clicks while it is being sent', async () => {
    const api = mockLookups().on(PATCH, hang);
    await openExperience(experience(), api);
    await click('Publicar');

    const busy = await screen.findByRole('button', { name: 'Un momento…' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(busy).toHaveFocus();
    await userEvent.click(busy);
    await click('Desactivar');
    expect(writes(api)).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('can be retried after a failure', async () => {
    const api = mockLookups().on(PATCH, networkError(), ok(published()));
    await openExperience(experience(), api);
    await click('Publicar');
    await expectAlert('No se pudo conectar con el servidor.');

    api.on(GET, ok(published()));
    await click('Reintentar');
    await expectStatus('Se publicó «Acme».');
  });

  it('can be undone, and says that a deactivated one stays off the site', async () => {
    const api = mockLookups().on(PATCH, ok(experience()));
    await openExperience(published(), api);
    api.on(GET, ok(experience()));
    await click('Despublicar');
    await expectStatus('«Acme» volvió a borrador y ya no se ve en el sitio.');
    expect(writes(api)).toEqual([[PATCH, { status: 'draft' }]]);

    const result = published({ deactivatedAt: NOW });
    api.on(PATCH, ok(result)).on(GET, ok(result));
    await click('Publicar');
    await expectStatus('«Acme» quedó publicada, pero no se ve en el sitio hasta que la reactives.');
    expect(screen.getByText('Desactivada (publicada)')).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Ver en el sitio/ })).toBeNull();
  });
});

describe('deactivating and reactivating an experience from the form', () => {
  it('asks first, naming the experience, and keeps what is in the form', async () => {
    const result = experience({ deactivatedAt: NOW });
    const api = mockLookups().on(DEACTIVATE, ok(result));
    const { client } = await openExperience(experience(), api);
    client.setQueryData(['experiences', 'es'], []);
    api.on(GET, ok(result));
    await replace('Lugar', 'Otro');
    await click('Desactivar');

    expect(screen.getByRole('dialog', { name: 'Desactivar «Acme»' })).toBeVisible();
    expect(
      dialog().getByText(
        'No se borra, pero deja de verse en el sitio. Podés editarla o reactivarla cuando quieras.',
      ),
    ).toBeVisible();
    await userEvent.click(dialog().getByRole('button', { name: 'Desactivar' }));

    await expectStatus('Se desactivó «Acme».');
    expect(writes(api)).toEqual([[DEACTIVATE, undefined]]);
    expect(screen.getByText('Desactivada (borrador)')).toBeVisible();
    expect(button('Reactivar')).toBeVisible();
    expect(field('Lugar')).toHaveValue('Otro');
    expect(client.getQueryState(['experiences', 'es'])?.isInvalidated).toBe(true);
  });

  it('does nothing when it is cancelled', async () => {
    const { api } = await openExperience(experience());
    await click('Desactivar');
    await userEvent.click(dialog().getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Desactivar')).toHaveFocus();
    expect(writes(api)).toEqual([]);
  });

  it('reactivates a published one without images', async () => {
    const result = published();
    const api = mockLookups().on(REACTIVATE, ok(result));
    await openExperience(published({ deactivatedAt: NOW }), api);
    api.on(GET, ok(result));
    await click('Reactivar');
    await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

    await expectStatus('Se reactivó «Acme».');
    expect(button('Desactivar')).toBeVisible();
  });

  it.each([
    [
      'Desactivar',
      null,
      DEACTIVATE,
      'EXPERIENCE_ALREADY_DEACTIVATED',
      'Esta experiencia ya estaba desactivada',
    ],
    [
      'Reactivar',
      NOW,
      REACTIVATE,
      'EXPERIENCE_NOT_DEACTIVATED',
      'Esta experiencia ya estaba activa',
    ],
  ])(
    '%s: says when it was already done, and reloads',
    async (action, deactivatedAt, route, code, message) => {
      const api = mockLookups().on(route, apiError(409, code));
      await openExperience(experience({ deactivatedAt }), api);
      api.on(GET, ok(experience({ deactivatedAt: deactivatedAt ? null : NOW })));
      await click(action);
      await userEvent.click(dialog().getByRole('button', { name: action }));

      await expectAlert(message);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        await screen.findByRole('button', {
          name: action === 'Desactivar' ? 'Reactivar' : 'Desactivar',
        }),
      ).toBeVisible();
    },
  );
});

describe('images of an experience', () => {
  it('has no cover, reorders through its own endpoint, and refreshes the public site', async () => {
    const api = mockLookups().on(`PUT ${IMAGES}/order`, ok([image(52), image(51)]));
    const { client } = await openExperience(published({ images: [image(51), image(52)] }), api);
    client.setQueryData(['experiences', 'es'], []);

    const section = screen.getByRole('region', { name: 'Imágenes (2 de 12)' });
    expect(within(section).queryByText('★ Portada')).toBeNull();
    expect(within(section).queryByRole('button', { name: /^Usar como portada/ })).toBeNull();

    await userEvent.click(button('Mover después la imagen 1'));

    await expectStatus('Imagen movida a la posición 2 de 2');
    expect(writes(api)).toEqual([[`PUT ${IMAGES}/order`, { imageIds: [52, 51] }]]);
    // The focus stays on the same button, now of the last image, where it cannot go further.
    const moved = button('Mover después la imagen 2');
    await waitFor(() => expect(moved).toHaveFocus());
    expect(moved).toHaveAttribute('aria-disabled', 'true');
    expect(client.getQueryState(['experiences', 'es'])?.isInvalidated).toBe(true);
    // The experience itself is not asked for again: the answer already has the new order.
    expect(count(api, GET)).toBe(1);
  });

  it('can lose its only image even when it is published and active', async () => {
    const api = mockLookups().on(`DELETE ${IMAGES}/51`, ok(null));
    await openExperience(published({ images: [image(51)] }), api);

    const remove = button('Quitar imagen 1');
    expect(remove).toHaveAttribute('aria-disabled', 'false');
    expect(remove).not.toHaveAccessibleDescription();
    await userEvent.click(remove);
    await userEvent.click(dialog().getByRole('button', { name: 'Quitar imagen' }));

    await expectStatus('Se quitó la imagen 1.');
    expect(writes(api)).toEqual([[`DELETE ${IMAGES}/51`, undefined]]);
  });

  it('asks before leaving with an unsaved alternative text', async () => {
    const { router } = await openExperience(experience({ images: [image(51)] }));
    await userEvent.type(field('Texto alternativo (español)'), 'Oficina');
    await userEvent.click(screen.getByRole('link', { name: '← Experiencia' }));

    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await userEvent.click(dialog().getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe('/admin/experiences/4');
  });
});
