import { Link } from 'react-router';
import { pillClassName } from '../../components/ui/PillLink';
import { PageHeading } from './layout/PageHeading';
import { strings } from './strings';

export function AdminNotFound() {
  return (
    <>
      <PageHeading title={strings.notFound.title} />
      <p className="m-0 text-base text-muted">{strings.notFound.body}</p>
      <div>
        <Link to="/admin" className={pillClassName('primary')}>
          {strings.notFound.home}
        </Link>
      </div>
    </>
  );
}
