import type { ReactNode } from 'react';
import type { FieldValues } from 'react-hook-form';
import { canRetry } from '../../../lib/apiErrors';
import { adminErrorMessage } from '../adminErrors';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { UnsavedChangesGuard } from '../ui/UnsavedChanges';
import { FormActions } from './FormActions';
import { FormAlert } from './FormAlert';
import { SubmitButton } from './SubmitButton';
import type { AdminFormState } from './useAdminForm';

interface AdminFormProps<Fields extends FieldValues> {
  form: AdminFormState<Fields>;
  submitLabel: string;
  // The result of saving, for forms that stay open. It goes above the buttons: below them, at the
  // end of a long page, it would be off screen.
  notice?: ReactNode;
  // Other actions, next to the submit button.
  actions?: ReactNode;
  // Changes that are not in this form but leave with the screen, such as the texts of the images.
  alsoDirty?: boolean;
  // The fields.
  children: ReactNode;
}

// Draws what useAdminForm manages: summary, fields, failure, buttons and the warning about unsaved
// changes.
export function AdminForm<Fields extends FieldValues>({
  form,
  submitLabel,
  notice,
  actions,
  alsoDirty = false,
  children,
}: AdminFormProps<Fields>) {
  return (
    <>
      <form noValidate onSubmit={form.submit} className="flex flex-col gap-6">
        <ErrorSummary errors={form.summary} attempt={form.attempt} />
        <fieldset disabled={form.sending} className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0">
          {children}
        </fieldset>
        {form.failure !== null && (
          <FormAlert
            message={adminErrorMessage(form.failure)}
            onRetry={canRetry(form.failure) ? () => form.submit() : undefined}
          />
        )}
        {notice}
        <FormActions>
          <SubmitButton
            ref={form.submitButton}
            label={submitLabel}
            sendingLabel={strings.form.saving}
            sending={form.sending}
          />
          {actions}
        </FormActions>
      </form>
      <UnsavedChangesGuard when={form.dirty || alsoDirty} />
    </>
  );
}
