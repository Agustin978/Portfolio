import { pillClassName } from '../../../components/ui/PillLink';
import { strings } from '../strings';
import { keepFieldFocus } from './FormActions';

interface FormAlertProps {
  message: string;
  // Only for failures that trying again can fix.
  onRetry?: () => void;
}

export function FormAlert({ message, onRetry }: FormAlertProps) {
  return (
    <div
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
    </div>
  );
}
