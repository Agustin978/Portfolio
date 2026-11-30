import { apiClient, type RequestOptions } from '../apiClient';

// Every call carries the session cookie and recovers from an expired session. Paths are relative
// to /admin, so a public endpoint cannot get the cookie by mistake.
const withSession = (options: RequestOptions = {}): RequestOptions => ({
  ...options,
  credentials: 'include',
  reauthenticate: true,
});

export const adminClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiClient.get<T>(`/admin${path}`, withSession(options)),
  post: <T>(path: string, body: unknown, options?: RequestOptions) =>
    apiClient.post<T>(`/admin${path}`, body, withSession(options)),
  put: <T>(path: string, body: unknown, options?: RequestOptions) =>
    apiClient.put<T>(`/admin${path}`, body, withSession(options)),
  patch: <T>(path: string, body: unknown, options?: RequestOptions) =>
    apiClient.patch<T>(`/admin${path}`, body, withSession(options)),
  delete: <T>(path: string, options?: RequestOptions) =>
    apiClient.delete<T>(`/admin${path}`, withSession(options)),
};
