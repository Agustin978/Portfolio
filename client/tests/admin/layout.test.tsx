import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockSignedIn, signedOut } from '../helpers/admin';
import { mockApi } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });
const nav = () => screen.getByRole('navigation', { name: 'Panel' });
const menuButton = () => screen.getByRole('button', { name: 'Menú' });

async function openPanel(path = '/admin') {
  mockSignedIn();
  return renderSite(path);
}

describe('panel layout', () => {
  it('has a skip link, one main and a navigation with every section', async () => {
    const { router } = await openPanel('/admin/projects/5');
    await heading('Editar proyecto');

    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(
      within(nav())
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Inicio',
      'Proyectos',
      'Experiencia',
      'Categorías',
      'Tecnologías',
      'Redes',
      'Perfil',
      'Mensajes',
    ]);
    // Also inside a section, and "Inicio" only on its own screen.
    const current = within(nav()).getAllByRole('link', { current: 'page' });
    expect(current.map((link) => link.textContent)).toEqual(['Proyectos']);

    await userEvent.click(screen.getByRole('link', { name: 'Saltar al contenido' }));
    expect(screen.getByRole('main')).toHaveFocus();
    expect(router.state.location.hash).toBe('');
  });

  it('opens and closes the menu, and says which', async () => {
    await openPanel();
    await heading('Inicio');

    expect(menuButton()).toHaveAttribute('aria-controls', nav().id);
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(nav()).toHaveClass('hidden');

    await userEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(nav()).not.toHaveClass('hidden');

    await userEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu with Escape and gives the focus back to its button', async () => {
    await openPanel();
    await heading('Inicio');
    await userEvent.click(menuButton());
    within(nav()).getByRole('link', { name: 'Redes' }).focus();

    await userEvent.keyboard('{Escape}');

    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton()).toHaveFocus();
  });

  it('closes the menu after choosing a screen, even the current one', async () => {
    await openPanel();
    await heading('Inicio');

    await userEvent.click(menuButton());
    await userEvent.click(within(nav()).getByRole('link', { name: 'Inicio' }));
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton()).toHaveFocus();

    await userEvent.click(menuButton());
    await userEvent.click(within(nav()).getByRole('link', { name: 'Perfil' }));
    const title = await heading('Perfil');
    await waitFor(() => expect(title).toHaveFocus());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('accessible names in the panel', () => {
  const expectNames = () => {
    const controls = [...screen.queryAllByRole('link'), ...screen.getAllByRole('button')];
    for (const control of controls) expect(control).toHaveAccessibleName(/\S/);
  };

  it.each([
    ['/admin', 'Inicio'],
    ['/admin/projects', 'Proyectos'],
    ['/admin/nothing', 'Pantalla no encontrada'],
  ])('names every link and button on %s', async (path, name) => {
    await openPanel(path);
    await heading(name);
    expectNames();
  });

  it('names every button on the login', async () => {
    mockApi().on('GET /auth/me', signedOut());
    renderSite('/admin/login');
    await heading('Iniciar sesión');
    expectNames();
  });
});
