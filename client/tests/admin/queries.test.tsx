import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createQueryClient } from '../../src/app/queryClient';
import { configureAdminQueries, invalidateAfterSave } from '../../src/features/admin/adminQueries';
import { mockSignedIn, renderPanel } from '../helpers/admin';

const optionsOf = (client: QueryClient, queryKey: string[]) =>
  new QueryObserver(client, { queryKey, enabled: false }).options;

describe('admin query settings', () => {
  it('drops the 5-minute staleTime for the panel only', () => {
    const client = createQueryClient();
    configureAdminQueries(client);

    expect(optionsOf(client, ['admin', 'projects'])).toMatchObject({
      staleTime: 0,
      refetchOnWindowFocus: false,
    });
    expect(optionsOf(client, ['projects', 'es']).staleTime).toBe(5 * 60_000);
  });

  it('is in place before the first screen of the panel renders', async () => {
    mockSignedIn();
    const { client } = renderPanel({ test: <h1>Prueba</h1> }, '/admin/test');

    expect(client.getQueryDefaults(['admin', 'projects'])).toMatchObject({ staleTime: 0 });
    expect(await screen.findByRole('heading', { name: 'Prueba' })).toBeVisible();
  });
});

describe('invalidateAfterSave', () => {
  it('refreshes that resource and the public site, not the rest of the panel', async () => {
    const client = createQueryClient();
    const keys = [
      ['admin', 'projects'],
      ['admin', 'projects', '5'],
      ['admin', 'messages'],
      ['admin', 'me'],
      ['projects', 'es'],
      ['profile', 'en'],
    ];
    for (const key of keys) client.setQueryData(key, {});

    await invalidateAfterSave(client, 'projects');

    const invalidated = keys.filter((key) => client.getQueryState(key)!.isInvalidated);
    expect(invalidated).toEqual([
      ['admin', 'projects'],
      ['admin', 'projects', '5'],
      ['projects', 'es'],
      ['profile', 'en'],
    ]);
  });
});
