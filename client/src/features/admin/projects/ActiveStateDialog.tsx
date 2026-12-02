import { useRef, useState } from 'react';
import {
  deactivateProject,
  reactivateProject,
  type AdminProject,
  type AdminProjectRow,
} from '../../../services/admin/projects.service';
import { adminErrorMessage, hasCode, isGone, isOutdated } from '../adminErrors';
import { strings } from '../strings';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { projectName } from './projectFields';

const texts = strings.projects;

interface ActiveStateDialogProps {
  project: AdminProjectRow;
  onDone: (updated: AdminProject, message: string) => void;
  // It was already in that state, so what is on screen is out of date.
  onOutdated: (error: unknown) => void;
  onGone: (error: unknown) => void;
  onClose: () => void;
}

// Asks before deactivating a project, or before reactivating one that is deactivated.
export function ActiveStateDialog({
  project,
  onDone,
  onOutdated,
  onGone,
  onClose,
}: ActiveStateDialogProps) {
  // As it was when the dialog opened: a refresh in the meantime must not change the question.
  const [{ id, status, deactivatedAt, name }] = useState({
    ...project,
    name: projectName(project),
  });
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  // "final" means that trying again cannot help.
  const [failure, setFailure] = useState<{ message: string; final: boolean } | null>(null);

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      if (deactivatedAt) onDone(await reactivateProject(id), texts.reactivated(name));
      else onDone(await deactivateProject(id), texts.deactivated(name));
    } catch (error) {
      if (isGone(error)) onGone(error);
      else if (isOutdated(error)) onOutdated(error);
      else {
        setFailure({ message: adminErrorMessage(error), final: hasCode(error, 'MISSING_COVER') });
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const reactivateBody =
    status === 'published' ? texts.reactivatePublishedBody : texts.reactivateDraftBody;

  return (
    <ConfirmDialog
      open
      title={deactivatedAt ? texts.reactivateTitle(name) : texts.deactivateTitle(name)}
      description={deactivatedAt ? reactivateBody : texts.deactivateBody}
      confirmLabel={
        failure?.final ? undefined : deactivatedAt ? strings.list.reactivate : texts.deactivate
      }
      cancelLabel={failure?.final ? strings.form.close : undefined}
      tone={deactivatedAt ? 'default' : 'danger'}
      busy={busy}
      error={failure?.message}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    />
  );
}
