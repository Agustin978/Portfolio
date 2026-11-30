import { useQuery, type QueryClient } from '@tanstack/react-query';
import { getSession, type AdminSession } from '../../../services/admin/auth.service';
import { ADMIN_KEY } from '../adminQueries';

export const SESSION_KEY = [ADMIN_KEY, 'me'] as const;

// Asked once. It never refetches by itself: a 401 in the background would send the person to the
// login and lose a form. An expired session shows up in the next admin call, which opens the
// dialog to sign in again.
export const useSession = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: ({ signal }) => getSession(signal),
    staleTime: Infinity,
  });

export const hasSession = (client: QueryClient) =>
  Boolean(client.getQueryData<AdminSession | null>(SESSION_KEY));

export const startSession = (client: QueryClient, session: AdminSession) =>
  client.setQueryData<AdminSession | null>(SESSION_KEY, session);

// Empties the whole cache, queries and mutations. "No session" is written down rather than just
// removed: ProtectedRoute is watching it, and that is what sends the person to the login.
export function endSession(client: QueryClient) {
  const [scope, me] = SESSION_KEY;
  client.removeQueries({
    predicate: ({ queryKey }) => !(queryKey[0] === scope && queryKey[1] === me),
  });
  client.getMutationCache().clear();
  client.setQueryData<AdminSession | null>(SESSION_KEY, null);
}

// Where to go after signing in. It comes from the history state, so only panel paths are accepted.
export function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  const inPanel = typeof from === 'string' && /^\/admin(?:[/?#]|$)/.test(from);
  return inPanel && !from.startsWith('/admin/login') ? from : '/admin';
}
