import { useEffect, useRef } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';
import { strings } from '../strings';
import { Dialog } from './Dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  // Without it there is nothing left to confirm, and only the button to close remains.
  confirmLabel?: string;
  cancelLabel?: string;
  // "danger" for actions that cannot be undone.
  tone?: 'default' | 'danger';
  // While the action runs: both buttons and Escape stop responding.
  busy?: boolean;
  // Why the action failed.
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before doing something. The focus starts on "cancel", so a stray Enter does no harm.
export function ConfirmDialog({ open, ...dialog }: ConfirmDialogProps) {
  return open ? <OpenConfirmDialog {...dialog} /> : null;
}

function OpenConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = strings.form.cancel,
  tone = 'default',
  busy = false,
  error,
  onConfirm,
  onCancel,
}: Omit<ConfirmDialogProps, 'open'>) {
  const cancelButton = useRef<HTMLButtonElement>(null);

  // When the confirm button goes away it takes the focus with it.
  useEffect(() => {
    if (!confirmLabel) cancelButton.current?.focus();
  }, [confirmLabel]);

  const disabled = 'cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70';
  return (
    <Dialog title={title} description={description} onClose={onCancel} busy={busy}>
      {error && (
        <p
          role="alert"
          className="m-0 rounded-xl border border-danger bg-danger-soft p-4 text-base text-danger"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          ref={cancelButton}
          type="button"
          data-initial-focus
          aria-disabled={busy}
          onClick={() => {
            if (!busy) onCancel();
          }}
          className={`${pillClassName('secondary')} ${disabled}`}
        >
          {cancelLabel}
        </button>
        {confirmLabel && (
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => {
              if (!busy) onConfirm();
            }}
            className={`${pillClassName(tone === 'danger' ? 'danger' : 'primary')} ${disabled}`}
          >
            {busy ? strings.form.working : confirmLabel}
          </button>
        )}
      </div>
    </Dialog>
  );
}
