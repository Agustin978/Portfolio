import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import {
  getAdminProfile,
  updateProfile,
  type AdminProfile,
  type ProfileInput,
} from '../../../services/admin/profile.service';
import { ADMIN_KEY, invalidateAfterSave } from '../adminQueries';
import { AdminForm } from '../forms/AdminForm';
import { BilingualFields, FieldGroup } from '../forms/FieldGroup';
import { TextField } from '../forms/fields';
import {
  EMAIL_MAX,
  optionalEmail,
  optionalText,
  optionalUrl,
  requiredText,
  URL_MAX,
} from '../forms/rules';
import { changedFields } from '../forms/saveChanges';
import { useAdminForm, type AdminFormState } from '../forms/useAdminForm';
import { PageHeading } from '../layout/PageHeading';
import { strings } from '../strings';
import { Notice, useNotice } from '../ui/Notice';
import { QueryContent } from '../ui/QueryContent';

const texts = strings.profile;
const RESOURCE = 'profile';

// Same limits as server/src/modules/profile/profile.schemas.ts.
export const PROFILE_LIMITS = {
  fullName: 120,
  location: 120,
  role: 120,
  headline: 200,
  intro: 600,
  bio: 4000,
  availability: 200,
} as const;

export const profileSchema = z.object({
  fullName: requiredText(PROFILE_LIMITS.fullName),
  location: optionalText(PROFILE_LIMITS.location),
  publicEmail: optionalEmail,
  roleEs: optionalText(PROFILE_LIMITS.role),
  headlineEs: optionalText(PROFILE_LIMITS.headline),
  introEs: optionalText(PROFILE_LIMITS.intro),
  bioEs: optionalText(PROFILE_LIMITS.bio),
  availabilityEs: optionalText(PROFILE_LIMITS.availability),
  cvUrlEs: optionalUrl,
  roleEn: optionalText(PROFILE_LIMITS.role),
  headlineEn: optionalText(PROFILE_LIMITS.headline),
  introEn: optionalText(PROFILE_LIMITS.intro),
  bioEn: optionalText(PROFILE_LIMITS.bio),
  availabilityEn: optionalText(PROFILE_LIMITS.availability),
  cvUrlEn: optionalUrl,
}) satisfies z.ZodType<ProfileInput>;

type Fields = z.input<typeof profileSchema>;

const labels: Record<keyof Fields, string> = {
  fullName: texts.fullName,
  location: texts.location,
  publicEmail: texts.publicEmail,
  roleEs: texts.roleEs,
  headlineEs: texts.headlineEs,
  introEs: texts.introEs,
  bioEs: texts.bioEs,
  availabilityEs: texts.availabilityEs,
  cvUrlEs: texts.cvUrlEs,
  roleEn: texts.roleEn,
  headlineEn: texts.headlineEn,
  introEn: texts.introEn,
  bioEn: texts.bioEn,
  availabilityEn: texts.availabilityEn,
  cvUrlEn: texts.cvUrlEn,
};

const FIELD_NAMES = Object.keys(labels) as (keyof Fields)[];

const toFields = (profile: ProfileInput) =>
  Object.fromEntries(FIELD_NAMES.map((name) => [name, profile[name] ?? ''])) as Fields;

export function ProfilePage() {
  const { heading, notice, notify, clear } = useNotice();
  const query = useQuery({
    queryKey: [ADMIN_KEY, RESOURCE],
    queryFn: ({ signal }) => getAdminProfile(signal),
    // Forgotten on leaving the screen. A form only reads its data once, so it must never start
    // from an old copy while the new one loads.
    gcTime: 0,
  });

  return (
    <>
      <PageHeading title={strings.nav.profile} ref={heading} />
      <QueryContent query={query} onRetry={() => heading.current?.focus()}>
        {(profile) => (
          <ProfileForm
            profile={profile}
            notice={<Notice notice={notice} />}
            onStart={clear}
            onDone={notify}
          />
        )}
      </QueryContent>
    </>
  );
}

interface ProfileFormProps {
  profile: AdminProfile;
  notice: ReactNode;
  onStart: () => void;
  onDone: (message: string) => void;
}

function ProfileForm({ profile, notice, onStart, onDone }: ProfileFormProps) {
  const client = useQueryClient();
  // What the form compares against. It only moves when this form saves: following a refresh would
  // make the next save undo what changed somewhere else.
  const [saved, setSaved] = useState(profile);

  const form: AdminFormState<Fields> = useAdminForm<Fields, ProfileInput>({
    schema: profileSchema,
    labels,
    defaultValues: toFields(profile),
    save: async (values) => {
      onStart();
      const changes = changedFields<ProfileInput>(saved, values);
      if (Object.keys(changes).length === 0) {
        form.reset(toFields(saved));
        onDone(strings.form.unchanged);
        return;
      }
      const updated = await updateProfile(changes);
      setSaved(updated);
      form.reset(toFields(updated));
      onDone(texts.saved);
      void invalidateAfterSave(client, RESOURCE);
    },
  });

  return (
    <AdminForm form={form} submitLabel={strings.form.save} notice={notice}>
      <p className="m-0 text-base text-muted">{texts.emptyHint}</p>

      <FieldGroup legend={texts.general}>
        <TextField form={form} name="fullName" max={PROFILE_LIMITS.fullName} required />
        <TextField form={form} name="location" max={PROFILE_LIMITS.location} />
        <TextField
          form={form}
          name="publicEmail"
          type="email"
          inputMode="email"
          max={EMAIL_MAX}
          technical
        />
      </FieldGroup>

      <BilingualFields>
        {(language) => (
          <>
            <TextField form={form} name={`role${language}`} max={PROFILE_LIMITS.role} />
            <TextField form={form} name={`headline${language}`} max={PROFILE_LIMITS.headline} />
            <TextField form={form} name={`intro${language}`} max={PROFILE_LIMITS.intro} rows={4} />
            <TextField
              form={form}
              name={`bio${language}`}
              max={PROFILE_LIMITS.bio}
              rows={10}
              hint={texts.paragraphsHint}
            />
            <TextField
              form={form}
              name={`availability${language}`}
              max={PROFILE_LIMITS.availability}
              rows={3}
            />
            <TextField
              form={form}
              name={`cvUrl${language}`}
              type="url"
              inputMode="url"
              max={URL_MAX}
              technical
            />
          </>
        )}
      </BilingualFields>
    </AdminForm>
  );
}
