import { useState } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';
import type { AdminSession } from '../../../services/admin/auth.service';
import { strings } from '../strings';
import { Dialog } from '../ui/Dialog';
import { hasUnsavedChanges, LeaveDialog } from '../ui/UnsavedChanges';
import { LoginForm } from './LoginForm';

interface ReauthDialogProps {
  email?: string;
  onSuccess: (session: AdminSession) => void;
  onCancel: () => void;
}

export function ReauthDialog({ email, onSuccess, onCancel }: ReauthDialogProps) {
  const [confirming, setConfirming] = useState(false);

  // Cancelling (or pressing Escape) goes to the login and drops the form, so it asks first when
  // there is something to lose.
  const cancel = () => {
    if (hasUnsavedChanges()) setConfirming(true);
    else onCancel();
  };

  return (
    <Dialog title={strings.reauth.title} description={strings.reauth.body} onClose={cancel}>
      <LoginForm
        defaultEmail={email}
        submitLabel={strings.reauth.submit}
        onSuccess={onSuccess}
        focusPassword
      >
        <button type="button" onClick={cancel} className={pillClassName('secondary')}>
          {strings.reauth.cancel}
        </button>
      </LoginForm>
      <LeaveDialog open={confirming} onLeave={onCancel} onStay={() => setConfirming(false)} />
    </Dialog>
  );
}
