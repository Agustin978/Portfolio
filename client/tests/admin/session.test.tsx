import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { returnPath } from '../../src/features/admin/auth/session';
import { admin, mockSignedIn, signedIn, signedOut } from '../helpers/admin';
import { apiError, hang, mockApi, ok } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });

async function signIn() {
  await userEvent.type(screen.getByLabelText('Email'), admin.email);
  await userEvent.type(screen.getByLabelText('Contraseña'), 'a-test-password');
  await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('session check', () => {
  it('asks /auth/me once, with the cookie, and shows an accessible loading state', async () => {
    const api = mockApi().on('GET /auth/me', hang);
    renderSite('/admin/projects');

    expect(await heading('Comprobando la sesión')).toBeVisible();
    const statuses = screen.getAllByRole('status').map((status) => status.textContent);
    expect(statuses).toContain('Cargando…');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(api.calls.map(({ route, credentials }) => [route, credentials])).toEqual([
      ['GET /auth/me', 'include'],
    ]);
  });

  it('sends a 401 to the login, without the dialog, and comes back after signing in', async () => {
    mockApi().on('GET /auth/me', signedOut()).on('POST /auth/login', signedIn());
    const { router } = renderSite('/admin/messages/5?tab=a#b');

    expect(await heading('Iniciar sesión')).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin/login');
    expect(screen.queryByRole('dialog')).toBeNull();

    await signIn();

    const title = await heading('Mensajes');
    const { pathname, search, hash } = router.state.location;
    expect(`${pathname}${search}${hash}`).toBe('/admin/messages/5?tab=a#b');
    await waitFor(() => expect(title).toHaveFocus());
  });

  it('sends someone who is already signed in from the login to the home', async () => {
    mockSignedIn();
    const { router } = renderSite('/admin/login');

    expect(await heading('Inicio')).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin');
  });

  it('shows a server error with a retry, instead of sending the person to the login', async () => {
    mockApi().on('GET /auth/me', apiError(500, 'INTERNAL_ERROR'), signedIn());
    renderSite('/admin');

    expect(await heading('No se pudo comprobar la sesión')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('El servidor tuvo un problema.');

    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await heading('Inicio')).toBeVisible();
  });

  it('still shows the login form when the check fails there', async () => {
    mockApi().on('GET /auth/me', apiError(500, 'INTERNAL_ERROR'));
    renderSite('/admin/login');

    expect(await screen.findByLabelText('Contraseña', {}, { timeout: 5000 })).toBeVisible();
  });
});

describe('logout', () => {
  const logoutButton = () => screen.getByRole('button', { name: 'Salir' });

  it('empties the whole cache and goes to the login', async () => {
    const api = mockSignedIn().on('POST /auth/logout', ok(null));
    const { client, router } = renderSite('/admin/messages');
    await heading('Mensajes');
    client.setQueryData(['admin', 'messages'], [{ name: 'Ana' }]);
    client.setQueryData(['profile', 'es'], { fullName: 'Agustín' });
    client.getMutationCache().build(client, { mutationKey: ['admin', 'save'] });

    await userEvent.click(logoutButton());

    expect(await heading('Iniciar sesión')).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin/login');
    // All that is left is the note that nobody is signed in.
    const left = client.getQueryCache().getAll();
    expect(left.map(({ queryKey, state }) => [queryKey, state.data])).toEqual([
      [['admin', 'me'], null],
    ]);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(api.calls.map(({ route, credentials }) => [route, credentials])).toEqual([
      ['GET /auth/me', 'include'],
      ['POST /auth/logout', 'include'],
    ]);
  });

  it('keeps the session and says so when it fails', async () => {
    mockSignedIn().on('POST /auth/logout', apiError(500, 'INTERNAL_ERROR'));
    const { router } = renderSite('/admin');
    await heading('Inicio');

    await userEvent.click(logoutButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo cerrar la sesión. Probá de nuevo.',
    );
    expect(router.state.location.pathname).toBe('/admin');
    expect(logoutButton()).toHaveAttribute('aria-disabled', 'false');
  });

  it('is sent only once on a double click', async () => {
    const api = mockSignedIn().on('POST /auth/logout', hang);
    renderSite('/admin');
    await heading('Inicio');

    await userEvent.dblClick(logoutButton());

    expect(screen.getByRole('button', { name: 'Saliendo…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1);
  });
});

describe('returnPath', () => {
  it.each([
    [{ from: '/admin/projects/5?a=1#b' }, '/admin/projects/5?a=1#b'],
    [{ from: '/admin?a=1' }, '/admin?a=1'],
    [{ from: '/admin/login' }, '/admin'],
    [{ from: '/es' }, '/admin'],
    [{ from: '/administrator' }, '/admin'],
    [{ from: '//evil.example' }, '/admin'],
    [{ from: 'https://evil.example/admin' }, '/admin'],
    [{ from: 5 }, '/admin'],
    [null, '/admin'],
  ])('%o goes to %s', (state, expected) => {
    expect(returnPath(state)).toBe(expected);
  });
});
