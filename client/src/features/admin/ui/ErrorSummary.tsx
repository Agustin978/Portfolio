import { useEffect, useRef } from 'react';
import { strings } from '../strings';

interface ErrorSummaryProps {
  // In the order of the form. Fields without a message are skipped.
  errors: { id: string; message?: string }[];
  // Goes up with every attempt to send. Nothing shows before the first one; after each, the
  // summary takes the focus if there are errors.
  attempt: number;
  title?: string;
}

export function ErrorSummary({
  errors,
  attempt,
  title = strings.form.summaryTitle,
}: ErrorSummaryProps) {
  const summary = useRef<HTMLDivElement>(null);
  const shown = errors.filter(({ message }) => message);

  useEffect(() => {
    if (attempt > 0) summary.current?.focus();
  }, [attempt]);

  if (attempt === 0 || shown.length === 0) return null;

  return (
    <div
      ref={summary}
      role="alert"
      tabIndex={-1}
      className="rounded-xl border border-danger bg-danger-soft p-4"
    >
      <p className="m-0 font-medium text-danger">{title}</p>
      <ul className="m-0 flex list-none flex-col p-0">
        {shown.map(({ id, message }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              onClick={(event) => {
                // Just the focus: changing the hash would add a history entry.
                event.preventDefault();
                document.getElementById(id)?.focus();
              }}
              className="inline-flex min-h-11 items-center text-danger underline underline-offset-4"
            >
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
