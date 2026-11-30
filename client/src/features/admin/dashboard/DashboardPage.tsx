import { PageHeading } from '../layout/PageHeading';
import { strings } from '../strings';

// The counts arrive in PR 8, once the screens they link to exist.
export function DashboardPage() {
  return (
    <>
      <PageHeading title={strings.nav.home} />
      <p className="m-0 text-base text-muted">{strings.home.body}</p>
    </>
  );
}
