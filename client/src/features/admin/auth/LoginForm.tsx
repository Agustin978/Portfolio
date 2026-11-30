import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { pillClassName } from '../../../components/ui/PillLink';
import { canRetry } from '../../../lib/apiErrors';
import { login, type AdminSession } from '../../../services/admin/auth.service';
import { loginErrorMessage } from '../adminErrors';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { FormField } from '../ui/FormField';
import { inputClassName } from '../ui/styles';
import { loginSchema, type LoginFields } from './loginSchema';

interface LoginFormProps {
  submitLabel: string;
  onSuccess: (session: AdminSession) => void;
  defaultEmail?: string;
  // In the dialog the email is already filled in, so the focus starts on the password.
  focusPassword?: boolean;
  // Extra actions next to the submit button.
  children?: ReactNode;
}

// Used by the login page and by the dialog of an expired session. It calls the service directly
// instead of useMutation, which would keep the password in its cache as the mutation's variables.
export function LoginForm({
  submitLabel,
  onSuccess,
  defaultEmail = '',
  focusPassword = false,
  children,
}: LoginFormProps) {
  const ids = useId();
  const emailId = `${ids}-email`;
  const passwordId = `${ids}-password`;
  const busy = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const [sending, setSending] = useState(false);
  const [visible, setVisible] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, submitCount },
  } = useForm<LoginFields>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    // The focus goes to the summary, which links to each field.
    shouldFocusError: false,
    defaultValues: { email: defaultEmail, password: '' },
  });

  const submit = handleSubmit(async ({ email, password }) => {
    // A ref, because two quick clicks can both get here before a re-render. And not isSubmitting:
    // dropping the second click would turn it off with the first request still on its way.
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setFailure(null);
    try {
      onSuccess(await login(email, password));
    } catch (error) {
      setFailure(error);
    } finally {
      busy.current = false;
      setSending(false);
    }
  });

  const summary = [
    { id: emailId, message: errors.email?.message },
    { id: passwordId, message: errors.password?.message },
  ];

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
      <ErrorSummary errors={summary} attempt={submitCount} />

      <FormField id={emailId} label={strings.login.email} error={errors.email?.message} required>
        {(a11y) => (
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            className={inputClassName}
            {...a11y}
            {...register('email')}
          />
        )}
      </FormField>

      <FormField
        id={passwordId}
        label={strings.login.password}
        error={errors.password?.message}
        required
      >
        {(a11y) => (
          <div className="flex gap-2">
            <input
              type={visible ? 'text' : 'password'}
              autoComplete="current-password"
              className={`${inputClassName} min-w-0 flex-1`}
              data-initial-focus={focusPassword || undefined}
              {...a11y}
              {...register('password')}
            />
            <button
              type="button"
              aria-label={visible ? strings.login.hidePassword : strings.login.showPassword}
              aria-controls={passwordId}
              onClick={() => setVisible((current) => !current)}
              className="min-h-12 shrink-0 cursor-pointer rounded-xl border border-border-field px-4 text-base font-medium transition-colors hover:bg-subtle"
            >
              {visible ? strings.login.hide : strings.login.show}
            </button>
          </div>
        )}
      </FormField>

      {failure !== null && (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-danger bg-danger-soft p-4"
        >
          <p className="m-0 text-base text-danger">{loginErrorMessage(failure)}</p>
          {canRetry(failure) && (
            <button
              type="button"
              onClick={() => {
                // This button goes away while it retries, so the focus moves somewhere that stays.
                submitButton.current?.focus();
                void submit();
              }}
              className={pillClassName('secondary')}
            >
              {strings.errors.retry}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          ref={submitButton}
          type="submit"
          aria-disabled={sending}
          className={`${pillClassName('primary')} cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70`}
        >
          {/* Both labels share one cell, so the button keeps its width while it sends. */}
          <span className="inline-grid justify-items-center">
            <span className="col-start-1 row-start-1">
              {sending ? strings.login.sending : submitLabel}
            </span>
            <span aria-hidden="true" className="invisible col-start-1 row-start-1">
              {sending ? submitLabel : strings.login.sending}
            </span>
          </span>
        </button>
        {children}
      </div>
    </form>
  );
}
