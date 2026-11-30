import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { Providers } from '../../src/app/Providers';
import { createQueryClient } from '../../src/app/queryClient';
import { AdminRoot, LoginPage, ProtectedRoute } from '../../src/features/admin';
import { apiError, mockApi, ok } from './mockApi';

export const admin = { id: 1, email: 'admin@example.com' };
export const signedIn = () => ok({ admin });
export const signedOut = () => apiError(401, 'UNAUTHENTICATED');

export const mockSignedIn = () => mockApi().on('GET /auth/me', signedIn());

// The real panel around screens that exist only in the test, for what no real screen does yet.
export function renderPanel(screens: Record<string, ReactElement>, path: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/admin',
        element: <AdminRoot />,
        children: [
          { path: 'login', element: <LoginPage /> },
          {
            element: <ProtectedRoute />,
            children: Object.entries(screens).map(([name, element]) => ({ path: name, element })),
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  const client = createQueryClient();
  const view = render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { ...view, router, client };
}
