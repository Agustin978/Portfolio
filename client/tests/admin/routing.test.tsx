import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { matchRoutes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { adminRoutes, SCREEN_PATHS } from '../../src/app/adminRoutes';
import { routes } from '../../src/app/router';
import i18n from '../../src/i18n';
import { mockSignedIn, signedIn, signedOut } from '../helpers/admin';
import { hang, mockApi } from '../helpers/mockApi';
import { mockSite, renderSite } from '../helpers/site';

afterEach(async () => {
  await i18n.changeLanguage('es');
});

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });
const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');

const panelUrls = [
  '/admin',
  '/admin/login',
  ...SCREEN_PATHS.map((path) => `/admin/${path.replace(':id', '5').replace('*', 'nothing')}`),
  '/admin/projects/5/nothing',
];

describe('which routes belong to the panel', () => {
  const orders = {
    'as declared': routes,
    'in reverse order': [...routes].reverse(),
  };

  it.each(Object.entries(orders))('takes every panel URL from the site (%s)', (_, tree) => {
    for (const url of panelUrls) {
      expect(matchRoutes(tree, url)?.[0]?.route, url).toBe(adminRoutes);
    }
  });

  it.each(Object.entries(orders))('leaves the site its own URLs (%s)', (_, tree) => {
    for (const url of ['/', '/es', '/en', '/es/projects/rucvm', '/es/admin', '/administrator']) {
      expect(matchRoutes(tree, url)?.[0]?.route, url).not.toBe(adminRoutes);
    }
  });
});

describe('panel screens', () => {
  it.each([
    ['/admin', 'Inicio'],
    ['/admin/projects', 'Proyectos'],
    ['/admin/projects/new', 'Nuevo proyecto'],
    ['/admin/projects/5', 'Editar proyecto'],
    ['/admin/experiences', 'Experiencia'],
    ['/admin/experiences/new', 'Nueva experiencia'],
    ['/admin/experiences/5', 'Editar experiencia'],
    ['/admin/categories', 'Categorías'],
    ['/admin/technologies', 'Tecnologías'],
    ['/admin/social-links', 'Redes'],
    ['/admin/profile', 'Perfil'],
    ['/admin/messages/5', 'Mensajes'],
    ['/admin/nothing', 'Pantalla no encontrada'],
  ])('%s shows "%s", titled and out of search engines', async (url, name) => {
    mockSignedIn();
    renderSite(url);

    expect(await heading(name)).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(robots()).toBe('noindex, nofollow');
    await waitFor(() => expect(document.title).toBe(`${name} · Panel · Agustín`));
  });

  it('keeps the login and the session check out of search engines too', async () => {
    mockApi().on('GET /auth/me', signedOut());
    const login = renderSite('/admin/login');
    expect(await heading('Iniciar sesión')).toBeVisible();
    expect(robots()).toBe('noindex, nofollow');
    expect(document.title).toBe('Iniciar sesión · Panel · Agustín');
    login.unmount();

    mockApi().on('GET /auth/me', hang);
    renderSite('/admin');
    expect(await heading('Comprobando la sesión')).toBeVisible();
    expect(robots()).toBe('noindex, nofollow');
  });

  it('is in Spanish even in an English browser, and gives the site its language back', async () => {
    await i18n.changeLanguage('en');
    mockSite({}, 'en').on('GET /auth/me', signedIn());
    const { router } = renderSite('/admin');

    expect(await heading('Inicio')).toBeVisible();
    expect(document.documentElement.lang).toBe('es');

    await router.navigate('/en');
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(robots()).toBeUndefined();
  });
});

describe('moving between screens', () => {
  it('does not take the focus on the first screen', async () => {
    mockSignedIn();
    renderSite('/admin');

    expect(await heading('Inicio')).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  it('moves the focus to the h1 and announces the new screen', async () => {
    mockSignedIn();
    renderSite('/admin');
    await heading('Inicio');

    const nav = screen.getByRole('navigation', { name: 'Panel' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Categorías' }));

    const title = await heading('Categorías');
    await waitFor(() => expect(title).toHaveFocus());
    expect(title).toHaveAttribute('tabindex', '-1');
    const announced = screen.getAllByRole('status').map((status) => status.textContent);
    expect(announced).toContain('Categorías');
  });

  it('leaves the focus alone when only the query changes', async () => {
    mockSignedIn();
    const { router } = renderSite('/admin/messages');
    const title = await heading('Mensajes');

    await router.navigate('/admin/messages?page=2');

    await waitFor(() => expect(router.state.location.search).toBe('?page=2'));
    expect(title).not.toHaveFocus();
  });
});
