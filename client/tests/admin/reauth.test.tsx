import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { adminErrorMessage } from '../../src/features/admin/adminErrors';
import { UnsavedChangesGuard } from '../../src/features/admin/ui/UnsavedChanges';
import { adminClient } from '../../src/services/admin/adminClient';
import { admin, mockSignedIn, renderPanel, signedIn } from '../helpers/admin';
import { apiError, ok } from '../helpers/mockApi';

const expired = () => apiError(401, 'UNAUTHENTICATED');
const SAVE = 'PATCH /admin/projects/5';

// A stand-in for the forms of the next PRs: it saves with adminClient and can guard its changes.
function EditScreen({ guarded = false }: { guarded?: boolean }) {
  const [title, setTitle] = useState('');
  const [result, setResult] = useState('');
  const save = () =>
    adminClient.patch('/projects/5', { title }).then(
      () => setResult('Guardado'),
      (error: unknown) => setResult(adminErrorMessage(error)),
    );
  return (
    <>
      <h1>Editar</h1>
      <label>
        Título
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <button type="button" onClick={() => void save()}>
        Guardar
      </button>
      <button
        type="button"
        onClick={() => {
          void save();
          void adminClient.get('/categories').catch(() => {});
        }}
      >
        Guardar y cargar
      </button>
      <output>{result}</output>
      <UnsavedChangesGuard when={guarded && title !== ''} />
    </>
  );
}

async function openAndSave({ guarded = false, button = 'Guardar' } = {}) {
  const view = renderPanel({ edit: <EditScreen guarded={guarded} /> }, '/admin/edit');
  await userEvent.type(await screen.findByLabelText('Título'), 'Lo que escribí');
  await userEvent.click(screen.getByRole('button', { name: button }));
  const dialog = await screen.findByRole('dialog', { name: 'Tu sesión venció' });
  return { ...view, dialog };
}

async function signInAgain(dialog: HTMLElement) {
  await userEvent.type(within(dialog).getByLabelText('Contraseña'), 'a-test-password');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Iniciar sesión y seguir' }));
}

const saves = (api: ReturnType<typeof mockSignedIn>) =>
  api.calls.filter(({ route }) => route === SAVE);

describe('expired session while saving', () => {
  it('signs in without leaving the screen, saves once more and loses nothing', async () => {
    const api = mockSignedIn()
      .on(SAVE, expired(), ok({ id: 5 }))
      .on('POST /auth/login', signedIn());
    const { dialog, router } = await openAndSave();

    expect(dialog).toHaveAccessibleDescription(/Lo que escribiste no se pierde/);
    // The email is already there, so only the password is missing.
    expect(within(dialog).getByLabelText('Email')).toHaveValue(admin.email);
    expect(within(dialog).getByLabelText('Contraseña')).toHaveFocus();
    expect(saves(api)).toHaveLength(1);

    await signInAgain(dialog);

    expect(await screen.findByText('Guardado')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Título')).toHaveValue('Lo que escribí');
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveFocus();
    expect(router.state.location.pathname).toBe('/admin/edit');
    expect(saves(api).map(({ body, credentials }) => [body, credentials])).toEqual([
      [{ title: 'Lo que escribí' }, 'include'],
      [{ title: 'Lo que escribí' }, 'include'],
    ]);
  });

  it('keeps the dialog open after a wrong password, without repeating the save', async () => {
    const api = mockSignedIn()
      .on(SAVE, expired(), ok({ id: 5 }))
      .on('POST /auth/login', apiError(401, 'INVALID_CREDENTIALS'), signedIn());
    const { dialog } = await openAndSave();

    await signInAgain(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Email o contraseña incorrectos',
    );
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(saves(api)).toHaveLength(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Iniciar sesión y seguir' }));
    expect(await screen.findByText('Guardado')).toBeVisible();
    expect(saves(api)).toHaveLength(2);
  });

  it('reports the failure when the second attempt is also a 401, without a loop', async () => {
    const api = mockSignedIn().on(SAVE, expired()).on('POST /auth/login', signedIn());
    const { dialog } = await openAndSave();

    await signInAgain(dialog);

    expect(await screen.findByText('Tu sesión venció. Volvé a iniciar sesión.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saves(api)).toHaveLength(2);
    expect(screen.getByLabelText('Título')).toHaveValue('Lo que escribí');
  });

  it('shares one dialog between calls that fail together, and repeats each once', async () => {
    const api = mockSignedIn()
      .on(SAVE, expired(), ok({ id: 5 }))
      .on('GET /admin/categories', expired(), ok([]))
      .on('POST /auth/login', signedIn());
    const { dialog } = await openAndSave({ button: 'Guardar y cargar' });
    await waitFor(() => expect(api.calls).toHaveLength(3));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await signInAgain(dialog);

    expect(await screen.findByText('Guardado')).toBeVisible();
    await waitFor(() =>
      expect(api.calls.filter(({ route }) => route === 'GET /admin/categories')).toHaveLength(2),
    );
    expect(saves(api)).toHaveLength(2);
    expect(api.calls.filter(({ route }) => route === 'POST /auth/login')).toHaveLength(1);
  });

  it.each([
    [
      'the cancel button',
      (dialog: HTMLElement) =>
        userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar e ir al login' })),
    ],
    [
      'Escape',
      (dialog: HTMLElement) => fireEvent(dialog, new Event('cancel', { cancelable: true })),
    ],
  ])('goes to the login with %s, empties the cache and remembers the screen', async (_, cancel) => {
    const api = mockSignedIn().on(SAVE, expired()).on('POST /auth/login', signedIn());
    const { dialog, router, client } = await openAndSave();
    client.setQueryData(['admin', 'messages'], [{ name: 'Ana' }]);

    await cancel(dialog);

    expect(await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location).toMatchObject({
      pathname: '/admin/login',
      state: { from: '/admin/edit' },
    });
    expect(client.getQueryData(['admin', 'messages'])).toBeUndefined();
    expect(saves(api)).toHaveLength(1);
  });

  it('asks before cancelling when there are unsaved changes', async () => {
    mockSignedIn()
      .on(SAVE, expired(), ok({ id: 5 }))
      .on('POST /auth/login', signedIn());
    const { dialog, router } = await openAndSave({ guarded: true });
    const cancel = () =>
      userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar e ir al login' }));

    await cancel();
    const question = screen.getByRole('dialog', { name: 'Hay cambios sin guardar' });
    await userEvent.click(within(question).getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByRole('dialog', { name: 'Tu sesión venció' })).toBeVisible();
    expect(screen.getByLabelText('Título')).toHaveValue('Lo que escribí');

    await cancel();
    await userEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/login'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('failures that are not an expired session', () => {
  it.each([
    ['another 401', apiError(401, 'INVALID_CREDENTIALS'), 'Algo salió mal.'],
    ['a 403', apiError(403, 'FORBIDDEN_ORIGIN'), 'Acceso no permitido desde este origen'],
    ['a 503', apiError(503, 'UNAVAILABLE'), 'El servidor tuvo un problema.'],
    ['an unreadable body', apiError(400, 'INVALID_BODY'), 'No se pudieron leer los datos'],
  ])('%s opens no dialog and does not repeat the save', async (_, reply, message) => {
    const api = mockSignedIn().on(SAVE, reply);
    renderPanel({ edit: <EditScreen /> }, '/admin/edit');

    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText(new RegExp(message))).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saves(api)).toHaveLength(1);
  });
});
