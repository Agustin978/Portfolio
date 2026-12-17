import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AdminCategory } from '../../src/services/admin/categories.service';
import type { AdminProject, AdminProjectImage } from '../../src/services/admin/projects.service';
import { REQUEST_TIMEOUT_MS } from '../../src/services/apiClient';
import { useState } from 'react';
import { ImageManager } from '../../src/features/admin/images/ImageManager';
import type { AdminImage } from '../../src/services/admin/images.service';
import { mockSignedIn, renderPanel } from '../helpers/admin';
import { apiError, hang, networkError, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const NOW = '2026-12-01T12:00:00.000Z';
const BASE = '/admin/projects/12/images';
const GET = 'GET /admin/projects/12';
const UPLOAD = `POST ${BASE}`;
const ORDER = `PUT ${BASE}/order`;
const patchOf = (id: number) => `PATCH ${BASE}/${id}`;
const deleteOf = (id: number) => `DELETE ${BASE}/${id}`;

const categories: AdminCategory[] = [
  { id: 1, slug: 'web', nameEs: 'Web', nameEn: 'Web', sortOrder: 0, projectsCount: 1 },
];

const image = (id: number, overrides: Partial<AdminProjectImage> = {}): AdminProjectImage => ({
  id,
  url: `https://res.cloudinary.com/demo/image/upload/v1/portfolio/development/${id}.webp`,
  width: 1600,
  height: 900,
  altEs: null,
  altEn: null,
  sortOrder: id,
  isCover: false,
  ...overrides,
});
const first = image(31, { isCover: true, altEs: 'Captura del panel', sortOrder: 0 });
const second = image(32, { sortOrder: 1 });

const project = (overrides: Partial<AdminProject> = {}): AdminProject => ({
  id: 12,
  slug: 'rucvm',
  categoryId: 1,
  titleEs: 'RUCVM',
  titleEn: 'RUCVM EN',
  summaryEs: 'Resumen',
  summaryEn: 'Summary',
  descriptionEs: 'Uno',
  descriptionEn: 'One',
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
  images: [first, second],
  ...overrides,
});

type Api = ReturnType<typeof mockSignedIn>;
const slow = { timeout: 5000 };
const section = () => screen.getByRole('region', { name: /^Imágenes/ });
const card = (position: number) =>
  within(section()).getByRole('listitem', { name: new RegExp(`^Imagen ${position} de`) });
const button = (name: string) => screen.getByRole('button', { name });
const writes = (api: Api) =>
  api.calls.filter(({ method }) => method !== 'GET').map(({ route, body }) => [route, body]);
const count = (api: Api, route: string) => api.calls.filter((call) => call.route === route).length;
const statuses = () => screen.getAllByRole('status').map((status) => status.textContent);
const expectStatus = (message: string) => waitFor(() => expect(statuses()).toContain(message));
const uploadedNames = (api: Api) =>
  api.calls
    .filter(({ route }) => route === UPLOAD)
    .map(({ body }) => ((body as FormData).get('image') as File).name);

// Only the start of a PNG, up to its size: enough for the check, which never decodes the picture.
const png = (name: string, width: number, height: number) => {
  const bytes = new Uint8Array(24);
  const data = new DataView(bytes.buffer);
  data.setUint32(0, 0x89504e47);
  data.setUint32(4, 0x0d0a1a0a);
  data.setUint32(8, 13);
  bytes.set(
    [...'IHDR'].map((letter) => letter.charCodeAt(0)),
    12,
  );
  data.setUint32(16, width);
  data.setUint32(20, height);
  return new File([bytes], name, { type: 'image/png' });
};

const file = (name: string, type = 'image/png', size?: number) => {
  const created = new File(['x'], name, { type });
  if (size !== undefined) Object.defineProperty(created, 'size', { value: size });
  return created;
};

let view: ReturnType<typeof renderSite>;

async function open(data: AdminProject = project(), api: Api = mockSignedIn()) {
  api
    .on('GET /admin/project-categories', ok(categories))
    .on('GET /admin/technologies', ok([]))
    .on(GET, ok(data));
  view = renderSite('/admin/projects/12');
  await screen.findByRole('region', { name: /^Imágenes/ }, slow);
  return api;
}

// The browser would filter by type in its own dialog. Without that, the panel's check is tested.
const choose = (...files: File[]) =>
  userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText('Agregar imágenes'), files);

describe('images of a project', () => {
  it('shows each one with its position, its cover, and a reminder of missing texts', async () => {
    await open();

    expect(section()).toHaveAccessibleName('Imágenes (2 de 12)');
    expect(within(card(1)).getByText('★ Portada')).toBeVisible();
    expect(within(card(1)).queryByText('Sin texto alternativo')).toBeNull();
    expect(within(card(2)).getByText('Sin texto alternativo')).toBeVisible();
    expect(within(card(2)).queryByText('★ Portada')).toBeNull();

    // The smallest width there is, and the real size, so nothing jumps while it loads.
    const thumbnail = card(2).querySelector('img')!;
    expect(thumbnail.getAttribute('src')).toContain('/upload/f_auto,q_auto,w_400/v1/');
    expect(thumbnail).toHaveAttribute('width', '1600');
    expect(thumbnail).toHaveAttribute('height', '900');

    expect(
      within(card(1)).getByLabelText('Alternative text (English)').closest('[lang]'),
    ).toHaveAttribute('lang', 'en');
    for (const control of within(section()).getAllByRole('button')) {
      expect(control).toHaveAccessibleName(/\S/);
    }
  });

  describe('uploading', () => {
    it('sends one file at a time, in order, and the first one becomes the cover', async () => {
      const uploaded = image(40, { isCover: true, sortOrder: 0 });
      const api = (await open(project({ images: [] }))).on(
        UPLOAD,
        ok(uploaded, {}, 201),
        ok(image(41, { sortOrder: 1 }), {}, 201),
      );
      expect(within(section()).getByText(/^Todavía no hay imágenes\./)).toBeVisible();

      await choose(file('uno.png'), file('dos.jpg', 'image/jpeg'));

      await waitFor(() => expect(within(section()).getAllByText('Lista')).toHaveLength(2));
      expect(uploadedNames(api)).toEqual(['uno.png', 'dos.jpg']);
      expect(section()).toHaveAccessibleName('Imágenes (2 de 12)');
      expect(within(card(1)).getByText('★ Portada')).toBeVisible();
      await expectStatus('Se subió «dos.jpg».');

      // It has a cover now, so the project can be published.
      api.on('PATCH /admin/projects/12', ok(project({ status: 'published', images: [uploaded] })));
      await userEvent.click(button('Publicar'));
      await waitFor(() =>
        expect(writes(api).at(-1)).toEqual(['PATCH /admin/projects/12', { status: 'published' }]),
      );
    });

    it('checks the type, the weight and the megapixels before sending', async () => {
      const api = (await open()).on(UPLOAD, ok(image(40), {}, 201));
      expect(screen.getByLabelText('Agregar imágenes')).toHaveAccessibleDescription(
        'JPEG, PNG o WebP, de hasta 5 MB y 16 megapíxeles cada una. Se suben de a una, en el orden en que las elijas, y se guardan solas.',
      );

      await choose(
        file('logo.svg', 'image/svg+xml'),
        file('animada.gif', 'image/gif'),
        file('pesada.png', 'image/png', 5 * 1024 * 1024 + 1),
        file('justa.png', 'image/png', 5 * 1024 * 1024),
        png('enorme.png', 5000, 4000),
        png('limite.png', 4000, 4000),
      );

      expect(await screen.findAllByText('Formato no admitido (JPEG, PNG o WebP)')).toHaveLength(2);
      expect(
        screen.getByText(
          'Pesa 5,1 MB y el máximo es 5 MB. Achicala o comprimila antes de subirla.',
        ),
      ).toBeVisible();
      expect(
        screen.getByText(
          'Tiene 20 megapíxeles (5000 × 4000) y el máximo es 16. Achicala antes de subirla.',
        ),
      ).toBeVisible();
      await waitFor(() => expect(uploadedNames(api)).toEqual(['justa.png', 'limite.png']));
      // Trying the same file again cannot help.
      expect(screen.queryByRole('button', { name: 'Reintentar logo.svg' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Reintentar enorme.png' })).toBeNull();
    });

    it('says the limits of the panel when the server refuses an image as too large', async () => {
      (await open()).on(UPLOAD, apiError(413, 'IMAGE_TOO_LARGE'));
      await choose(file('grande.png'));

      expect(
        await screen.findByText('La imagen es demasiado grande (máximo 5 MB y 16 megapíxeles)'),
      ).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Reintentar grande.png' })).toBeNull();
    });

    it('does not stop at a failure, and can retry it', async () => {
      const api = (await open()).on(
        UPLOAD,
        apiError(502, 'IMAGE_UPLOAD_FAILED'),
        ok(image(41), {}, 201),
        ok(image(40), {}, 201),
      );

      await choose(file('falla.png'), file('anda.png'));

      expect(await screen.findByText('No se pudo subir la imagen. Probá de nuevo')).toBeVisible();
      await waitFor(() => expect(uploadedNames(api)).toEqual(['falla.png', 'anda.png']));
      await userEvent.click(button('Reintentar falla.png'));

      await waitFor(() =>
        expect(uploadedNames(api)).toEqual(['falla.png', 'anda.png', 'falla.png']),
      );
      await waitFor(() => expect(section()).toHaveAccessibleName('Imágenes (4 de 12)'));
      expect(screen.queryByText('No se pudo subir la imagen. Probá de nuevo')).toBeNull();
    });

    it('only fills the free places, out of 12', async () => {
      const eleven = Array.from({ length: 11 }, (_, index) =>
        image(index + 1, { isCover: index === 0, sortOrder: index }),
      );
      const api = (await open(project({ images: eleven }))).on(UPLOAD, ok(image(50), {}, 201));

      await choose(file('a.png'), file('b.png'), file('c.png'));

      await waitFor(() => expect(within(section()).getAllByText('Lista')).toHaveLength(1));
      expect(screen.getAllByText('Se alcanzó el máximo de 12 imágenes')).toHaveLength(2);
      expect(uploadedNames(api)).toEqual(['a.png']);
      expect(screen.getByLabelText('Agregar imágenes')).toBeDisabled();
      expect(screen.getByText(/^Ya tiene las 12 imágenes posibles\./)).toBeVisible();
    });

    it('stops the rest when the server says the limit was reached elsewhere', async () => {
      const api = (await open()).on(UPLOAD, apiError(409, 'IMAGE_LIMIT_REACHED'));

      await choose(file('a.png'), file('b.png'));

      await waitFor(() =>
        expect(screen.getAllByText('Se alcanzó el máximo de 12 imágenes')).toHaveLength(2),
      );
      expect(uploadedNames(api)).toEqual(['a.png']);
      // What was added elsewhere has to show up.
      await waitFor(() => expect(count(api, GET)).toBe(2));
    });

    it('asks to check the list after a timeout, since the image may have arrived', async () => {
      const api = (await open()).on(UPLOAD, hang);
      // The client's own limit: the request is cut, but the file may have arrived.
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        await userEvent
          .setup({ applyAccept: false, advanceTimers: vi.advanceTimersByTime })
          .upload(screen.getByLabelText('Agregar imágenes'), [file('lenta.png')]);
        await screen.findByText('Subiendo…');
        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      } finally {
        vi.useRealTimers();
      }

      expect(
        await screen.findByText(
          'El servidor tardó demasiado. Revisá si la imagen ya aparece en la lista antes de reintentar.',
        ),
      ).toBeVisible();
      await waitFor(() => expect(count(api, GET)).toBe(2));
      expect(button('Reintentar lenta.png')).toBeVisible();
    });

    it('locks the order, the cover and removal while it uploads', async () => {
      const api = (await open()).on(UPLOAD, hang);
      await choose(file('lenta.png'));

      expect(await screen.findByText('Subiendo…')).toBeVisible();
      expect(screen.getByText(/^Esperá a que terminen las subidas/)).toBeVisible();
      const moveAfter = button('Mover después la imagen 1');
      expect(moveAfter).toHaveAttribute('aria-disabled', 'true');
      await userEvent.click(moveAfter);
      await userEvent.click(button('Quitar imagen 2'));
      expect(writes(api).filter(([route]) => route !== UPLOAD)).toEqual([]);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('texts', () => {
    it('saves only what changed, on their own', async () => {
      const api = (await open()).on(patchOf(32), ok({ ...second, altEn: 'Login screen' }));

      await userEvent.type(
        within(card(2)).getByLabelText('Alternative text (English)'),
        ' Login screen ',
      );
      await userEvent.click(within(card(2)).getByRole('button', { name: 'Guardar textos' }));

      await waitFor(() =>
        expect(within(card(2)).getByText('Se guardaron los textos.')).toBeVisible(),
      );
      expect(writes(api)).toEqual([[patchOf(32), { altEn: 'Login screen' }]]);
      expect(within(card(2)).queryByText('Sin texto alternativo')).toBeNull();
    });

    it('keeps the limit of 300', async () => {
      const api = await open();
      const field = within(card(2)).getByLabelText('Texto alternativo (español)');
      // The field itself stops at the limit, and says so.
      await userEvent.click(field);
      await userEvent.paste('a'.repeat(301));
      expect(field).toHaveValue('a'.repeat(300));
      expect(within(card(2)).getByText('Llegaste al máximo de 300 caracteres.')).toHaveAttribute(
        'role',
        'status',
      );

      // And if a longer text gets there anyway, the rule still stops it.
      fireEvent.change(field, { target: { value: 'a'.repeat(301) } });
      await userEvent.click(within(card(2)).getByRole('button', { name: 'Guardar textos' }));

      expect(
        await within(card(2)).findByRole('link', {
          name: 'Texto alternativo (español): Puede tener hasta 300 caracteres.',
        }),
      ).toBeVisible();
      expect(writes(api)).toEqual([]);
    });

    it('asks before leaving with texts that were not saved', async () => {
      await open();
      await userEvent.type(within(card(2)).getByLabelText('Texto alternativo (español)'), 'Algo');
      await userEvent.click(screen.getByRole('link', { name: '← Proyectos' }));

      expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    });
  });

  describe('cover', () => {
    it('moves to another image, and the current one says why it cannot be chosen', async () => {
      const api = (await open()).on(patchOf(32), ok({ ...second, isCover: true }));
      const current = button('Usar como portada la imagen 1');
      expect(current).toHaveAttribute('aria-disabled', 'true');
      expect(current).toHaveAccessibleDescription('Es la portada. Elegí otra para cambiarla');

      await userEvent.click(button('Usar como portada la imagen 2'));

      await expectStatus('La imagen 2 es la nueva portada.');
      expect(writes(api)).toEqual([[patchOf(32), { isCover: true }]]);
      expect(within(card(2)).getByText('★ Portada')).toBeVisible();
      expect(within(card(1)).queryByText('★ Portada')).toBeNull();
      expect(button('Usar como portada la imagen 1')).toHaveAttribute('aria-disabled', 'false');
    });

    it('takes the focus with the click, even from a text field', async () => {
      (await open()).on(patchOf(32), ok({ ...second, isCover: true }));
      await userEvent.click(within(card(2)).getByLabelText('Texto alternativo (español)'));

      await userEvent.click(button('Usar como portada la imagen 2'));

      await expectStatus('La imagen 2 es la nueva portada.');
      expect(button('Usar como portada la imagen 2')).toHaveFocus();
    });

    it('reloads when it changed at the same time somewhere else', async () => {
      const api = (await open()).on(patchOf(32), apiError(409, 'COVER_CONFLICT'));
      await userEvent.click(button('Usar como portada la imagen 2'));

      expect(await within(card(2)).findByRole('alert')).toHaveTextContent(
        'La portada cambió al mismo tiempo. Revisá las imágenes y probá de nuevo',
      );
      expect(count(api, GET)).toBe(2);
    });
  });

  describe('order', () => {
    it('moves an image, says where it went and keeps the focus on the same button', async () => {
      const api = (await open()).on(
        ORDER,
        ok([
          { ...second, sortOrder: 0 },
          { ...first, sortOrder: 1 },
        ]),
      );
      expect(button('Mover antes la imagen 1')).toHaveAttribute('aria-disabled', 'true');

      await userEvent.click(button('Mover después la imagen 1'));

      await expectStatus('Imagen movida a la posición 2 de 2');
      expect(writes(api)).toEqual([[ORDER, { imageIds: [32, 31] }]]);
      expect(within(card(2)).getByText('★ Portada')).toBeVisible();
      // It is the same button: now it belongs to image 2, the last one.
      await waitFor(() => expect(button('Mover después la imagen 2')).toHaveFocus());
      expect(button('Mover después la imagen 2')).toHaveAttribute('aria-disabled', 'true');
    });

    it('keeps the focus when an image reaches the first place too', async () => {
      (await open()).on(
        ORDER,
        ok([
          { ...second, sortOrder: 0 },
          { ...first, sortOrder: 1 },
        ]),
      );

      await userEvent.click(button('Mover antes la imagen 2'));

      await expectStatus('Imagen movida a la posición 1 de 2');
      // Unusable now, but still focusable: aria-disabled, not disabled.
      await waitFor(() => expect(button('Mover antes la imagen 1')).toHaveFocus());
      expect(button('Mover antes la imagen 1')).toHaveAttribute('aria-disabled', 'true');
      expect(button('Mover antes la imagen 1')).not.toBeDisabled();
    });

    it('does not send a move that is not possible', async () => {
      const api = await open();
      await userEvent.click(button('Mover antes la imagen 1'));
      await userEvent.click(button('Mover después la imagen 2'));
      expect(writes(api)).toEqual([]);
    });

    it('reloads and says so when the images changed somewhere else', async () => {
      const api = (await open()).on(ORDER, apiError(400, 'INVALID_IMAGE_ORDER'));
      // open() already took the first answer: this is the one the reload gets.
      api.on(GET, ok(project({ images: [first, second, image(33)] })));
      await userEvent.click(button('Mover después la imagen 1'));

      expect(await within(card(1)).findByRole('alert')).toHaveTextContent(
        'Las imágenes cambiaron en otra pestaña o ventana. Se recargó la lista: probá de nuevo.',
      );
      await waitFor(() => expect(section()).toHaveAccessibleName('Imágenes (3 de 12)'));
    });

    it('can be retried after a network failure, without reloading', async () => {
      const api = (await open()).on(
        ORDER,
        networkError(),
        ok([
          { ...second, sortOrder: 0 },
          { ...first, sortOrder: 1 },
        ]),
      );
      await userEvent.click(button('Mover después la imagen 1'));

      expect(await within(card(1)).findByRole('alert')).toHaveTextContent('No se pudo conectar');
      expect(count(api, GET)).toBe(1);
      await userEvent.click(within(card(1)).getByRole('button', { name: 'Reintentar' }));

      await expectStatus('Imagen movida a la posición 2 de 2');
      expect(writes(api)).toEqual([
        [ORDER, { imageIds: [32, 31] }],
        [ORDER, { imageIds: [32, 31] }],
      ]);
    });
  });

  describe('removing', () => {
    it('asks first, naming the image, and then says which one is the cover', async () => {
      const api = (await open()).on(deleteOf(31), ok(null));
      // open() already took the first answer: this is the one the reload gets.
      api.on(GET, ok(project({ images: [{ ...second, isCover: true, sortOrder: 0 }] })));

      await userEvent.click(button('Quitar imagen 1'));
      const dialog = within(
        screen.getByRole('dialog', { name: 'Quitar la imagen 1 («Captura del panel»)' }),
      );
      expect(
        dialog.getByText(
          'Se quita de este proyecto y se borra el archivo si no se usa en otro lado.',
        ),
      ).toBeVisible();
      expect(writes(api)).toEqual([]);
      await userEvent.click(dialog.getByRole('button', { name: 'Quitar imagen' }));

      await expectStatus('Se quitó la imagen 1. La portada ahora es la imagen 1.');
      expect(writes(api)).toEqual([[deleteOf(31), undefined]]);
      await waitFor(() => expect(section()).toHaveAccessibleName('Imágenes (1 de 12)'));
      await waitFor(() =>
        expect(screen.getByRole('heading', { level: 2, name: 'Imágenes (1 de 12)' })).toHaveFocus(),
      );
    });

    it('gives the focus back to its button when the dialog is cancelled', async () => {
      await open();
      await userEvent.click(within(card(2)).getByLabelText('Texto alternativo (español)'));
      await userEvent.click(button('Quitar imagen 2'));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }),
      );

      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(button('Quitar imagen 2')).toHaveFocus());
    });

    it('does not offer to remove the only image of a published, active project', async () => {
      const api = await open(project({ status: 'published', publishedAt: NOW, images: [first] }));
      const remove = button('Quitar imagen 1');

      expect(remove).toHaveAttribute('aria-disabled', 'true');
      expect(remove).toHaveAccessibleDescription(
        'No se puede quitar la última imagen de un proyecto publicado y activo. Antes despublicalo o desactivalo',
      );
      await userEvent.click(remove);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(writes(api)).toEqual([]);
    });

    it('says why when the server refuses, and leaves only "Cerrar"', async () => {
      (await open()).on(deleteOf(32), apiError(409, 'COVER_REQUIRED'));
      await userEvent.click(button('Quitar imagen 2'));
      const dialog = within(screen.getByRole('dialog'));
      await userEvent.click(dialog.getByRole('button', { name: 'Quitar imagen' }));

      expect(await dialog.findByRole('alert')).toHaveTextContent(
        'No se puede quitar la última imagen de un proyecto publicado y activo.',
      );
      expect(dialog.queryByRole('button', { name: 'Quitar imagen' })).toBeNull();
      expect(dialog.getByRole('button', { name: 'Cerrar' })).toHaveFocus();
    });

    it('reloads when the image was already gone', async () => {
      const api = (await open()).on(deleteOf(32), apiError(404, 'IMAGE_NOT_FOUND'));
      // open() already took the first answer: this is the one the reload gets.
      api.on(GET, ok(project({ images: [first] })));
      await userEvent.click(button('Quitar imagen 2'));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar imagen' }),
      );

      expect(await screen.findByText('Esta imagen ya no existe')).toBeVisible();
      await waitFor(() => expect(section()).toHaveAccessibleName('Imágenes (1 de 12)'));
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('refreshes the public site after', () => {
    const publicStale = () => view.client.getQueryState(['projects', 'es'])?.isInvalidated;

    it.each([
      [
        'an upload',
        (api: Api) => api.on(UPLOAD, ok(image(40), {}, 201)),
        () => choose(file('nueva.png')),
      ],
      [
        'a change of order',
        (api: Api) =>
          api.on(
            ORDER,
            ok([
              { ...second, sortOrder: 0 },
              { ...first, sortOrder: 1 },
            ]),
          ),
        () => userEvent.click(button('Mover después la imagen 1')),
      ],
      [
        'a change of cover',
        (api: Api) => api.on(patchOf(32), ok({ ...second, isCover: true })),
        () => userEvent.click(button('Usar como portada la imagen 2')),
      ],
      [
        'a removal',
        (api: Api) => api.on(deleteOf(32), ok(null)),
        async () => {
          await userEvent.click(button('Quitar imagen 2'));
          await userEvent.click(
            within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar imagen' }),
          );
        },
      ],
      [
        'saving the texts',
        (api: Api) => api.on(patchOf(32), ok({ ...second, altEs: 'Algo' })),
        async () => {
          await userEvent.type(
            within(card(2)).getByLabelText('Texto alternativo (español)'),
            'Algo',
          );
          await userEvent.click(within(card(2)).getByRole('button', { name: 'Guardar textos' }));
        },
      ],
    ])('%s', async (_, mock, act) => {
      mock(await open());
      view.client.setQueryData(['projects', 'es'], []);
      expect(publicStale()).toBe(false);

      await act();

      await waitFor(() => expect(publicStale()).toBe(true));
    });
  });

  it('goes back to the list if the project no longer exists', async () => {
    const api = (await open()).on(ORDER, apiError(404, 'PROJECT_NOT_FOUND'));
    api.on('GET /admin/projects?includeDeactivated=false', ok([]));
    await userEvent.click(button('Mover después la imagen 1'));

    expect(await screen.findByRole('heading', { level: 1, name: 'Proyectos' }, slow)).toBeVisible();
    expect(await screen.findByText('Este proyecto ya no existe')).toBeVisible();
  });
});

// PR 6 uses the same manager for experiences, which have no cover.
describe('images of an experience', () => {
  const EXPERIENCE = '/admin/experiences/7/images';
  const plain = (id: number, overrides: Partial<AdminImage> = {}): AdminImage => {
    const copy: AdminImage = image(id, overrides);
    delete copy.isCover;
    return copy;
  };

  function Screen({ initial }: { initial: AdminImage[] }) {
    const [images, setImages] = useState(initial);
    return (
      <ImageManager
        owner="experiences"
        ownerId={7}
        headingId="experience-images"
        images={images}
        keepsLastImage
        onImages={setImages}
        reload={async () => undefined}
        onGone={() => {}}
        onDirtyChange={() => {}}
      />
    );
  }

  async function openExperience(initial: AdminImage[]) {
    const api = mockSignedIn();
    renderPanel({ 'experiences/7': <Screen initial={initial} /> }, '/admin/experiences/7');
    await screen.findByRole('region', { name: /^Imágenes/ }, slow);
    return api;
  }

  it('has no cover, and its only image can be removed', async () => {
    const api = (await openExperience([plain(51)])).on(`DELETE ${EXPERIENCE}/51`, ok(null));

    expect(screen.queryByText('★ Portada')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Usar como portada/ })).toBeNull();
    const remove = button('Quitar imagen 1');
    expect(remove).toHaveAttribute('aria-disabled', 'false');

    await userEvent.click(remove);
    const dialog = within(screen.getByRole('dialog'));
    expect(
      dialog.getByText(
        'Se quita de esta experiencia y se borra el archivo si no se usa en otro lado.',
      ),
    ).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Quitar imagen' }));

    await expectStatus('Se quitó la imagen 1.');
    expect(writes(api)).toEqual([[`DELETE ${EXPERIENCE}/51`, undefined]]);
    expect(within(section()).getByText('Todavía no hay imágenes.')).toBeVisible();
  });

  it('uploads and reorders through its own endpoints', async () => {
    const api = (await openExperience([plain(51), plain(52)]))
      .on(`POST ${EXPERIENCE}`, ok(plain(53), {}, 201))
      .on(`PUT ${EXPERIENCE}/order`, ok([plain(52), plain(51), plain(53)]));

    await choose(file('oficina.png'));
    await waitFor(() => expect(section()).toHaveAccessibleName('Imágenes (3 de 12)'));
    await userEvent.click(button('Mover después la imagen 1'));

    await expectStatus('Imagen movida a la posición 2 de 3');
    expect(writes(api).map(([route]) => route)).toEqual([
      `POST ${EXPERIENCE}`,
      `PUT ${EXPERIENCE}/order`,
    ]);
  });
});
