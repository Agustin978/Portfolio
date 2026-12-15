import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { canRetry } from '../../../lib/apiErrors';
import {
  createExperience,
  getAdminExperience,
  updateExperience,
  type AdminExperience,
  type ExperienceInput,
} from '../../../services/admin/experiences.service';
import type { AdminTechnology } from '../../../services/admin/technologies.service';
import { adminErrorMessage, hasCode, missingToPublish } from '../adminErrors';
import { ADMIN_KEY, invalidateAfterSave } from '../adminQueries';
import { AdminForm } from '../forms/AdminForm';
import { BilingualFields, FieldGroup } from '../forms/FieldGroup';
import { TextField } from '../forms/fields';
import { FormAlert } from '../forms/FormAlert';
import { URL_MAX } from '../forms/rules';
import { changedFields } from '../forms/saveChanges';
import { TechnologiesField } from '../forms/TechnologiesField';
import { useAdminForm, type AdminFormState } from '../forms/useAdminForm';
import { useLeave } from '../forms/useLeave';
import { ImageManager } from '../images/ImageManager';
import { ImagesSection } from '../images/ImagesSection';
import { isBlank } from '../projects/projectFields';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { Notice, useNotice } from '../ui/Notice';
import { ExperienceActions, type Problem } from './ExperienceActions';
import {
  EXPERIENCE_LIMITS,
  experienceLabels,
  experienceName,
  experienceSchema,
  PUBLISHED_FIELDS,
  toExperienceFields,
  toSaved,
  type ExperienceFields,
} from './experienceFields';
import { LIST_PATH, RESOURCE } from './lookups';

const texts = strings.experiences;

interface ExperienceFormProps {
  // null creates one. Otherwise, the latest data from the server: its status and images are always
  // shown from here, but the fields only read it once.
  experience: AdminExperience | null;
  technologies: AdminTechnology[];
  // Puts the result of an action in the query that "experience" comes from.
  onUpdated: (updated: AdminExperience) => void;
  // The same, for a new list of images.
  onImages: (images: AdminExperience['images']) => void;
  // Any action starts: clears the notice that the screen opened with.
  onStart: () => void;
}

// The same as a project's form, without slug, category, order or cover.
export function ExperienceForm({
  experience,
  technologies,
  onUpdated,
  onImages,
  onStart,
}: ExperienceFormProps) {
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
  const [saved, setSaved] = useState(experience && toSaved(experience));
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
    const missing = missingToPublish(error)?.filter((name) =>
      Object.hasOwn(experienceLabels, name),
    );
    if (!missing || missing.length === 0) return false;
    showProblem({ type: 'missing', fields: missing });
    // What the panel knew about the experience did not match.
    void reload();
    return true;
  };

  const finish = (updated: AdminExperience, message: string) => {
    onUpdated(updated);
    notify(message);
    void invalidateAfterSave(client, RESOURCE);
  };

  const create = async (values: ExperienceInput) => {
    const created = await createExperience(values);
    closed.current = true;
    form.reset(toExperienceFields(created));
    leave(`${LIST_PATH}/${created.id}`, {
      message: texts.created(experienceName(created)),
      tone: 'success',
    });
    void invalidateAfterSave(client, RESOURCE);
  };

  const update = async (current: AdminExperience, values: ExperienceInput) => {
    const changes = changedFields<ExperienceInput>(current, values);
    if (Object.keys(changes).length === 0) {
      form.reset(toExperienceFields(current));
      notify(strings.form.unchanged);
      return;
    }
    try {
      const updated = await updateExperience(current.id, changes);
      setSaved(toSaved(updated));
      form.reset(toExperienceFields(updated));
      finish(updated, strings.form.saved(experienceName(updated)));
    } catch (error) {
      if (showRejection(error)) return;
      throw error;
    }
  };

  const gone = (error: unknown) => {
    closed.current = true;
    form.reset(toExperienceFields(saved));
    leave(LIST_PATH, { message: adminErrorMessage(error), tone: 'error' });
    void invalidateAfterSave(client, RESOURCE);
  };

  const form: AdminFormState<ExperienceFields> = useAdminForm<ExperienceFields, ExperienceInput>({
    schema: experienceSchema,
    labels: experienceLabels,
    defaultValues: toExperienceFields(experience),
    save: async (values) => {
      if (closed.current) return;
      start();
      try {
        await (saved ? update(saved, values) : create(values));
      } catch (error) {
        // The one that no longer exists has to leave the options.
        if (hasCode(error, 'INVALID_REFERENCE')) {
          void client.invalidateQueries({ queryKey: [ADMIN_KEY, 'technologies'] });
        }
        throw error;
      }
    },
    onGone: gone,
  });
  const leave = useLeave(form.dirty);

  const { problem, number } = report;

  return (
    <>
      {problem?.type === 'missing' && (
        <ErrorSummary
          title={strings.projects.missingTitle}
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
        submitLabel={experience ? strings.form.save : texts.createDraft}
        notice={
          <>
            {problem && <ProblemAlert key={number} problem={problem} />}
            <div ref={noticeBox}>
              <Notice notice={notice} />
            </div>
          </>
        }
        actions={
          experience && (
            <ExperienceActions
              experience={experience}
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
        {!experience && <p className="m-0 text-base text-muted">{texts.draftHint}</p>}

        <FieldGroup legend={texts.general}>
          <TextField form={form} name="company" max={EXPERIENCE_LIMITS.company} required />
          <TextField
            form={form}
            name="companyUrl"
            type="url"
            inputMode="url"
            max={URL_MAX}
            technical
          />
          <TextField form={form} name="location" max={EXPERIENCE_LIMITS.location} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField form={form} name="startDate" type="date" required />
            <TextField form={form} name="endDate" type="date" hint={texts.endDateHint} />
          </div>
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
              <TextField form={form} name={`role${language}`} max={EXPERIENCE_LIMITS.role} />
              <TextField
                form={form}
                name={`description${language}`}
                max={EXPERIENCE_LIMITS.description}
                rows={10}
                hint={strings.profile.paragraphsHint}
              />
            </>
          )}
        </BilingualFields>
      </AdminForm>

      {experience ? (
        <ImageManager
          owner="experiences"
          ownerId={experience.id}
          headingId={imagesId}
          images={experience.images}
          // Only projects need to keep an image.
          keepsLastImage={false}
          onImages={(images) => {
            onImages(images);
            // Only the public site shows images. Asking for this experience again would be a
            // waste: the answer already says what changed.
            void client.invalidateQueries({
              predicate: ({ queryKey }) => queryKey[0] !== ADMIN_KEY,
            });
          }}
          reload={async () => {
            try {
              const fresh = await getAdminExperience(experience.id);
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

// Next to the buttons. The missing fields have their own list, at the top.
function ProblemAlert({ problem }: { problem: Problem }) {
  switch (problem.type) {
    case 'missing':
      return null;
    case 'unsaved':
      return <FormAlert message={strings.projects.saveFirst} />;
    case 'failed':
      return (
        <FormAlert
          message={adminErrorMessage(problem.error)}
          onRetry={canRetry(problem.error) ? problem.retry : undefined}
        />
      );
  }
}
