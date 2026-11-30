import { Navigate, Outlet, useLocation } from 'react-router';
import { AdminLayout } from '../layout/AdminLayout';
import { SessionCheck } from './SessionCheck';
import { useSession } from './session';

// Only decides what to show: the real protection is on the server, in every admin call.
export function ProtectedRoute() {
  const session = useSession();
  const { pathname, search, hash } = useLocation();

  if (session.data === undefined) {
    return session.isError && !session.isFetching ? (
      <SessionCheck error={session.error} onRetry={() => void session.refetch()} />
    ) : (
      <SessionCheck />
    );
  }
  if (session.data === null) {
    return <Navigate to="/admin/login" replace state={{ from: `${pathname}${search}${hash}` }} />;
  }
  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}
