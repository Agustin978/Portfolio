import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';
import {
  updateProject,
  type AdminProject,
  type PublicationStatus,
} from '../../../services/admin/projects.service';
import { isGone } from '../adminErrors';
import { strings } from '../strings';
import { ActiveStateDialog } from './ActiveStateDialog';
import { isBlank, projectName, PUBLISHED_FIELDS } from './projectFields';

const texts = strings.projects;

// Why an action could not be done.
export type Problem =
  | { type: 'missing'; fields: readonly string[] }
  | { type: 'cover' }
  | { type: 'unsaved' }
  | { type: 'failed'; error: unknown; retry?: () => void };

interface ProjectActionsProps {
  project: AdminProject;
  // The form has unsaved changes, or is saving them.
  dirty: boolean;
  saving: boolean;
  // Another action starts: what the last one said no longer counts.
  onStart: () => void;
  onProblem: (problem: Problem) => void;
  // Turns what the server says about publishing into a problem. False if it was something else.
  onRejected: (error: unknown) => boolean;
  onDone: (updated: AdminProject, message: string) => void;
  onOutdated: (error: unknown) => void;
  onGone: (error: unknown) => void;
}

// Publish, unpublish, deactivate and reactivate. They never send what is in the form.
export function ProjectActions({
  project,
  dirty,
  saving,
  onStart,
  onProblem,
  onRejected,
  onDone,
  onOutdated,
  onGone,
}: ProjectActionsProps) {
  const running = useRef(false);
  const statusButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const name = projectName(project);
  const published = project.status === 'published';
  const hasCover = project.images.some(({ isCover }) => isCover);

  const changeStatus = async (status: PublicationStatus) => {
    if (running.current) return;
    running.current = true;
    onStart();
    setBusy(true);
    try {
      const updated = await updateProject(project.id, { status });
      if (status === 'draft') onDone(updated, texts.unpublished(name));
      else if (updated.deactivatedAt) onDone(updated, texts.publishedDeactivated(name));
      else onDone(updated, texts.published(name));
    } catch (error) {
      if (isGone(error)) onGone(error);
      else if (!onRejected(error)) {
        onProblem({
          type: 'failed',
          error,
          retry: () => latestRequest.current(status),
        });
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  // The same checks as the server, in the same order. Except for the cover, which the server only
  // asks for if the project is active: here, nothing is published without one.
  const publish = () => {
    const missing = [...PUBLISHED_FIELDS.Es, ...PUBLISHED_FIELDS.En].filter((field) =>
      isBlank(project[field]),
    );
    // Publishing uses what is saved, not what is on screen.
    if (dirty) onProblem({ type: 'unsaved' });
    else if (missing.length > 0) onProblem({ type: 'missing', fields: missing });
    else if (!hasCover) onProblem({ type: 'cover' });
    else void changeStatus('published');
  };

  const blocked = busy || saving;
  const request = (status: PublicationStatus) => {
    if (blocked) return;
    // The buttons do not take the focus when pressed (see keepFieldFocus). And if it was on the
    // retry button, that one is about to go away.
    statusButton.current?.focus();
    if (status === 'published') publish();
    else void changeStatus(status);
  };

  // For retrying: it asks for the same status as before, not for what the button says now, but it
  // checks everything again with the current data.
  const latestRequest = useRef(request);
  useEffect(() => {
    latestRequest.current = request;
  });

  const toggleActive = (event: MouseEvent<HTMLButtonElement>) => {
    if (blocked) return;
    // So the dialog gives the focus back to it.
    event.currentTarget.focus();
    onStart();
    if (project.deactivatedAt && published && !hasCover) onProblem({ type: 'cover' });
    else setConfirming(true);
  };

  const className = (variant: 'secondary' | 'danger') =>
    `${pillClassName(variant)} cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70`;
  const statusLabel = published ? texts.unpublish : texts.publish;

  return (
    <>
      <button
        ref={statusButton}
        type="button"
        aria-disabled={blocked}
        onClick={(event) => {
          // The second click of a double click could arrive after the answer, and undo it.
          if (event.detail <= 1) request(published ? 'draft' : 'published');
        }}
        className={className('secondary')}
      >
        {busy ? strings.form.working : statusLabel}
      </button>
      <button
        type="button"
        aria-disabled={blocked}
        onClick={toggleActive}
        className={className(project.deactivatedAt ? 'secondary' : 'danger')}
      >
        {project.deactivatedAt ? strings.list.reactivate : texts.deactivate}
      </button>

      {confirming && (
        <ActiveStateDialog
          project={project}
          onDone={(updated, message) => {
            setConfirming(false);
            onDone(updated, message);
          }}
          onOutdated={(error) => {
            setConfirming(false);
            onOutdated(error);
          }}
          onGone={(error) => {
            setConfirming(false);
            onGone(error);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
