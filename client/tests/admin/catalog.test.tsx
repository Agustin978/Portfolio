import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { AdminCategory } from '../../src/services/admin/categories.service';
import type { AdminSocialLink } from '../../src/services/admin/socialLinks.service';
import type { AdminTechnology } from '../../src/services/admin/technologies.service';
import { mockSignedIn, signedIn } from '../helpers/admin';
import { apiError, hang, networkError, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const web: AdminCategory = {
  id: 1,
  slug: 'web',
  nameEs: 'Web',
  nameEn: 'Web apps',
  sortOrder: 0,
  projectsCount: 2,
};
const data: AdminCategory = {
  id: 2,
  slug: 'datos',
  nameEs: 'Datos',
  nameEn: 'Data',
  sortOrder: 1,
  projectsCount: 0,
};
const laravel: AdminTechnology = {
  id: 5,
  slug: 'laravel',
  name: 'Laravel',
  skillGroup: 'development',
  showInSkills: true,
  sortOrder: 0,
  projectsCount: 3,
  experiencesCount: 1,
};
const github: AdminSocialLink = {
  id: 7,
  platform: 'github',
  url: 'https://github.com/ana',
  isVisible: true,
  sortOrder: 0,
};

const CATEGORIES = 'GET /admin/project-categories';
type Api = ReturnType<typeof mockSignedIn>;

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => userEvent.click(button(name));
const statuses = () => screen.getAllByRole('status').map((status) => status.textContent);
const writes = (api: Api) =>
  api.calls.filter(({ method }) => method !== 'GET').map(({ route, body }) => [route, body]);
const count = (api: Api, route: string) => api.calls.filter((call) => call.route === route).length;

async function openCategories(api: Api) {
  api.on(CATEGORIES, ok([web, data]));
  const view = renderSite('/admin/categories');
  await screen.findByRole('table', { name: 'Categorías' }, { timeout: 5000 });
  return view;
}

async function replace(label: string, value: string) {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  if (value) await userEvent.type(field, value);
}

async function fillNewCategory() {
  await userEvent.type(screen.getByLabelText('Nombre en español'), ' Redes ');
  await userEvent.type(screen.getByLabelText('Nombre en inglés'), 'Networks');
  await userEvent.type(screen.getByLabelText('Slug'), 'redes');
}

describe('catalog list', () => {
  it('shows the rows, with the name of each one in its buttons', async () => {
    const api = mockSignedIn();
    await openCategories(api);

    const table = screen.getByRole('table', { name: 'Categorías' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Nombre en español', 'Nombre en inglés', 'Orden', 'Proyectos', 'Acciones']);
    const row = within(table).getByRole('row', { name: /^Web / });
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(0, 3)
        .map((td) => td.textContent),
    ).toEqual(['Web apps', '0', '2']);
    for (const name of ['Editar Web', 'Borrar Web', 'Editar Datos', 'Borrar Datos']) {
      expect(button(name)).toBeVisible();
    }
    expect(api.calls.find(({ route }) => route === CATEGORIES)?.credentials).toBe('include');
  });

  it('has a loading state', async () => {
    mockSignedIn().on(CATEGORIES, hang);
    renderSite('/admin/categories');
    await heading('Categorías');

    expect(statuses()).toContain('Cargando…');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('has an empty state that points to the create button', async () => {
    mockSignedIn().on(CATEGORIES, ok([]));
    renderSite('/admin/categories');

    expect(
      await screen.findByText(
        'Todavía no hay categorías. Creá la primera con «Nueva categoría».',
        {},
        { timeout: 5000 },
      ),
    ).toBeVisible();
    expect(button('Nueva categoría')).toBeVisible();
  });

  it('has an error state with a retry that keeps the focus on the screen', async () => {
    mockSignedIn().on(CATEGORIES, apiError(500, 'INTERNAL_ERROR'), ok([web]));
    renderSite('/admin/categories');

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(alert).toHaveTextContent('El servidor tuvo un problema.');
    await click('Reintentar');

    expect(await heading('Categorías')).toHaveFocus();
    expect(await screen.findByRole('table')).toBeVisible();
  });

  it('keeps the rows on screen when a later refresh fails', async () => {
    const api = mockSignedIn();
    const { client } = await openCategories(api);
    api.on(CATEGORIES, apiError(500, 'INTERNAL_ERROR'));

    await client.invalidateQueries({ queryKey: ['admin', 'categories'] });

    expect(count(api, CATEGORIES)).toBe(2);
    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('creating', () => {
  it('creates, announces it, refreshes the panel and the site, and returns the focus', async () => {
    const created = { ...data, id: 3, nameEs: 'Redes', nameEn: 'Networks', slug: 'redes' };
    const api = mockSignedIn().on('POST /admin/project-categories', ok(created, {}, 201));
    const { client } = await openCategories(api);
    for (const key of [['categories', 'es'], ['projects', 'es'], ['skills']]) {
      client.setQueryData(key, []);
    }

    await click('Nueva categoría');
    const dialog = screen.getByRole('dialog', { name: 'Nueva categoría' });
    await fillNewCategory();
    api.on(CATEGORIES, ok([web, data, created]));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear' }));

    expect(await screen.findByText('Se guardó «Redes».')).toBeVisible();
    expect(statuses()).toContain('Se guardó «Redes».');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Nueva categoría')).toHaveFocus();
    expect(await screen.findByRole('rowheader', { name: 'Redes' })).toBeVisible();
    expect(writes(api)).toEqual([
      [
        'POST /admin/project-categories',
        { nameEs: 'Redes', nameEn: 'Networks', slug: 'redes', sortOrder: 0 },
      ],
    ]);
    for (const key of [['categories', 'es'], ['projects', 'es'], ['skills']]) {
      expect(client.getQueryState(key)?.isInvalidated, String(key)).toBe(true);
    }
  });

  it('lists the errors with their labels, focuses the list and links to each field', async () => {
    const api = mockSignedIn();
    await openCategories(api);
    await click('Nueva categoría');
    await userEvent.type(screen.getByLabelText('Slug'), 'Con Espacios');
    await replace('Orden', '1.5');

    await click('Crear');

    const summary = await screen.findByRole('alert');
    expect(summary).toHaveFocus();
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Nombre en español: Completá este campo.',
      'Nombre en inglés: Completá este campo.',
      'Slug: Usá solo minúsculas sin tildes, números y guiones simples.',
      'Orden: Ingresá un número entero.',
    ]);
    const slug = screen.getByLabelText('Slug');
    expect(slug).toHaveAttribute('aria-invalid', 'true');
    expect(slug).toHaveAccessibleDescription(/^Usá solo minúsculas.*12\/80$/);

    await userEvent.click(within(summary).getByRole('link', { name: /^Slug/ }));
    expect(slug).toHaveFocus();
    expect(writes(api)).toEqual([]);
  });

  it.each(['Crear', 'Cancelar'])(
    'does not validate while "%s" is pressed, so its error cannot move the button away',
    async (name) => {
      await openCategories(mockSignedIn());
      await click('Nueva categoría');
      const field = screen.getByLabelText('Nombre en español');
      await userEvent.click(field);

      const user = userEvent.setup();
      await user.pointer({ keys: '[MouseLeft>]', target: button(name) });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(field).toHaveFocus();
      expect(field).toHaveAttribute('aria-invalid', 'false');

      await user.pointer({ keys: '[/MouseLeft]', target: button(name) });
      if (name === 'Crear') {
        await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());
      } else {
        expect(screen.queryByRole('dialog')).toBeNull();
      }
    },
  );

  it('still validates a field when leaving it with the keyboard', async () => {
    await openCategories(mockSignedIn());
    await click('Nueva categoría');
    const field = screen.getByLabelText('Nombre en español');
    await userEvent.click(field);

    await userEvent.tab();

    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
  });

  it('counts the characters as they will be saved, without the spaces around them', async () => {
    await openCategories(mockSignedIn());
    await click('Nueva categoría');

    const name = screen.getByLabelText('Nombre en español');
    expect(name).toHaveAccessibleDescription('0/120');
    await userEvent.type(name, '  Web ');
    expect(name).toHaveAccessibleDescription('3/120');
  });

  it('puts SLUG_TAKEN on its field, keeps the form and focuses the summary', async () => {
    const api = mockSignedIn().on(
      'POST /admin/project-categories',
      apiError(409, 'SLUG_TAKEN', { slug: ['already in use'] }),
    );
    await openCategories(api);
    await click('Nueva categoría');
    await fillNewCategory();

    await click('Crear');

    const summary = await screen.findByRole('alert');
    expect(within(summary).getByRole('link')).toHaveTextContent('Slug: Ese slug ya está en uso');
    await waitFor(() => expect(summary).toHaveFocus());
    expect(screen.getByLabelText('Slug')).toHaveValue('redes');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('already in use');
  });

  it('says it when the server rejects something the form has no field for', async () => {
    const api = mockSignedIn().on(
      'POST /admin/project-categories',
      apiError(400, 'VALIDATION_ERROR', { other: ['x'] }),
    );
    await openCategories(api);
    await click('Nueva categoría');
    await fillNewCategory();

    await click('Crear');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Revisá los datos y probá de nuevo.',
    );
  });

  it('is sent once, with the focus on the button and the fields locked', async () => {
    const api = mockSignedIn().on('POST /admin/project-categories', hang);
    await openCategories(api);
    await click('Nueva categoría');
    await fillNewCategory();
    const create = button('Crear');

    await userEvent.type(screen.getByLabelText('Slug'), '{Enter}');

    await waitFor(() => expect(create).toHaveAccessibleName('Guardando…'));
    expect(create).toHaveAttribute('aria-disabled', 'true');
    expect(create).toHaveFocus();
    expect(screen.getByLabelText('Slug')).toBeDisabled();

    await userEvent.click(create);
    await click('Cancelar');
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(create).toHaveAccessibleName('Guardando…');
    expect(writes(api)).toHaveLength(1);
  });

  it('offers a retry after a network failure, and never retries on its own', async () => {
    const api = mockSignedIn().on(
      'POST /admin/project-categories',
      networkError(),
      ok({ ...data, id: 3, nameEs: 'Redes' }, {}, 201),
    );
    await openCategories(api);
    await click('Nueva categoría');
    await fillNewCategory();
    await click('Crear');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    );
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(writes(api)).toHaveLength(1);
    expect(screen.getByLabelText('Nombre en español')).toHaveValue(' Redes ');

    await click('Reintentar');
    expect(await screen.findByText('Se guardó «Redes».')).toBeVisible();
    expect(writes(api)).toHaveLength(2);
  });
});

describe('editing', () => {
  it('sends only what changed', async () => {
    const api = mockSignedIn().on(
      'PATCH /admin/project-categories/1',
      ok({ ...web, nameEn: 'Websites', sortOrder: 5 }),
    );
    await openCategories(api);

    await click('Editar Web');
    expect(screen.getByRole('dialog', { name: 'Editar la categoría «Web»' })).toBeVisible();
    expect(screen.getByLabelText('Slug')).toHaveValue('web');
    await replace('Nombre en inglés', 'Websites');
    await userEvent.type(screen.getByLabelText('Nombre en español'), ' ');
    await replace('Orden', '5');
    await click('Guardar cambios');

    expect(await screen.findByText('Se guardó «Web».')).toBeVisible();
    expect(button('Editar Web')).toHaveFocus();
    expect(writes(api)).toEqual([
      ['PATCH /admin/project-categories/1', { nameEn: 'Websites', sortOrder: 5 }],
    ]);
  });

  it('sends nothing when nothing changed', async () => {
    const api = mockSignedIn();
    await openCategories(api);

    await click('Editar Web');
    await userEvent.type(screen.getByLabelText('Nombre en español'), '  ');
    await click('Guardar cambios');

    expect(await screen.findByText('No había cambios para guardar.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes(api)).toEqual([]);
    expect(count(api, CATEGORIES)).toBe(1);
  });

  it('compares with the row it opened, even if the list refreshes meanwhile', async () => {
    const api = mockSignedIn().on('PATCH /admin/project-categories/1', ok(web));
    const { client } = await openCategories(api);
    await click('Editar Web');

    // Another tab renames it while this form is open.
    api.on(CATEGORIES, ok([{ ...web, nameEs: 'Sitios' }, data]));
    await client.invalidateQueries({ queryKey: ['admin', 'categories'] });
    await replace('Orden', '9');
    await click('Guardar cambios');

    await waitFor(() =>
      expect(writes(api)).toEqual([['PATCH /admin/project-categories/1', { sortOrder: 9 }]]),
    );
  });

  it('asks before dropping changes, and closes at once without them', async () => {
    await openCategories(mockSignedIn());

    await click('Editar Web');
    await click('Cancelar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Editar Web')).toHaveFocus();

    await click('Editar Web');
    await userEvent.type(screen.getByLabelText('Slug'), '-2');
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await click('Seguir editando');
    expect(screen.getByLabelText('Slug')).toHaveValue('web-2');

    await click('Cancelar');
    await click('Salir sin guardar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Editar Web')).toHaveFocus();
  });

  it('goes back to the list when the row no longer exists', async () => {
    const api = mockSignedIn().on(
      'PATCH /admin/project-categories/1',
      apiError(404, 'CATEGORY_NOT_FOUND'),
    );
    await openCategories(api);
    await click('Editar Web');
    await replace('Orden', '9');
    api.on(CATEGORIES, ok([data]));
    await click('Guardar cambios');

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta categoría ya no existe');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Editar Web' })).toBeNull());
    expect(await heading('Categorías')).toHaveFocus();
  });

  it('survives an expired session: signs in again and saves once more', async () => {
    const api = mockSignedIn()
      .on('PATCH /admin/project-categories/1', apiError(401, 'UNAUTHENTICATED'), ok(web))
      .on('POST /auth/login', signedIn());
    await openCategories(api);
    await click('Editar Web');
    await replace('Orden', '9');
    await click('Guardar cambios');

    const reauth = await screen.findByRole('dialog', { name: 'Tu sesión venció' });
    await userEvent.type(within(reauth).getByLabelText('Contraseña'), 'a-test-password');
    await userEvent.click(within(reauth).getByRole('button', { name: 'Iniciar sesión y seguir' }));

    expect(await screen.findByText('Se guardó «Web».')).toBeVisible();
    expect(count(api, 'PATCH /admin/project-categories/1')).toBe(2);
  });
});

describe('deleting', () => {
  const DELETE = 'DELETE /admin/project-categories/2';

  it('names the item, deletes it, and moves the focus to the title', async () => {
    const api = mockSignedIn().on(DELETE, ok(null));
    const { client } = await openCategories(api);
    client.setQueryData(['categories', 'es'], []);

    await click('Borrar Datos');
    const dialog = screen.getByRole('dialog', { name: 'Borrar la categoría «Datos»' });
    expect(dialog).toHaveAccessibleDescription('Esta acción no se puede deshacer.');
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    api.on(CATEGORIES, ok([web]));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    expect(await screen.findByText('Se borró «Datos».')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Borrar Datos' })).toBeNull());
    expect(await heading('Categorías')).toHaveFocus();
    expect(writes(api)).toEqual([[DELETE, undefined]]);
    expect(client.getQueryState(['categories', 'es'])?.isInvalidated).toBe(true);
  });

  it('deletes nothing when cancelled', async () => {
    const api = mockSignedIn();
    await openCategories(api);

    await click('Borrar Datos');
    await click('Cancelar');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Borrar Datos')).toHaveFocus();
    expect(writes(api)).toEqual([]);
  });

  it.each([
    [{ projects: 4 }, 'No se puede borrar: la categoría está en uso (proyectos: 4)'],
    [null, 'No se puede borrar: la categoría está en uso'],
  ])('explains CATEGORY_IN_USE with details %o and offers no retry', async (details, text) => {
    const api = mockSignedIn().on(DELETE, apiError(409, 'CATEGORY_IN_USE', details));
    await openCategories(api);
    await click('Borrar Datos');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(within(dialog).getByRole('alert').textContent).toBe(text);
    expect(within(dialog).queryByRole('button', { name: 'Borrar' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Cerrar' })).toHaveFocus();
    // The counts in the list were out of date.
    await waitFor(() => expect(count(api, CATEGORIES)).toBe(2));

    await click('Cerrar');
    expect(button('Borrar Datos')).toHaveFocus();
  });

  it('can be tried again after another failure', async () => {
    const api = mockSignedIn().on(DELETE, networkError(), ok(null));
    await openCategories(api);
    await click('Borrar Datos');
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    );
    expect(writes(api)).toHaveLength(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));
    expect(await screen.findByText('Se borró «Datos».')).toBeVisible();
    expect(writes(api)).toHaveLength(2);
  });

  it('is sent once, and cannot be cancelled while it runs', async () => {
    const api = mockSignedIn().on(DELETE, hang);
    await openCategories(api);
    await click('Borrar Datos');
    const dialog = screen.getByRole('dialog');

    await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Borrar' }));
    expect(within(dialog).getByRole('button', { name: 'Un momento…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(writes(api)).toHaveLength(1);
  });

  it('goes back to the list when someone else already deleted it', async () => {
    const api = mockSignedIn().on(DELETE, apiError(404, 'CATEGORY_NOT_FOUND'));
    await openCategories(api);
    await click('Borrar Datos');
    api.on(CATEGORIES, ok([web]));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta categoría ya no existe');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await heading('Categorías')).toHaveFocus();
  });
});

describe('technologies', () => {
  const LIST = 'GET /admin/technologies';

  it('shows the group, the skills and the usage, and edits only what changed', async () => {
    const api = mockSignedIn()
      .on(LIST, ok([laravel]))
      .on('PATCH /admin/technologies/5', ok({ ...laravel, showInSkills: false }));
    renderSite('/admin/technologies');
    const row = await screen.findByRole('row', { name: /^Laravel/ }, { timeout: 5000 });
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(0, 4)
        .map((td) => td.textContent),
    ).toEqual(['Desarrollo', 'Sí', '0', 'Proyectos: 3. Experiencias: 1.']);

    await click('Editar Laravel');
    const group = screen.getByLabelText('Grupo');
    expect(
      within(group)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Desarrollo', 'Datos', 'Infraestructura', 'Otros']);
    expect(group).toHaveValue('development');
    await userEvent.selectOptions(group, 'Datos');
    const inSkills = screen.getByRole('checkbox', { name: 'Mostrar en las skills' });
    expect(inSkills).toBeChecked();
    expect(inSkills).toHaveAccessibleDescription(/Sobre mí/);
    await userEvent.click(inSkills);
    await click('Guardar cambios');

    expect(await screen.findByText('Se guardó «Laravel».')).toBeVisible();
    expect(writes(api)).toEqual([
      ['PATCH /admin/technologies/5', { skillGroup: 'data', showInSkills: false }],
    ]);
  });

  it('creates with the same defaults as the server', async () => {
    const api = mockSignedIn()
      .on(LIST, ok([]))
      .on('POST /admin/technologies', ok({ ...laravel, name: 'Go' }, {}, 201));
    renderSite('/admin/technologies');
    await screen.findByText(/Todavía no hay tecnologías/, {}, { timeout: 5000 });

    await click('Nueva tecnología');
    await userEvent.type(screen.getByLabelText('Nombre'), 'Go');
    await userEvent.type(screen.getByLabelText('Slug'), 'go');
    await click('Crear');

    expect(await screen.findByText('Se guardó «Go».')).toBeVisible();
    expect(writes(api)).toEqual([
      [
        'POST /admin/technologies',
        { name: 'Go', slug: 'go', skillGroup: 'other', showInSkills: false, sortOrder: 0 },
      ],
    ]);
  });

  it('explains TECHNOLOGY_IN_USE with both counts', async () => {
    mockSignedIn()
      .on(LIST, ok([laravel]))
      .on(
        'DELETE /admin/technologies/5',
        apiError(409, 'TECHNOLOGY_IN_USE', { projects: 3, experiences: 1 }),
      );
    renderSite('/admin/technologies');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Borrar Laravel' }, { timeout: 5000 }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Borrar la tecnología «Laravel»' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No se puede borrar: la tecnología está en uso (proyectos: 3, experiencias: 1)',
    );
  });
});

describe('social links', () => {
  const LIST = 'GET /admin/social-links';

  it('cannot be deleted: it is hidden instead', async () => {
    const hidden = { ...github, id: 8, platform: 'x', isVisible: false };
    const api = mockSignedIn()
      .on(LIST, ok([github, hidden]))
      .on('PATCH /admin/social-links/7', ok({ ...github, isVisible: false }));
    renderSite('/admin/social-links');
    const row = await screen.findByRole('row', { name: /^github/ }, { timeout: 5000 });

    expect(within(row).getByText('https://github.com/ana')).toBeVisible();
    expect(within(row).getByText('Visible')).toBeVisible();
    const other = screen.getByRole('row', { name: /^x / });
    expect(within(other).getByText('Oculta')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Borrar/ })).toBeNull();

    await click('Editar github');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Visible' }));
    await click('Guardar cambios');

    expect(await screen.findByText('Se guardó «github».')).toBeVisible();
    expect(writes(api)).toEqual([['PATCH /admin/social-links/7', { isVisible: false }]]);
  });

  it('suggests the known keys, accepts others, and puts PLATFORM_TAKEN on the field', async () => {
    const api = mockSignedIn()
      .on(LIST, ok([github]))
      .on('POST /admin/social-links', apiError(409, 'PLATFORM_TAKEN', { platform: ['x'] }));
    renderSite('/admin/social-links');
    await screen.findByRole('table', {}, { timeout: 5000 });

    await click('Nueva red');
    const platform = screen.getByLabelText('Clave');
    const list = document.getElementById(platform.getAttribute('list')!)!;
    expect([...list.querySelectorAll('option')].map(({ value }) => value)).toEqual([
      'github',
      'linkedin',
      'x',
      'instagram',
      'youtube',
      'gitlab',
    ]);
    expect(screen.getByRole('checkbox', { name: 'Visible' })).toBeChecked();
    await userEvent.type(platform, 'Mastodon');
    await userEvent.type(screen.getByLabelText('URL'), 'https://example.com/ana');
    await click('Crear');

    const summary = await screen.findByRole('alert');
    expect(summary).toHaveTextContent('Clave: Ya existe una red con esa clave');
    expect(platform).toHaveAttribute('aria-invalid', 'true');
    expect(writes(api)).toEqual([
      [
        'POST /admin/social-links',
        { platform: 'mastodon', url: 'https://example.com/ana', isVisible: true, sortOrder: 0 },
      ],
    ]);
  });
});

describe('accessible names in the catalog', () => {
  it.each([
    ['/admin/categories', CATEGORIES, web, 'Editar Web'],
    ['/admin/technologies', 'GET /admin/technologies', laravel, 'Editar Laravel'],
    ['/admin/social-links', 'GET /admin/social-links', github, 'Editar github'],
  ])('names every control on %s and in its form', async (path, route, row, edit) => {
    mockSignedIn().on(route, ok([row]));
    renderSite(path);
    await userEvent.click(await screen.findByRole('button', { name: edit }, { timeout: 5000 }));

    const controls = document.querySelectorAll('a, button, input, select, textarea');
    expect(controls.length).toBeGreaterThan(12);
    for (const control of controls) expect(control).toHaveAccessibleName(/\S/);
  });
});
