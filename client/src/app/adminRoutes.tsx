import { lazy } from 'react';
import type { RouteObject } from 'react-router';
import { AdminRoute } from './AdminRoute';
import { loadAdmin } from './loadAdmin';

// The public bundle only knows these paths. Which screen each one shows is decided by AdminScreen,
// inside the panel's chunk, so adding screens does not make the site heavier.
const LoginPage = lazy(() => loadAdmin().then((admin) => ({ default: admin.LoginPage })));
const ProtectedRoute = lazy(() => loadAdmin().then((admin) => ({ default: admin.ProtectedRoute })));
const AdminScreen = lazy(() => loadAdmin().then((admin) => ({ default: admin.AdminScreen })));

// Every path is declared on purpose. React Router ranks whole paths, not just the first segment:
// "/admin/*" would lose "/admin/projects/5" to the public "/:lang/projects/:slug".
export const SCREEN_PATHS = [
  'projects',
  'projects/new',
  'projects/:id',
  'experiences',
  'experiences/new',
  'experiences/:id',
  'categories',
  'technologies',
  'social-links',
  'profile',
  'messages',
  'messages/:id',
  '*',
];

export const adminRoutes: RouteObject = {
  path: '/admin',
  element: <AdminRoute />,
  children: [
    { path: 'login', element: <LoginPage /> },
    {
      element: <ProtectedRoute />,
      children: [
        { index: true, element: <AdminScreen path="" /> },
        ...SCREEN_PATHS.map((path) => ({ path, element: <AdminScreen path={path} /> })),
      ],
    },
  ],
};
