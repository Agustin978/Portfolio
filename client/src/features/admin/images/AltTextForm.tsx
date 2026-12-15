import { useEffect, useState } from 'react';
import { z } from 'zod';
import { canRetry } from '../../../lib/apiErrors';
import type { AdminImage, ImageChanges } from '../../../services/admin/images.service';
import { adminErrorMessage } from '../adminErrors';
import { FormActions } from '../forms/FormActions';
import { FormAlert } from '../forms/FormAlert';
import { TextField } from '../forms/fields';
import { optionalText } from '../forms/rules';
import { changedFields } from '../forms/saveChanges';
import { SubmitButton } from '../forms/SubmitButton';
import { useAdminForm } from '../forms/useAdminForm';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { StatusRegion } from '../ui/StatusRegion';

const texts = strings.images;

// Same limit as the server's image schemas.
export const ALT_MAX = 300;

export const altSchema = z.object({
  altEs: optionalText(ALT_MAX),
  altEn: optionalText(ALT_MAX),
});

type Fields = z.input<typeof altSchema>;
type Values = z.output<typeof altSchema>;

const labels: Record<keyof Fields, string> = { altEs: texts.altEs, altEn: texts.altEn };

const toFields = ({ altEs, altEn }: Pick<AdminImage, 'altEs' | 'altEn'>): Fields => ({
  altEs: altEs ?? '',
  altEn: altEn ?? '',
});

interface AltTextFormProps {
  image: AdminImage;
  save: (changes: ImageChanges) => Promise<AdminImage>;
  onGone: (error: unknown) => void;
  // Reports whether it has unsaved changes. The screen's warning counts them.
  onDirty: (dirty: boolean) => void;
}

// The texts of one image, saved on their own.
export function AltTextForm({ image, save, onGone, onDirty }: AltTextFormProps) {
  // What the fields are compared against: it only moves when this form saves.
  const [saved, setSaved] = useState<Values>({ altEs: image.altEs, altEn: image.altEn });
  const [notice, setNotice] = useState('');

  const form = useAdminForm<Fields, Values>({
    schema: altSchema,
    labels,
    defaultValues: toFields(image),
    save: async (values) => {
      setNotice('');
      const changes = changedFields<Values>(saved, values);
      if (Object.keys(changes).length === 0) {
        form.reset(toFields(saved));
        setNotice(strings.form.unchanged);
        return;
      }
      const updated = await save(changes);
      setSaved({ altEs: updated.altEs, altEn: updated.altEn });
      form.reset(toFields(updated));
      setNotice(texts.altSaved);
    },
    onGone,
  });

  useEffect(() => {
    onDirty(form.dirty);
  }, [form.dirty]);
  // When the image goes away, its unsaved texts go with it.
  useEffect(() => {
    return () => onDirty(false);
  }, []);

  return (
    <form noValidate onSubmit={form.submit} className="flex flex-col gap-4">
      <ErrorSummary errors={form.summary} attempt={form.attempt} />
      <fieldset disabled={form.sending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <TextField form={form} name="altEs" max={ALT_MAX} rows={2} hint={texts.altHint} />
        <div lang="en" className="flex flex-col">
          <TextField form={form} name="altEn" max={ALT_MAX} rows={2} />
        </div>
      </fieldset>
      {form.failure !== null && (
        <FormAlert
          message={adminErrorMessage(form.failure)}
          onRetry={canRetry(form.failure) ? () => form.submit() : undefined}
        />
      )}
      <StatusRegion message={notice} />
      <FormActions>
        <SubmitButton
          ref={form.submitButton}
          label={texts.saveAlt}
          sendingLabel={strings.form.saving}
          sending={form.sending}
        />
      </FormActions>
    </form>
  );
}
