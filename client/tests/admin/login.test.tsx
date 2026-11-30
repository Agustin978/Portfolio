import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { admin, signedIn, signedOut } from '../helpers/admin';
import { apiError, hang, mockApi, networkError } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const PASSWORD = ' a test password ';

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

async function openLogin() {
  const view = renderSite('/admin/login');
  await screen.findByLabelText('Contraseña', {}, { timeout: 5000 });
  return view;
}

const email = () => screen.getByLabelText('Email');
const password = () => screen.getByLabelText('Contraseña');
const submitButton = () => screen.getByRole('button', { name: 'Iniciar sesión' });
const posts = (api: ReturnType<typeof mockApi>) => api.calls.filter((c) => c.method === 'POST');

async function send() {
  await userEvent.type(email(), `  ${admin.email} `);
  await userEvent.type(password(), PASSWORD);
  await userEvent.click(submitButton());
}

const mockLogin = () => mockApi().on('GET /auth/me', signedOut());

describe('login form', () => {
  it('works with password managers and offers no recovery link', async () => {
    mockLogin();
    await openLogin();

    expect(email()).toHaveAttribute('autocomplete', 'username');
    expect(email()).toHaveAttribute('type', 'email');
    expect(password()).toHaveAttribute('autocomplete', 'current-password');
    expect(password()).toHaveAttribute('type', 'password');
    for (const field of [email(), password()]) {
      expect(field).toHaveAttribute('aria-required', 'true');
      expect(field).toHaveAttribute('aria-invalid', 'false');
    }
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows and hides the password with a named button, without sending the form', async () => {
    const api = mockLogin();
    await openLogin();
    await userEvent.type(password(), PASSWORD);

    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(password()).toHaveAttribute('type', 'text');
    expect(password()).toHaveValue(PASSWORD);

    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(password()).toHaveAttribute('type', 'password');
    expect(posts(api)).toHaveLength(0);
  });

  it('sends the trimmed email and the exact password, with the cookie', async () => {
    const api = mockLogin().on('POST /auth/login', signedIn());
    const { router } = await openLogin();

    await send();

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
    expect(posts(api)).toHaveLength(1);
    expect(posts(api)[0]).toMatchObject({
      route: 'POST /auth/login',
      credentials: 'include',
      body: { email: admin.email, password: PASSWORD },
    });
  });

  it('is sent only once, and keeps the button focusable while it waits', async () => {
    const api = mockLogin().on('POST /auth/login', hang);
    await openLogin();

    await send();
    const sending = screen.getByRole('button', { name: 'Ingresando…' });
    expect(sending).toHaveAttribute('aria-disabled', 'true');
    expect(sending).toHaveFocus();

    await userEvent.click(sending);
    await userEvent.type(password(), '{Enter}');
    expect(posts(api)).toHaveLength(1);
    // The ignored attempts must not make it look finished.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sending).toHaveAccessibleName('Ingresando…');
    expect(sending).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps the password out of the cache, the storage, the URL and the console', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    mockLogin().on('POST /auth/login', apiError(401, 'INVALID_CREDENTIALS'), signedIn());
    const { client, router } = await openLogin();

    await send();
    await screen.findByRole('alert');
    await userEvent.click(submitButton());
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));

    const cached = JSON.stringify([
      client
        .getQueryCache()
        .getAll()
        .map(({ queryKey, state }) => [queryKey, state]),
      client
        .getMutationCache()
        .getAll()
        .map(({ state }) => state),
    ]);
    expect(cached).not.toContain(PASSWORD.trim());
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    expect(JSON.stringify(router.state.location)).not.toContain(PASSWORD.trim());
    for (const log of logs) {
      expect(JSON.stringify(log.mock.calls)).not.toContain(PASSWORD.trim());
    }
  });
});

describe('login errors', () => {
  it('gives one message for a 401, opens no dialog and keeps what was typed', async () => {
    const api = mockLogin().on('POST /auth/login', apiError(401, 'INVALID_CREDENTIALS'));
    await openLogin();

    await send();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/^Email o contraseña incorrectos$/);
    expect(within(alert).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(password()).toHaveValue(PASSWORD);
    expect(posts(api)).toHaveLength(1);
  });

  it('explains a 429, without a retry button', async () => {
    mockLogin().on('POST /auth/login', apiError(429, 'RATE_LIMITED'));
    await openLogin();

    await send();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Demasiados intentos. Probá de nuevo en unos minutos');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it('explains a 403 from another origin', async () => {
    mockLogin().on('POST /auth/login', apiError(403, 'FORBIDDEN_ORIGIN'));
    await openLogin();

    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Acceso no permitido desde este origen',
    );
  });

  it('offers a retry after a network failure, and never retries on its own', async () => {
    const api = mockLogin().on('POST /auth/login', networkError(), signedIn());
    const { router } = await openLogin();

    await send();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo conectar con el servidor. Revisá tu conexión.');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(posts(api)).toHaveLength(1);

    await userEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
    expect(posts(api)).toHaveLength(2);
  });
});

describe('login validation', () => {
  it('lists the errors, moves the focus to the list and links each one to its field', async () => {
    const api = mockLogin();
    await openLogin();

    await userEvent.click(submitButton());

    const summary = await screen.findByRole('alert');
    expect(summary).toHaveFocus();
    expect(summary).toHaveTextContent('Revisá estos campos:');
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Ingresá tu email.', 'Ingresá tu contraseña.']);
    expect(email()).toHaveAccessibleDescription('Ingresá tu email.');
    expect(password()).toHaveAttribute('aria-invalid', 'true');

    await userEvent.click(within(summary).getByRole('link', { name: 'Ingresá tu contraseña.' }));
    expect(password()).toHaveFocus();
    expect(posts(api)).toHaveLength(0);

    // Focused again on the next attempt, and gone once everything is right.
    await userEvent.click(submitButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());
    await userEvent.type(email(), admin.email);
    await userEvent.type(password(), PASSWORD);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('checks a field when it loses the focus, without showing the list yet', async () => {
    mockLogin();
    await openLogin();

    await userEvent.type(email(), 'not-an-email');
    await userEvent.tab();

    await waitFor(() => expect(email()).toHaveAccessibleDescription('Ingresá un email válido.'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
