import { ErrorBlock } from '../../../components/ui/ErrorBlock';
import { canRetry } from '../../../lib/apiErrors';
import { adminErrorMessage } from '../adminErrors';
import { PageHeading } from '../layout/PageHeading';
import { StandaloneScreen } from '../layout/StandaloneScreen';
import { strings } from '../strings';

interface SessionCheckProps {
  // Set when the check failed; without it, the check is still running.
  error?: unknown;
  onRetry?: () => void;
}

export function SessionCheck({ error, onRetry }: SessionCheckProps) {
  return (
    <StandaloneScreen>
      <PageHeading title={error ? strings.session.checkFailed : strings.session.checking} />
      {error ? (
        <ErrorBlock
          message={adminErrorMessage(error)}
          retryLabel={strings.errors.retry}
          onRetry={canRetry(error) ? onRetry : undefined}
        />
      ) : (
        <p role="status" className="m-0 text-base text-muted">
          {strings.session.loading}
        </p>
      )}
    </StandaloneScreen>
  );
}
