import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { strings } from '../strings';
import { ConfirmDialog } from './ConfirmDialog';

// How many forms on screen have unsaved changes. Logging out and cancelling the dialog of an
// expired session also leave the screen, but not through the router, so they have to ask here.
let unsavedForms = 0;

export const hasUnsavedChanges = () => unsavedForms > 0;

interface LeaveDialogProps {
  open: boolean;
  onLeave: () => void;
  onStay: () => void;
}

export function LeaveDialog({ open, onLeave, onStay }: LeaveDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title={strings.unsaved.title}
      description={strings.unsaved.body}
      confirmLabel={strings.unsaved.leave}
      cancelLabel={strings.unsaved.stay}
      tone="danger"
      onConfirm={onLeave}
      onCancel={onStay}
    />
  );
}

// Goes inside a form. While `when` is true, it asks before changing screens, and the browser asks
// before closing or reloading the tab.
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  useEffect(() => {
    if (!when) return;
    // Not useBeforeUnload: React Router is in the public bundle, and its hook would go there too.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    unsavedForms += 1;
    window.addEventListener('beforeunload', warn);
    return () => {
      unsavedForms -= 1;
      window.removeEventListener('beforeunload', warn);
    };
  }, [when]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );

  return (
    <LeaveDialog
      open={blocker.state === 'blocked'}
      onLeave={() => blocker.proceed?.()}
      onStay={() => blocker.reset?.()}
    />
  );
}
