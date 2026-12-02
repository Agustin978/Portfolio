import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AdminCategory } from '../../src/services/admin/categories.service';
import type {
  AdminProject,
  AdminProjectImage,
  AdminProjectRow,
} from '../../src/services/admin/projects.service';
import type { AdminTechnology } from '../../src/services/admin/technologies.service';
import { mockSignedIn, signedIn } from '../helpers/admin';
import { apiError, hang, networkError, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const NOW = '2026-10-21T15:30:00.000Z';
const COVER_MESSAGE =
  'Este proyecto necesita una portada. Subí una imagen antes de publicarlo o reactivarlo';
const LOCKED = 'El slug no se puede cambiar porque el proyecto ya se publicó';

const category = (id: number, nameEs: string): AdminCategory => ({
  id,
  slug: `categoria-${id}`,
  nameEs,
  nameEn: `Category ${id}`,
  sortOrder: 0,
  projectsCount: 0,
});
const categories = [category(1, 'Web'), category(2, 'IA')];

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

const cover: AdminProjectImage = {
  id: 31,
  url: 'https://res.cloudinary.com/demo/image/upload/v1/demo.webp',
  width: 1600,
  height: 900,
  altEs: null,
  altEn: null,
  sortOrder: 0,
  isCover: true,
};

// A complete draft with its cover, never published.
const project = (overrides: Partial<AdminProject> = {}): AdminProject => ({
  id: 12,
  slug: 'rucvm',
  categoryId: 1,
  titleEs: 'RUCVM',
  titleEn: 'RUCVM EN',
  summaryEs: 'Resumen',
  summaryEn: 'Summary',
  descriptionEs: 'Uno\n\nDos',
  descriptionEn: 'One\n\nTwo',
  repoUrl: null,
  liveUrl: null,
  startedAt: '2024-03-05',
  endedAt: null,
  status: 'draft',
  isFeatured: false,
  sortOrder: 0,
  publishedAt: null,
  deactivatedAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  // Out of order on purpose: the server does not sort them.
  technologyIds: [7, 5],
  images: [cover],
  ...overrides,
});
const publishedProject = (overrides: Partial<AdminProject> = {}) =>
  project({ status: 'published', publishedAt: NOW, ...overrides });

const row = (overrides: Partial<AdminProjectRow> = {}): AdminProjectRow => ({
  id: 12,
  slug: 'rucvm',
  categoryId: 1,
  titleEs: 'RUCVM',
  titleEn: 'RUCVM EN',
  status: 'published',
  isFeatured: false,
  sortOrder: 3,
  publishedAt: NOW,
  deactivatedAt: null,
  updatedAt: NOW,
  ...overrides,
});

const ACTIVE = 'GET /admin/projects?includeDeactivated=false';
const ALL = 'GET /admin/projects?includeDeactivated=true';
const CATEGORIES = 'GET /admin/project-categories';
const TECHNOLOGIES = 'GET /admin/technologies';
const GET = 'GET /admin/projects/12';
const PATCH = 'PATCH /admin/projects/12';
const POST = 'POST /admin/projects';
const DEACTIVATE = 'PATCH /admin/projects/12/deactivate';
const REACTIVATE = 'PATCH /admin/projects/12/reactivate';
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

const mockLookups = () =>
  mockSignedIn().on(CATEGORIES, ok(categories)).on(TECHNOLOGIES, ok(technologies));

async function openList(api: Api, rows: AdminProjectRow[] = [row()]) {
  api.on(ACTIVE, ok(rows));
  const view = renderSite('/admin/projects');
  await screen.findByRole('table', { name: 'Proyectos' }, slow);
  return view;
}

async function openNew(api: Api = mockLookups()) {
  const view = renderSite('/admin/projects/new');
  await screen.findByLabelText('Slug', {}, slow);
  return { ...view, api };
}

async function openProject(data: AdminProject, api: Api = mockLookups()) {
  api.on(GET, ok(data));
  const view = renderSite('/admin/projects/12');
  await screen.findByLabelText('Slug', {}, slow);
  return { ...view, api };
}

async function replace(label: string, value: string) {
  await userEvent.clear(field(label));
  if (value) await userEvent.type(field(label), value);
}

describe('project list', () => {
  it('shows the category by its name, the status as text, and the project in its actions', async () => {
    await openList(mockLookups(), [
      row(),
      row({ id: 13, slug: 'sin-titulo', titleEs: null, titleEn: null, status: 'draft' }),
      row({ id: 14, titleEs: null, titleEn: 'Only English', categoryId: 99 }),
    ]);

    const table = screen.getByRole('table', { name: 'Proyectos' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Título', 'Estado', 'Categoría', 'Orden', 'Acciones']);

    const cells = (name: RegExp) =>
      within(within(table).getByRole('row', { name }))
        .getAllByRole('cell')
        .slice(0, 3)
        .map((td) => td.textContent);
    await waitFor(() => expect(cells(/^RUCVM /)).toEqual(['Publicado', 'Web', '3']));
    // A draft may have no title yet.
    expect(cells(/^sin-titulo /)).toEqual(['Borrador', 'Web', '3']);
    expect(cells(/^Only English /)).toEqual(['Publicado', 'No disponible', '3']);

    expect(screen.getByRole('link', { name: 'Editar RUCVM' })).toHaveAttribute(
      'href',
      '/admin/projects/12',
    );
    expect(screen.getByRole('link', { name: 'Nuevo proyecto' })).toHaveAttribute(
      'href',
      '/admin/projects/new',
    );
    // Only a deactivated one can be reactivated.
    expect(screen.queryByRole('button', { name: /^Reactivar/ })).toBeNull();
  });

  it('still shows the projects when the categories cannot load', async () => {
    const api = mockSignedIn().on(CATEGORIES, apiError(500, 'INTERNAL_ERROR'));
    await openList(api);

    expect(await screen.findByText('No disponible')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the deactivated ones on request, and keeps that in the URL', async () => {
    const api = mockLookups().on(
      ALL,
      ok([
        row(),
        row({ id: 13, titleEs: 'Tesis', deactivatedAt: NOW }),
        row({ id: 14, titleEs: 'Idea', status: 'draft', deactivatedAt: NOW }),
      ]),
    );
    const { router } = await openList(api);
    expect(field('Mostrar desactivados')).not.toBeChecked();

    await userEvent.click(field('Mostrar desactivados'));

    expect(await screen.findByText('Desactivado (publicado)')).toBeVisible();
    expect(screen.getByText('Desactivado (borrador)')).toBeVisible();
    expect(button('Reactivar Tesis')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reactivar RUCVM' })).toBeNull();
    expect(router.state.location.search).toBe('?deactivated=1');
    expect(field('Mostrar desactivados')).toHaveFocus();

    await userEvent.click(field('Mostrar desactivados'));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.queryByText('Desactivado (publicado)')).toBeNull();
  });

  it('opens with them when the URL says so', async () => {
    mockLookups().on(ALL, ok([row({ deactivatedAt: NOW })]));
    renderSite('/admin/projects?deactivated=1');

    expect(await screen.findByText('Desactivado (publicado)', {}, slow)).toBeVisible();
    expect(field('Mostrar desactivados')).toBeChecked();
  });

  it('has loading, empty and error states', async () => {
    const api = mockLookups().on(ACTIVE, hang);
    const loading = renderSite('/admin/projects');
    await heading('Proyectos');
    expect(statuses()).toContain('Cargando…');
    loading.unmount();

    api.on(ACTIVE, ok([])).on(ALL, ok([]));
    const empty = renderSite('/admin/projects');
    expect(await screen.findByText(/^No hay proyectos activos\./, {}, slow)).toBeVisible();
    await userEvent.click(field('Mostrar desactivados'));
    expect(await screen.findByText(/^Todavía no hay proyectos\./)).toBeVisible();
    empty.unmount();

    api.on(ACTIVE, apiError(500, 'INTERNAL_ERROR'), ok([row()]));
    renderSite('/admin/projects');
    expect(await screen.findByRole('alert', {}, slow)).toHaveTextContent(
      'El servidor tuvo un problema.',
    );
    await click('Reintentar');
    expect(await screen.findByRole('table', { name: 'Proyectos' })).toBeVisible();
    await expectHeadingFocus('Proyectos');
  });

  describe('reactivating', () => {
    async function openDeactivated(overrides: Partial<AdminProjectRow> = {}) {
      const api = mockLookups().on(
        ALL,
        ok([row({ deactivatedAt: NOW, ...overrides })]),
        ok([row(overrides)]),
      );
      renderSite('/admin/projects?deactivated=1');
      await userEvent.click(await screen.findByRole('button', { name: 'Reactivar RUCVM' }, slow));
      return api;
    }

    it('names the project, says what will happen, and moves the focus when its button goes', async () => {
      const api = (await openDeactivated()).on(REACTIVATE, ok(publishedProject()));
      expect(screen.getByRole('dialog', { name: 'Reactivar «RUCVM»' })).toBeVisible();
      expect(
        dialog().getByText('Está publicado, así que vuelve a verse en el sitio.'),
      ).toBeVisible();
      expect(writes(api)).toEqual([]);

      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

      await expectStatus('Se reactivó «RUCVM».');
      expect(writes(api)).toEqual([[REACTIVATE, undefined]]);
      await waitFor(() => expect(screen.queryByRole('button', { name: /^Reactivar/ })).toBeNull());
      await expectHeadingFocus('Proyectos');
    });

    it('says that a draft stays off the site', async () => {
      await openDeactivated({ status: 'draft' });
      expect(dialog().getByText(/^Es un borrador: no se ve en el sitio/)).toBeVisible();
    });

    it('cannot reactivate a published project without a cover', async () => {
      (await openDeactivated()).on(REACTIVATE, apiError(422, 'MISSING_COVER'));
      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

      expect(await dialog().findByRole('alert')).toHaveTextContent(COVER_MESSAGE);
      // Trying again would give the same answer.
      expect(dialog().queryByRole('button', { name: 'Reactivar' })).toBeNull();
      expect(dialog().getByRole('button', { name: 'Cerrar' })).toHaveFocus();
    });

    it.each([
      [409, 'PROJECT_NOT_DEACTIVATED', 'Este proyecto ya estaba activo'],
      [404, 'PROJECT_NOT_FOUND', 'Este proyecto ya no existe'],
    ])('%i %s closes the dialog, says so and reloads', async (status, code, message) => {
      const api = (await openDeactivated()).on(REACTIVATE, apiError(status, code));
      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

      await expectAlert(message);
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(count(api, ALL)).toBe(2));
    });

    it('can be tried again after a network failure', async () => {
      (await openDeactivated()).on(REACTIVATE, networkError(), ok(publishedProject()));
      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));
      expect(await dialog().findByRole('alert')).toHaveTextContent('No se pudo conectar');

      await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));
      await expectStatus('Se reactivó «RUCVM».');
    });
  });
});

describe('new project', () => {
  it('has every field, with the images disabled until it is saved', async () => {
    const { container } = await openNew();
    expect(await heading('Nuevo proyecto')).toBeVisible();

    for (const name of [
      'Slug',
      'Categoría',
      'Orden',
      'Destacado',
      'Inicio',
      'Fin',
      'Código (URL)',
      'Demo (URL)',
    ]) {
      expect(
        within(screen.getByRole('group', { name: 'Datos generales' })).getByLabelText(name),
      ).toBeVisible();
    }
    expect(field('Destacado')).not.toBeChecked();
    expect(field('Orden')).toHaveValue('0');
    expect(field('Fin')).toHaveAccessibleDescription(
      /«Actualidad», pero solo si hay una fecha de inicio/,
    );
    expect(field('Inicio')).toHaveAttribute('type', 'date');

    const spanish = screen.getByRole('group', { name: /^Español/ });
    const english = screen.getByRole('group', { name: /^English/ });
    expect(spanish).not.toHaveAttribute('lang');
    expect(english).toHaveAttribute('lang', 'en');
    for (const [block, name, counter] of [
      [spanish, 'Título', '0/160'],
      [spanish, 'Resumen', '0/400'],
      [spanish, 'Descripción', /0\/8000$/],
      [english, 'Title', '0/160'],
      [english, 'Summary', '0/400'],
      [english, 'Description', /0\/8000$/],
    ] as const) {
      expect(within(block).getByLabelText(name)).toHaveAccessibleDescription(counter);
    }
    expect(field('Slug')).toHaveAccessibleDescription(/0\/80$/);

    const images = screen.getByRole('region', { name: 'Imágenes' });
    expect(images).toHaveTextContent('Guardá el proyecto para poder subir imágenes');
    expect(within(images).queryByRole('button')).toBeNull();
    // It starts as a draft: there is nothing to publish or deactivate yet.
    expect(screen.queryByRole('button', { name: 'Publicar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Desactivar' })).toBeNull();
    for (const control of container.querySelectorAll('a, button')) {
      expect(control).toHaveAccessibleName(/\S/);
    }
  });

  it('groups the technologies, and leaves out the empty groups', async () => {
    await openNew();
    const group = screen.getByRole('group', { name: 'Tecnologías' });

    expect(
      within(within(group).getByRole('group', { name: 'Desarrollo' }))
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ).toEqual(['Laravel', 'React']);
    expect(within(group).getByRole('group', { name: 'Datos' })).toBeVisible();
    expect(within(group).queryByRole('group', { name: 'Otros' })).toBeNull();
  });

  it('proposes the slug from the title in Spanish', async () => {
    await openNew();
    await userEvent.type(field('Título'), '¡Gestión de Años: Ñandú 2.0!');
    expect(field('Slug')).toHaveValue('gestion-de-anos-nandu-2-0');

    await replace('Título', 'Otro');
    expect(field('Slug')).toHaveValue('otro');
    // Only the one in Spanish.
    await userEvent.type(field('Title'), 'Another');
    expect(field('Slug')).toHaveValue('otro');
  });

  it('leaves alone a slug that was typed', async () => {
    await openNew();
    await userEvent.type(field('Título'), 'Uno');
    await replace('Slug', 'el-mio');
    await userEvent.type(field('Título'), ' dos');
    expect(field('Slug')).toHaveValue('el-mio');
  });

  it('clears the error of an empty slug when it proposes one', async () => {
    await openNew();
    await userEvent.click(field('Slug'));
    await userEvent.tab();
    await waitFor(() => expect(field('Slug')).toHaveAttribute('aria-invalid', 'true'));

    await userEvent.type(field('Título'), 'Uno');
    await waitFor(() => expect(field('Slug')).toHaveAttribute('aria-invalid', 'false'));
  });

  it('is created as a draft, and then opens to keep editing', async () => {
    const created = project({ images: [], technologyIds: [5, 7] });
    const api = mockLookups()
      .on(POST, ok(created, {}, 201))
      .on(GET, ok(created));
    const { router } = await openNew(api);

    await userEvent.type(field('Título'), ' RUCVM ');
    await userEvent.selectOptions(field('Categoría'), 'Web');
    await userEvent.click(field('Destacado'));
    fireEvent.change(field('Inicio'), { target: { value: '2024-03-05' } });
    // Ticked in the opposite order: they are always sent sorted.
    await userEvent.click(field('PostgreSQL'));
    await userEvent.click(field('Laravel'));
    await userEvent.dblClick(button('Crear borrador'));

    const title = await heading('Editar proyecto: RUCVM');
    expect(writes(api)).toEqual([
      [
        POST,
        {
          slug: 'rucvm',
          categoryId: 1,
          sortOrder: 0,
          isFeatured: true,
          startedAt: '2024-03-05',
          endedAt: null,
          repoUrl: null,
          liveUrl: null,
          technologyIds: [5, 7],
          titleEs: 'RUCVM',
          summaryEs: null,
          descriptionEs: null,
          titleEn: null,
          summaryEn: null,
          descriptionEn: null,
        },
      ],
    ]);
    expect(router.state.location.pathname).toBe('/admin/projects/12');
    // It replaced the empty form, and did not ask about unsaved changes.
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(title).toHaveFocus());
    await expectStatus('Se creó el borrador «RUCVM».');
    // Reloading the page must not say it again.
    await waitFor(() => expect(router.state.location.state).toBeNull());
    await expectStatus('Se creó el borrador «RUCVM».');
  });

  it('focuses the summary, with a link to each field', async () => {
    const { api } = await openNew();
    await click('Crear borrador');

    const link = await screen.findByRole('link', { name: 'Slug: Completá este campo.' });
    expect(link.closest('[role="alert"]')).toHaveFocus();
    await userEvent.click(
      screen.getByRole('link', { name: 'Categoría: Elegí una opción de la lista.' }),
    );
    expect(field('Categoría')).toHaveFocus();
    expect(writes(api)).toEqual([]);
  });

  it.each([
    [true, 'Ese slug ya lo usa un proyecto desactivado'],
    [false, 'Ese slug ya está en uso'],
    [null, 'Ese slug ya está en uso'],
  ])('says who has a taken slug (deactivated: %s)', async (deactivated, message) => {
    const api = mockLookups().on(
      POST,
      apiError(409, 'SLUG_TAKEN', { slug: ['is already in use'], deactivated }),
    );
    await openNew(api);
    await userEvent.type(field('Título'), 'RUCVM');
    await userEvent.selectOptions(field('Categoría'), 'Web');
    await click('Crear borrador');

    const link = await screen.findByRole('link', { name: `Slug: ${message}` });
    await waitFor(() => expect(link.closest('[role="alert"]')).toHaveFocus());
    expect(field('Slug')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Slug')).toHaveAccessibleDescription(new RegExp(`^${message}`));
    expect(field('Título')).toHaveValue('RUCVM');
  });

  it('marks a category that no longer exists, and lets it be changed', async () => {
    const api = mockLookups()
      .on(CATEGORIES, ok(categories), ok([categories[1]]))
      .on(
        POST,
        apiError(422, 'INVALID_REFERENCE', { categoryId: ['does not exist'] }),
        ok(project(), {}, 201),
      )
      .on(GET, ok(project()));
    await openNew(api);
    await userEvent.type(field('Título'), 'RUCVM');
    await userEvent.selectOptions(field('Categoría'), 'Web');
    await click('Crear borrador');

    expect(
      await screen.findByRole('link', { name: 'Categoría: La categoría elegida ya no existe' }),
    ).toBeVisible();
    // What the select shows is what would be sent.
    expect(await screen.findByRole('option', { name: 'Ya no existe (n.º 1)' })).toBeInTheDocument();
    expect(field('Categoría')).toHaveDisplayValue('Ya no existe (n.º 1)');

    await userEvent.selectOptions(field('Categoría'), 'IA');
    await click('Crear borrador');
    await heading('Editar proyecto: RUCVM');
    expect(writes(api)[1]?.[1]).toMatchObject({ categoryId: 2 });
  });

  it('marks a technology that no longer exists, and lets it be taken out', async () => {
    const api = mockLookups()
      .on(TECHNOLOGIES, ok(technologies), ok(technologies.slice(1)))
      .on(
        POST,
        apiError(422, 'INVALID_REFERENCE', { technologyIds: ['do not exist'] }),
        ok(project(), {}, 201),
      )
      .on(GET, ok(project()));
    await openNew(api);
    await userEvent.type(field('Título'), 'RUCVM');
    await userEvent.selectOptions(field('Categoría'), 'Web');
    await userEvent.click(field('Laravel'));
    await userEvent.click(field('React'));
    await click('Crear borrador');

    const message = 'Alguna de las tecnologías elegidas ya no existe';
    await userEvent.click(await screen.findByRole('link', { name: `Tecnologías: ${message}` }));
    const group = screen.getByRole('group', { name: 'Tecnologías' });
    expect(group).toHaveFocus();
    expect(group).toHaveAccessibleDescription(message);

    await userEvent.click(await screen.findByLabelText('Ya no existe (n.º 5)'));
    await waitFor(() => expect(screen.queryByLabelText('Ya no existe (n.º 5)')).toBeNull());
    await click('Crear borrador');
    await heading('Editar proyecto: RUCVM');
    expect(writes(api)[1]?.[1]).toMatchObject({ technologyIds: [6] });
  });

  it('explains what to do when there are no categories or technologies', async () => {
    await openNew(mockSignedIn().on(CATEGORIES, ok([])).on(TECHNOLOGIES, ok([])));

    expect(field('Categoría')).toHaveAccessibleDescription(/^Todavía no hay categorías\./);
    expect(screen.getByText(/^Todavía no hay tecnologías\./)).toBeVisible();
  });

  it('can retry when the categories fail to load', async () => {
    mockLookups().on(CATEGORIES, apiError(500, 'INTERNAL_ERROR'), ok(categories));
    renderSite('/admin/projects/new');
    await screen.findByRole('alert', {}, slow);

    await click('Reintentar');
    expect(await screen.findByLabelText('Slug')).toBeVisible();
    await expectHeadingFocus('Nuevo proyecto');
  });

  it('asks before leaving with unsaved changes', async () => {
    const { router } = await openNew();
    await userEvent.type(field('Título'), 'A');
    await userEvent.click(screen.getByRole('link', { name: '← Proyectos' }));

    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await userEvent.click(dialog().getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe('/admin/projects/new');
    expect(field('Título')).toHaveValue('A');
  });
});

describe('editing a project', () => {
  it('sends only what changed, stays open, and refreshes the panel and the public site', async () => {
    const changed = project({ titleEs: 'Nuevo', technologyIds: [5] });
    const api = mockLookups().on(PATCH, ok(changed));
    const { client } = await openProject(project(), api);
    client.setQueryData(['projects', 'es'], []);
    api.on(GET, ok(changed));

    expect(field('PostgreSQL')).toBeChecked();
    expect(field('React')).not.toBeChecked();
    await replace('Título', ' Nuevo ');
    // Only before it is created.
    expect(field('Slug')).toHaveValue('rucvm');
    await userEvent.click(field('PostgreSQL'));
    await click('Guardar cambios');

    await expectStatus('Se guardó «Nuevo».');
    expect(writes(api)).toEqual([[PATCH, { titleEs: 'Nuevo', technologyIds: [5] }]]);
    expect(await heading('Editar proyecto: Nuevo')).toBeVisible();
    expect(button('Guardar cambios')).toHaveFocus();
    expect(client.getQueryState(['projects', 'es'])?.isInvalidated).toBe(true);
    await waitFor(() => expect(count(api, GET)).toBe(2));

    await click('Guardar cambios');
    await expectStatus('No había cambios para guardar.');
    expect(writes(api)).toHaveLength(1);
  });

  it('does not take the order of the technologies as a change', async () => {
    const { api } = await openProject(project());
    for (const name of ['Laravel', 'Laravel', 'React', 'React']) await userEvent.click(field(name));
    await click('Guardar cambios');

    await expectStatus('No había cambios para guardar.');
    expect(writes(api)).toEqual([]);
  });

  it('can clear the technologies and the dates', async () => {
    const api = mockLookups().on(PATCH, ok(project({ technologyIds: [], startedAt: null })));
    await openProject(project(), api);
    await userEvent.click(field('Laravel'));
    await userEvent.click(field('PostgreSQL'));
    fireEvent.change(field('Inicio'), { target: { value: '' } });
    await click('Guardar cambios');

    await expectStatus('Se guardó «RUCVM».');
    expect(writes(api)).toEqual([[PATCH, { startedAt: null, technologyIds: [] }]]);
  });

  it('does not take half a date for an empty one', async () => {
    const { api } = await openProject(project());
    // What a browser does when only part of the date is left.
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

  it('can change the slug until the first publication', async () => {
    await openProject(project());
    expect(field('Slug')).not.toHaveAttribute('readonly');
    expect(field('Slug')).toHaveAccessibleDescription(/Se puede cambiar hasta que lo publiques/);
  });

  it.each([
    ['published', publishedProject()],
    ['back to draft', project({ publishedAt: NOW })],
  ])('locks the slug after it, and says why (%s)', async (_, data) => {
    await openProject(data);
    expect(field('Slug')).toHaveAttribute('readonly');
    expect(field('Slug')).toHaveAccessibleDescription(new RegExp(`^${LOCKED}`));
    await userEvent.type(field('Slug'), 'x');
    expect(field('Slug')).toHaveValue('rucvm');
  });

  it('restores and locks the slug if the project was published somewhere else', async () => {
    const api = mockLookups().on(
      PATCH,
      apiError(409, 'SLUG_LOCKED'),
      ok(publishedProject({ summaryEs: 'Otro' })),
    );
    await openProject(project(), api);
    api.on(GET, ok(publishedProject()));
    await replace('Slug', 'otro');
    await replace('Resumen', 'Otro');
    await click('Guardar cambios');

    expect(
      await screen.findByRole('link', {
        name: 'Slug: El proyecto ya se había publicado: el slug volvió al valor anterior.',
      }),
    ).toBeVisible();
    expect(field('Slug')).toHaveValue('rucvm');
    expect(field('Resumen')).toHaveValue('Otro');
    await waitFor(() => expect(field('Slug')).toHaveAttribute('readonly'));
    expect(screen.getByText('Publicado')).toBeVisible();

    await click('Guardar cambios');
    await waitFor(() => expect(writes(api)[1]).toEqual([PATCH, { summaryEs: 'Otro' }]));
  });

  it('lists what is missing if a published project would end up incomplete', async () => {
    const api = mockLookups().on(
      PATCH,
      apiError(422, 'INCOMPLETE_TRANSLATION', { missing: ['titleEn'] }),
    );
    await openProject(publishedProject(), api);
    await replace('Title', '');
    await click('Guardar cambios');

    const summary = (await screen.findByText('Para publicar falta completar:')).closest(
      '[role="alert"]',
    );
    await waitFor(() => expect(summary).toHaveFocus());
    await userEvent.click(screen.getByRole('link', { name: 'Title' }));
    expect(field('Title')).toHaveFocus();
    // Nothing was saved, and nothing that was typed is lost.
    expect(field('Title')).toHaveValue('');
    expect(statuses()).not.toContain('Se guardó «RUCVM».');
  });

  it('marks each language that is incomplete, while typing', async () => {
    await openProject(project({ summaryEn: null }));
    expect(screen.getByRole('group', { name: 'Español' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'English Incompleto' })).toBeVisible();
    expect(screen.getByText('Incompleto')).toHaveAttribute('lang', 'es');

    await userEvent.type(field('Summary'), 'Summary');
    expect(screen.getByRole('group', { name: 'English' })).toBeVisible();
    await replace('Título', '   ');
    expect(screen.getByRole('group', { name: 'Español Incompleto' })).toBeVisible();
  });

  it('keeps what was typed when the session expires, and saves after signing in again', async () => {
    const api = mockLookups()
      .on(PATCH, apiError(401, 'UNAUTHENTICATED'), ok(project({ titleEs: 'Nuevo' })))
      .on('POST /auth/login', signedIn());
    await openProject(project(), api);
    await replace('Título', 'Nuevo');
    await click('Guardar cambios');

    expect(await screen.findByRole('dialog', { name: 'Tu sesión venció' })).toBeVisible();
    await userEvent.type(dialog().getByLabelText('Contraseña'), 'una-contraseña-de-prueba');
    await userEvent.click(dialog().getByRole('button', { name: 'Iniciar sesión y seguir' }));

    await expectStatus('Se guardó «Nuevo».');
    expect(count(api, PATCH)).toBe(2);
  });

  it('goes back to the list if the project no longer exists, without asking', async () => {
    const api = mockLookups()
      .on(PATCH, apiError(404, 'PROJECT_NOT_FOUND'))
      .on(ACTIVE, ok([row({ id: 13, titleEs: 'Otro' })]));
    const { router } = await openProject(project(), api);
    await replace('Título', 'Nuevo');
    await click('Guardar cambios');

    await expectHeadingFocus('Proyectos');
    expect(screen.queryByRole('dialog')).toBeNull();
    await expectAlert('Este proyecto ya no existe');
    expect(router.state.location.pathname).toBe('/admin/projects');
  });

  it('does the same when it opens on one that does not exist', async () => {
    mockLookups().on(GET, apiError(404, 'PROJECT_NOT_FOUND')).on(ACTIVE, ok([]));
    renderSite('/admin/projects/12');

    await heading('Proyectos');
    await expectAlert('Este proyecto ya no existe');
  });

  it.each(['abc', '0', '1.5', '12345678901'])('does not ask the API for "%s"', async (id) => {
    const api = mockLookups();
    renderSite(`/admin/projects/${id}`);

    await heading('Pantalla no encontrada');
    expect(api.calls.filter(({ route }) => route.includes('/admin/projects'))).toEqual([]);
  });
});

describe('publishing', () => {
  it('only sends the status, then links to the site and locks the slug', async () => {
    const api = mockLookups().on(PATCH, ok(publishedProject()));
    const { client } = await openProject(project(), api);
    client.setQueryData(['projects', 'es'], []);
    expect(screen.getByText('Borrador')).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Ver en el sitio/ })).toBeNull();
    api.on(GET, ok(publishedProject()));

    await userEvent.dblClick(button('Publicar'));

    await expectStatus('Se publicó «RUCVM».');
    expect(writes(api)).toEqual([[PATCH, { status: 'published' }]]);
    expect(screen.getByText('Publicado')).toBeVisible();
    expect(button('Despublicar')).toHaveFocus();
    expect(field('Slug')).toHaveAttribute('readonly');
    const link = screen.getByRole('link', { name: 'Ver en el sitio ↗ (se abre en otra pestaña)' });
    expect(link).toHaveAttribute('href', '/es/projects/rucvm');
    expect(link).toHaveAttribute('target', '_blank');
    expect(client.getQueryState(['projects', 'es'])?.isInvalidated).toBe(true);
  });

  it('brings its messages into view, since they push the buttons down', async () => {
    const scrolled: (string | null)[] = [];
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
      options,
    ) {
      expect(options).toEqual({ block: 'nearest' });
      scrolled.push(this.textContent);
      // What browsers return now. An effect that returned it would break when the alert goes.
      return Promise.resolve() as unknown as undefined;
    });
    try {
      const api = mockLookups().on(PATCH, networkError(), ok(publishedProject()));
      await openProject(project(), api);
      expect(scrolled).toEqual([]);

      await click('Publicar');
      await expectAlert('No se pudo conectar con el servidor.');
      expect(scrolled.at(-1)).toContain('No se pudo conectar con el servidor.');

      api.on(GET, ok(publishedProject()));
      await click('Reintentar');
      await expectStatus('Se publicó «RUCVM».');
      expect(scrolled.at(-1)).toBe('Se publicó «RUCVM».');
      // The alert went away without breaking the screen.
      expect(screen.queryByText(/No se pudo conectar con el servidor/)).toBeNull();
      expect(button('Despublicar')).toBeVisible();
    } finally {
      scroll.mockRestore();
    }
  });

  it('ignores more clicks while it is being sent', async () => {
    const api = mockLookups().on(PATCH, hang);
    await openProject(project(), api);
    await click('Publicar');

    const busy = await screen.findByRole('button', { name: 'Un momento…' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(busy).toHaveFocus();
    await userEvent.click(busy);
    await click('Desactivar');
    expect(writes(api)).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks to save first if there are changes', async () => {
    const { api } = await openProject(project());
    await replace('Título', 'Nuevo');
    await click('Publicar');

    await expectAlert('Hay cambios sin guardar. Guardalos antes de publicar.');
    expect(writes(api)).toEqual([]);
    expect(field('Título')).toHaveValue('Nuevo');
  });

  it('lists the missing fields, each with a link, before asking for a cover', async () => {
    const { api } = await openProject(
      project({ titleEn: null, descriptionEn: '  ', summaryEs: null, images: [] }),
    );
    await click('Publicar');

    const summary = (await screen.findByText('Para publicar falta completar:')).closest(
      '[role="alert"]',
    ) as HTMLElement;
    expect(summary).toHaveFocus();
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Resumen', 'Title', 'Description']);
    expect(screen.queryByText(COVER_MESSAGE)).toBeNull();
    await userEvent.click(within(summary).getByRole('link', { name: 'Description' }));
    expect(field('Description')).toHaveFocus();

    // Again, and the focus goes back to the list.
    await click('Publicar');
    await waitFor(() =>
      expect(
        screen.getByText('Para publicar falta completar:').closest('[role="alert"]'),
      ).toHaveFocus(),
    );
    expect(writes(api)).toEqual([]);
  });

  it.each([
    ['active', {}],
    // Here the server would allow it.
    ['deactivated', { deactivatedAt: NOW }],
  ])('is not possible without a cover, and points to the images (%s)', async (_, overrides) => {
    const { api } = await openProject(project({ images: [], ...overrides }));
    await click('Publicar');

    await expectAlert(COVER_MESSAGE);
    expect(writes(api)).toEqual([]);
    await userEvent.click(screen.getByRole('link', { name: 'Ir a las imágenes' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Imágenes (0 de 12)' })).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Imágenes (0 de 12)' })).toHaveTextContent(
      'Todavía no hay imágenes. La primera que subas va a ser la portada.',
    );
  });

  it('shows what the server says is missing, and reloads', async () => {
    const api = mockLookups().on(
      PATCH,
      apiError(422, 'INCOMPLETE_TRANSLATION', { missing: ['summaryEn', 'somethingElse'] }),
      apiError(422, 'MISSING_COVER', { images: ['upload an image first'] }),
    );
    await openProject(project(), api);
    await click('Publicar');

    await screen.findByText('Para publicar falta completar:');
    expect(screen.getByRole('link', { name: 'Summary' })).toBeVisible();
    await waitFor(() => expect(count(api, GET)).toBe(2));

    await click('Publicar');
    await expectAlert(COVER_MESSAGE);
    expect(screen.queryByText('Para publicar falta completar:')).toBeNull();
  });

  it('says something even if the server names no field that is in the form', async () => {
    const api = mockLookups().on(PATCH, apiError(422, 'INCOMPLETE_TRANSLATION', null));
    await openProject(project(), api);
    await click('Publicar');

    await expectAlert('Para publicar faltan textos. Revisá los dos idiomas.');
  });

  it('can be retried after a failure, and checks the changes again', async () => {
    const api = mockLookups().on(PATCH, networkError(), ok(publishedProject()));
    await openProject(project(), api);
    await click('Publicar');
    await expectAlert('No se pudo conectar con el servidor.');

    await userEvent.type(field('Título'), '!');
    await click('Reintentar');
    await expectAlert('Hay cambios sin guardar. Guardalos antes de publicar.');
    expect(writes(api)).toHaveLength(1);

    await userEvent.type(field('Título'), '{Backspace}');
    api.on(GET, ok(publishedProject()));
    await click('Publicar');
    await expectStatus('Se publicó «RUCVM».');
  });

  it('says that a deactivated one stays off the site', async () => {
    const result = publishedProject({ deactivatedAt: NOW });
    const api = mockLookups().on(PATCH, ok(result));
    await openProject(project({ deactivatedAt: NOW }), api);
    api.on(GET, ok(result));
    await click('Publicar');

    await expectStatus(
      '«RUCVM» quedó publicado, pero no se ve en el sitio hasta que lo reactives.',
    );
    expect(screen.getByText('Desactivado (publicado)')).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Ver en el sitio/ })).toBeNull();
  });

  it('can be undone with changes in the form, which are neither sent nor lost', async () => {
    const result = project({ publishedAt: NOW });
    const api = mockLookups().on(PATCH, ok(result), ok({ ...result, titleEs: 'Nuevo' }));
    await openProject(publishedProject(), api);
    api.on(GET, ok(result));
    await replace('Título', 'Nuevo');
    await click('Despublicar');

    await expectStatus('«RUCVM» volvió a borrador y ya no se ve en el sitio.');
    expect(field('Título')).toHaveValue('Nuevo');
    expect(field('Slug')).toHaveAttribute('readonly');

    await click('Guardar cambios');
    await expectStatus('Se guardó «Nuevo».');
    expect(writes(api)).toEqual([
      [PATCH, { status: 'draft' }],
      [PATCH, { titleEs: 'Nuevo' }],
    ]);
  });
});

describe('deactivating and reactivating from the form', () => {
  it('asks first, naming the project, and keeps what is in the form', async () => {
    const result = project({ deactivatedAt: NOW });
    const api = mockLookups().on(DEACTIVATE, ok(result));
    await openProject(project(), api);
    api.on(GET, ok(result));
    await replace('Título', 'Nuevo');
    await click('Desactivar');

    expect(screen.getByRole('dialog', { name: 'Desactivar «RUCVM»' })).toBeVisible();
    expect(dialog().getByText(/^No se borra, pero deja de verse en el sitio\./)).toBeVisible();
    expect(writes(api)).toEqual([]);
    await userEvent.click(dialog().getByRole('button', { name: 'Desactivar' }));

    await expectStatus('Se desactivó «RUCVM».');
    expect(writes(api)).toEqual([[DEACTIVATE, undefined]]);
    expect(screen.getByText('Desactivado (borrador)')).toBeVisible();
    expect(button('Reactivar')).toBeVisible();
    expect(field('Título')).toHaveValue('Nuevo');
  });

  it('does nothing when it is cancelled', async () => {
    const { api } = await openProject(project());
    await click('Desactivar');
    await userEvent.click(dialog().getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Desactivar')).toHaveFocus();
    expect(writes(api)).toEqual([]);
  });

  it('does not reactivate a published project without a cover', async () => {
    const { api } = await openProject(publishedProject({ deactivatedAt: NOW, images: [] }));
    await click('Reactivar');

    await expectAlert(COVER_MESSAGE);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes(api)).toEqual([]);
  });

  it('reactivates a draft without one', async () => {
    const result = project({ images: [] });
    const api = mockLookups().on(REACTIVATE, ok(result));
    await openProject(project({ deactivatedAt: NOW, images: [] }), api);
    api.on(GET, ok(result));
    await click('Reactivar');
    await userEvent.click(dialog().getByRole('button', { name: 'Reactivar' }));

    await expectStatus('Se reactivó «RUCVM».');
    expect(button('Desactivar')).toBeVisible();
  });

  it.each([
    [
      'Desactivar',
      null,
      DEACTIVATE,
      'PROJECT_ALREADY_DEACTIVATED',
      'Este proyecto ya estaba desactivado',
    ],
    ['Reactivar', NOW, REACTIVATE, 'PROJECT_NOT_DEACTIVATED', 'Este proyecto ya estaba activo'],
  ])(
    '%s: says when it was already done, and reloads',
    async (action, deactivatedAt, route, code, message) => {
      const api = mockLookups().on(route, apiError(409, code));
      await openProject(project({ deactivatedAt }), api);
      api.on(GET, ok(project({ deactivatedAt: deactivatedAt ? null : NOW })));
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
