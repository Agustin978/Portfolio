import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import { PageHeading } from '../layout/PageHeading';
import { StandaloneScreen } from '../layout/StandaloneScreen';
import { strings } from '../strings';
import { LoginForm } from './LoginForm';
import { SessionCheck } from './SessionCheck';
import { returnPath, startSession, useSession } from './session';

export function LoginPage() {
  const client = useQueryClient();
  const location = useLocation();
  const session = useSession();

  // Covers both signing in here and arriving with a session: it goes back to where the person was
  // headed, or to the home of the panel.
  if (session.data) return <Navigate to={returnPath(location.state)} replace />;
  // If the check fails, the form still shows: signing in reports its own errors.
  if (session.isPending) return <SessionCheck />;

  return (
    <StandaloneScreen>
      <PageHeading title={strings.login.title} />
      <LoginForm
        submitLabel={strings.login.submit}
        onSuccess={(admin) => startSession(client, admin)}
      />
    </StandaloneScreen>
  );
}
