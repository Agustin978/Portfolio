import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorBlock } from '../../../components/ui/ErrorBlock';
import { canRetry } from '../../../lib/apiErrors';
import { adminErrorMessage } from '../adminErrors';
import { strings } from '../strings';

interface QueryContentProps<Data> {
  query: UseQueryResult<Data>;
  // Runs before retrying: the retry button goes away, so the focus has to move.
  onRetry: () => void;
  children: (data: Data) => ReactNode;
}

// Loading, error and content of a screen. Once there is data it stays, even if a later refresh
// fails: a form on screen must not be replaced by an error.
export function QueryContent<Data>({ query, onRetry, children }: QueryContentProps<Data>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;

  if (query.isError && !query.isFetching) {
    return (
      <ErrorBlock
        message={adminErrorMessage(query.error)}
        retryLabel={strings.errors.retry}
        onRetry={
          canRetry(query.error)
            ? () => {
                onRetry();
                void query.refetch();
              }
            : undefined
        }
      />
    );
  }

  return (
    <p role="status" className="m-0 text-base text-muted">
      {strings.list.loading}
    </p>
  );
}
