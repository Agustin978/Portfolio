import { pillClassName } from '../../../components/ui/PillLink';
import { strings } from '../strings';
import { Dialog } from './Dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  // "danger" for actions that cannot be undone.
  tone?: 'default' | 'danger';
  // While the action runs: both buttons and Escape stop responding.
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before doing something. The focus starts on "cancel", so a stray Enter does no harm.
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = strings.form.cancel,
  tone = 'default',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  const disabled = 'cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70';
  return (
    <Dialog title={title} description={description} onClose={onCancel} busy={busy}>
      <div className="flex flex-wrap gap-3">
        <button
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
      </div>
    </Dialog>
  );
}
