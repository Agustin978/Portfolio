import { useRef, useState } from 'react';
import {
  deactivateExperience,
  reactivateExperience,
  type AdminExperience,
  type AdminExperienceRow,
} from '../../../services/admin/experiences.service';
import { adminErrorMessage, isGone, isOutdated } from '../adminErrors';
import { strings } from '../strings';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { experienceName } from './experienceFields';

const texts = strings.experiences;

interface ActiveStateDialogProps {
  experience: AdminExperienceRow;
  onDone: (updated: AdminExperience, message: string) => void;
  // It was already in that state, so what is on screen is out of date.
  onOutdated: (error: unknown) => void;
  onGone: (error: unknown) => void;
  onClose: () => void;
}

// Asks before deactivating an experience, or before reactivating one that is deactivated. Unlike a
// project, nothing can stop it: experiences have no cover.
export function ActiveStateDialog({
  experience,
  onDone,
  onOutdated,
  onGone,
  onClose,
}: ActiveStateDialogProps) {
  // As it was when the dialog opened: a refresh in the meantime must not change the question.
  const [{ id, status, deactivatedAt, name }] = useState({
    ...experience,
    name: experienceName(experience),
  });
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      if (deactivatedAt) onDone(await reactivateExperience(id), strings.projects.reactivated(name));
      else onDone(await deactivateExperience(id), strings.projects.deactivated(name));
    } catch (error) {
      if (isGone(error)) onGone(error);
      else if (isOutdated(error)) onOutdated(error);
      else setFailure(adminErrorMessage(error));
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
      title={
        deactivatedAt
          ? strings.projects.reactivateTitle(name)
          : strings.projects.deactivateTitle(name)
      }
      description={deactivatedAt ? reactivateBody : texts.deactivateBody}
      confirmLabel={deactivatedAt ? strings.list.reactivate : strings.projects.deactivate}
      tone={deactivatedAt ? 'default' : 'danger'}
      busy={busy}
      error={failure ?? undefined}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    />
  );
}
