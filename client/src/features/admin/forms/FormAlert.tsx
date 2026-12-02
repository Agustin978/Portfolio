import { useEffect, useRef, type ReactNode } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';
import { strings } from '../strings';
import { keepFieldFocus } from './FormActions';

interface FormAlertProps {
  message: string;
  // Only for failures that trying again can fix.
  onRetry?: () => void;
  // Something else that helps, such as a link.
  children?: ReactNode;
}

export function FormAlert({ message, onRetry, children }: FormAlertProps) {
  const alert = useRef<HTMLDivElement>(null);

  // It pushes the buttons down. If they were at the bottom of the screen, part of it would be off
  // screen. "nearest" does not move anything if all of it can already be seen. In braces: browsers
  // now return a promise, and React would take it for the cleanup and call it.
  useEffect(() => {
    alert.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <div
      ref={alert}
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-danger bg-danger-soft p-4"
    >
      <p className="m-0 text-base text-danger">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          {...keepFieldFocus}
          className={pillClassName('secondary')}
        >
          {strings.errors.retry}
        </button>
      )}
      {children}
    </div>
  );
}
