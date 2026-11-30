import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { mockApi } from '../helpers/mockApi';
import { renderSite } from '../helpers/site';

// The panel's chunk could not be fetched, for example because the connection dropped.
vi.mock('../../src/features/admin', () => {
  throw new TypeError('Failed to fetch dynamically imported module');
});

it('says that the panel could not load, with a retry', async () => {
  const api = mockApi();
  renderSite('/admin/projects/5');

  expect(
    await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar el panel' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex, nofollow',
  );
  expect(api.calls).toHaveLength(0);
});
