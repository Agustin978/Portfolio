import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { canRetry } from '../../../lib/apiErrors';
import type { AdminCategory } from '../../../services/admin/categories.service';
import {
  createProject,
  getAdminProject,
  updateProject,
  type AdminProject,
  type ProjectInput,
} from '../../../services/admin/projects.service';
import type { AdminTechnology } from '../../../services/admin/technologies.service';
import { adminErrorMessage, hasCode, missingToPublish } from '../adminErrors';
import { ADMIN_KEY, invalidateAfterSave } from '../adminQueries';
import { AdminForm } from '../forms/AdminForm';
import { BilingualFields, FieldGroup } from '../forms/FieldGroup';
import { CheckboxField, SelectField, SortOrderField, TextField } from '../forms/fields';
import { FormAlert } from '../forms/FormAlert';
import { SLUG_MAX, URL_MAX } from '../forms/rules';
import { changedFields } from '../forms/saveChanges';
import { slugify } from '../forms/slugify';
import { useAdminForm, type AdminFormState } from '../forms/useAdminForm';
import { useLeave } from '../forms/useLeave';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { Notice, useNotice } from '../ui/Notice';
import { ImageManager } from '../images/ImageManager';
import { ImagesSection } from '../images/ImagesSection';
import { LIST_PATH, RESOURCE } from './lookups';
import { ProjectActions, type Problem } from './ProjectActions';
import {
  isBlank,
  PROJECT_LIMITS,
  projectLabels,
  projectName,
  projectSchema,
  PUBLISHED_FIELDS,
  toProjectFields,
  toSaved,
  type ProjectFields,
} from './projectFields';
import { TechnologiesField } from '../forms/TechnologiesField';

const texts = strings.projects;

interface ProjectFormProps {
  // null creates one. Otherwise, the latest data from the server: its status and images are always
  // shown from here, but the fields only read it once.
  project: AdminProject | null;
  categories: AdminCategory[];
  technologies: AdminTechnology[];
  // Puts the result of an action in the query that "project" comes from.
  onUpdated: (updated: AdminProject) => void;
  // The same, for a new list of images.
  onImages: (images: AdminProject['images']) => void;
  // Any action starts: clears the notice that the screen opened with.
  onStart: () => void;
}

export function ProjectForm({
  project,
  categories,
  technologies,
  onUpdated,
  onImages,
  onStart,
}: ProjectFormProps) {
  const client = useQueryClient();
  const imagesId = useId();
  const [imagesDirty, setImagesDirty] = useState(false);
  const { notice, notify, clear } = useNotice();
  const noticeBox = useRef<HTMLDivElement>(null);
  // For the same reason as in FormAlert.
  useEffect(() => {
    if (notice.message) noticeBox.current?.scrollIntoView({ block: 'nearest' });
  }, [notice]);
  // What the fields are compared against. It only moves when this form saves: following a refresh
  // would make the next save undo what changed somewhere else.
  const [saved, setSaved] = useState(project && toSaved(project));
  // The number makes the same problem be announced, and focused, again.
  const [report, setReport] = useState<{ problem: Problem | null; number: number }>({
    problem: null,
    number: 0,
  });

  // It was created, or no longer exists. The form is still there until the screen changes, and a
  // double click could send it again.
  const closed = useRef(false);

  const showProblem = (problem: Problem) => {
    onStart();
    clear();
    setReport(({ number }) => ({ problem, number: number + 1 }));
  };

  const start = () => {
    onStart();
    clear();
    setReport(({ number }) => ({ problem: null, number }));
  };

  const reload = () => client.invalidateQueries({ queryKey: [ADMIN_KEY, RESOURCE] });

  const showRejection = (error: unknown) => {
    const missing = missingToPublish(error)?.filter((name) => Object.hasOwn(projectLabels, name));
    if (missing && missing.length > 0) showProblem({ type: 'missing', fields: missing });
    else if (hasCode(error, 'MISSING_COVER')) showProblem({ type: 'cover' });
    else return false;
    // What the panel knew about the project did not match.
    void reload();
    return true;
  };

  const finish = (updated: AdminProject, message: string) => {
    onUpdated(updated);
    notify(message);
    void invalidateAfterSave(client, RESOURCE);
  };

  const create = async (values: ProjectInput) => {
    const created = await createProject(values);
    closed.current = true;
    form.reset(toProjectFields(created));
    leave(`${LIST_PATH}/${created.id}`, {
      message: texts.created(projectName(created)),
      tone: 'success',
    });
    void invalidateAfterSave(client, RESOURCE);
  };

  const update = async (current: AdminProject, values: ProjectInput) => {
    const changes = changedFields<ProjectInput>(current, values);
    if (Object.keys(changes).length === 0) {
      form.reset(toProjectFields(current));
      notify(strings.form.unchanged);
      return;
    }
    try {
      const updated = await updateProject(current.id, changes);
      setSaved(toSaved(updated));
      form.reset(toProjectFields(updated));
      finish(updated, strings.form.saved(projectName(updated)));
    } catch (error) {
      if (showRejection(error)) return;
      if (hasCode(error, 'SLUG_LOCKED')) {
        form.setValue('slug', current.slug, { shouldDirty: true });
        void reload();
      }
      throw error;
    }
  };

  const gone = (error: unknown) => {
    closed.current = true;
    form.reset(toProjectFields(saved));
    leave(LIST_PATH, { message: adminErrorMessage(error), tone: 'error' });
    void invalidateAfterSave(client, RESOURCE);
  };

  const form: AdminFormState<ProjectFields> = useAdminForm<ProjectFields, ProjectInput>({
    schema: projectSchema,
    labels: projectLabels,
    defaultValues: toProjectFields(project),
    save: async (values) => {
      if (closed.current) return;
      start();
      try {
        await (saved ? update(saved, values) : create(values));
      } catch (error) {
        // The one that no longer exists has to leave the options.
        if (hasCode(error, 'INVALID_REFERENCE')) {
          void client.invalidateQueries({ queryKey: [ADMIN_KEY, 'categories'] });
          void client.invalidateQueries({ queryKey: [ADMIN_KEY, 'technologies'] });
        }
        throw error;
      }
    },
    onGone: gone,
  });
  const leave = useLeave(form.dirty);

  // Until it is created, the slug follows the title, unless another one was typed.
  const title = form.watch('titleEs');
  const proposed = useRef('');
  useEffect(() => {
    if (saved) return;
    const current = form.watch('slug');
    const next = slugify(title);
    if (current === proposed.current && current !== next) {
      form.setValue('slug', next, {
        shouldDirty: true,
        // It may already say that it is empty.
        shouldValidate: form.errorOf('slug') !== undefined,
      });
    }
    proposed.current = next;
  }, [title]);

  const slugLocked = project !== null && project.publishedAt !== null;
  const slugHint = slugLocked ? texts.slugLocked : project ? texts.slugFree : texts.slugProposed;

  const { problem, number } = report;

  return (
    <>
      {problem?.type === 'missing' && (
        <ErrorSummary
          title={texts.missingTitle}
          errors={problem.fields.map((name) => ({
            id: form.fieldId(name),
            message: form.labelOf(name),
          }))}
          attempt={number}
        />
      )}

      <AdminForm
        form={form}
        alsoDirty={imagesDirty}
        submitLabel={project ? strings.form.save : texts.createDraft}
        notice={
          <>
            {problem && <ProblemAlert key={number} problem={problem} imagesId={imagesId} />}
            <div ref={noticeBox}>
              <Notice notice={notice} />
            </div>
          </>
        }
        actions={
          project && (
            <ProjectActions
              project={project}
              dirty={form.dirty}
              saving={form.sending}
              onStart={start}
              onProblem={showProblem}
              onRejected={showRejection}
              onDone={finish}
              onOutdated={(error) => {
                notify(adminErrorMessage(error), { tone: 'error' });
                void reload();
              }}
              onGone={gone}
            />
          )
        }
      >
        {!project && <p className="m-0 text-base text-muted">{texts.draftHint}</p>}

        <FieldGroup legend={texts.general}>
          <TextField
            form={form}
            name="slug"
            max={SLUG_MAX}
            hint={slugHint}
            readOnly={slugLocked}
            required
            technical
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              form={form}
              name="categoryId"
              options={categoryOptions(categories, form.watch('categoryId'))}
              hint={categories.length === 0 ? texts.noCategories : undefined}
            />
            <SortOrderField form={form} />
          </div>
          <CheckboxField form={form} name="isFeatured" />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField form={form} name="startedAt" type="date" />
            <TextField form={form} name="endedAt" type="date" hint={texts.endedAtHint} />
          </div>
          <TextField
            form={form}
            name="repoUrl"
            type="url"
            inputMode="url"
            max={URL_MAX}
            technical
          />
          <TextField
            form={form}
            name="liveUrl"
            type="url"
            inputMode="url"
            max={URL_MAX}
            technical
          />
          <TechnologiesField form={form} technologies={technologies} />
        </FieldGroup>

        <BilingualFields
          noteOf={(language) =>
            PUBLISHED_FIELDS[language].some((name) => isBlank(form.watch(name)))
              ? strings.form.incomplete
              : undefined
          }
        >
          {(language) => (
            <>
              <TextField form={form} name={`title${language}`} max={PROJECT_LIMITS.title} />
              <TextField
                form={form}
                name={`summary${language}`}
                max={PROJECT_LIMITS.summary}
                rows={3}
              />
              <TextField
                form={form}
                name={`description${language}`}
                max={PROJECT_LIMITS.description}
                rows={12}
                hint={strings.profile.paragraphsHint}
              />
            </>
          )}
        </BilingualFields>
      </AdminForm>

      {project ? (
        <ImageManager
          owner="projects"
          ownerId={project.id}
          headingId={imagesId}
          images={project.images}
          keepsLastImage={project.status === 'published' && project.deactivatedAt === null}
          onImages={(images) => {
            onImages(images);
            // Only the public site shows images. Asking for this project again would be a waste:
            // the answer already says what changed.
            void client.invalidateQueries({
              predicate: ({ queryKey }) => queryKey[0] !== ADMIN_KEY,
            });
          }}
          reload={async () => {
            try {
              const fresh = await getAdminProject(project.id);
              onUpdated(fresh);
              return fresh.images;
            } catch {
              return undefined;
            }
          }}
          onGone={gone}
          onDirtyChange={setImagesDirty}
        />
      ) : (
        <ImagesSection id={imagesId} body={texts.imagesAfterSaving} />
      )}
    </>
  );
}

function categoryOptions(categories: AdminCategory[], selected: string) {
  const options = categories.map(({ id, nameEs }) => ({ value: String(id), label: nameEs }));
  // Chosen, and deleted since then. Without its option, the select would show one thing and the
  // form would send another.
  const gone =
    selected !== '' && !options.some(({ value }) => value === selected)
      ? [{ value: selected, label: strings.form.gone(Number(selected)) }]
      : [];
  return [{ value: '', label: texts.categoryPlaceholder }, ...options, ...gone];
}

interface ProblemAlertProps {
  problem: Problem;
  imagesId: string;
}

// Next to the buttons. The missing fields have their own list, at the top.
function ProblemAlert({ problem, imagesId }: ProblemAlertProps) {
  switch (problem.type) {
    case 'missing':
      return null;
    case 'unsaved':
      return <FormAlert message={texts.saveFirst} />;
    case 'failed':
      return (
        <FormAlert
          message={adminErrorMessage(problem.error)}
          onRetry={canRetry(problem.error) ? problem.retry : undefined}
        />
      );
    case 'cover':
      return (
        <FormAlert message={texts.missingCover}>
          <a
            href={`#${imagesId}`}
            onClick={(event) => {
              // Just the focus: changing the hash would add a history entry.
              event.preventDefault();
              document.getElementById(imagesId)?.focus();
            }}
            className="inline-flex min-h-11 items-center text-danger underline underline-offset-4"
          >
            {texts.goToImages}
          </a>
        </FormAlert>
      );
  }
}
