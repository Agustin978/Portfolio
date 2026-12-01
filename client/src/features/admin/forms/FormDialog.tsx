import { useState, type ReactNode } from 'react';
import type { FieldValues } from 'react-hook-form';
import { pillClassName } from '../../../components/ui/PillLink';
import { strings } from '../strings';
import { Dialog } from '../ui/Dialog';
import { LeaveDialog } from '../ui/UnsavedChanges';
import { AdminForm } from './AdminForm';
import type { AdminFormState } from './useAdminForm';

interface FormDialogProps<Fields extends FieldValues> {
  title: string;
  form: AdminFormState<Fields>;
  submitLabel: string;
  onClose: () => void;
  children: ReactNode;
}

// A short form over its list. Cancelling, or pressing Escape, asks first if there are changes.
export function FormDialog<Fields extends FieldValues>({
  title,
  form,
  submitLabel,
  onClose,
  children,
}: FormDialogProps<Fields>) {
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    if (form.sending) return;
    if (form.dirty) setConfirming(true);
    else onClose();
  };

  return (
    <Dialog title={title} onClose={close} busy={form.sending}>
      <AdminForm
        form={form}
        submitLabel={submitLabel}
        actions={
          <button
            type="button"
            aria-disabled={form.sending}
            onClick={close}
            className={`${pillClassName('secondary')} cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70`}
          >
            {strings.form.cancel}
          </button>
        }
      >
        {children}
      </AdminForm>
      <LeaveDialog open={confirming} onLeave={onClose} onStay={() => setConfirming(false)} />
    </Dialog>
  );
}
