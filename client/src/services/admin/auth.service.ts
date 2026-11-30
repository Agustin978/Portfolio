import { ApiError, apiClient } from '../apiClient';

export interface AdminSession {
  id: number;
  email: string;
}

// These calls send the cookie but never open the dialog to sign in again: they are how the panel
// finds out whether there is a session, and how it gets one.
const credentials = 'include';

// null means "not signed in", which is a normal answer. Anything else is a real error.
export async function getSession(signal?: AbortSignal): Promise<AdminSession | null> {
  try {
    const body = await apiClient.get<{ admin: AdminSession }>('/auth/me', { signal, credentials });
    return body.data.admin;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') return null;
    throw error;
  }
}

export const login = (email: string, password: string) =>
  apiClient
    .post<{ admin: AdminSession }>('/auth/login', { email, password }, { credentials })
    .then((body) => body.data.admin);

export const logout = () =>
  apiClient.post<null>('/auth/logout', undefined, { credentials }).then(() => undefined);
