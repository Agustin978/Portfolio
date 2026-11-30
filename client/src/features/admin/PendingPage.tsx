import { useLocation } from 'react-router';
import { PageHeading } from './layout/PageHeading';
import { navItems } from './layout/navItems';
import { strings } from './strings';

// Holds the place of the screens that PRs 3 to 7 add. Their paths exist from the start, so the
// public site can never take one.
export function PendingPage() {
  const { pathname } = useLocation();
  const section = navItems.find(({ to }) => to !== '/admin' && pathname.startsWith(to));

  return (
    <>
      <PageHeading title={section?.label ?? strings.panel} />
      <p className="m-0 text-base text-muted">{strings.pending.body}</p>
    </>
  );
}
