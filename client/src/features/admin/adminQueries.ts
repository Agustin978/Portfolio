import type { QueryClient } from '@tanstack/react-query';

// Every key of the panel starts with this one: ['admin', 'projects', 12].
export const ADMIN_KEY = 'admin';

// The panel shares the site's cache, so a save can refresh both, but not its 5-minute staleTime:
// here each screen must open with current data. Focus does not refetch, because new data could
// arrive in the middle of an edit.
export const configureAdminQueries = (client: QueryClient) =>
  client.setQueryDefaults([ADMIN_KEY], { staleTime: 0, refetchOnWindowFocus: false });

// After a save: refresh that resource in the panel, and everything the public site has cached.
export const invalidateAfterSave = (client: QueryClient, resource: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: [ADMIN_KEY, resource] }),
    client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== ADMIN_KEY }),
  ]);
