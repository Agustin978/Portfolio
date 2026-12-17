import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { canRetry } from '../../../lib/apiErrors';
import { login, type AdminSession } from '../../../services/admin/auth.service';
import { loginErrorMessage } from '../adminErrors';
import { FormActions } from '../forms/FormActions';
import { FormAlert } from '../forms/FormAlert';
import { SubmitButton } from '../forms/SubmitButton';
import { strings } from '../strings';
import { ErrorSummary } from '../ui/ErrorSummary';
import { FormField } from '../ui/FormField';
import { inputClassName } from '../ui/styles';
import { EMAIL_MAX, loginSchema, type LoginFields } from './loginSchema';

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
    watch,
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
    // Where the result is announced from. It also covers the retry button, which goes away.
    submitButton.current?.focus();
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

      <FormField
        id={emailId}
        label={strings.login.email}
        error={errors.email?.message}
        required
        limit={{ reached: watch('email').length >= EMAIL_MAX, max: EMAIL_MAX }}
      >
        {(a11y) => (
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            maxLength={EMAIL_MAX}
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
        <FormAlert
          message={loginErrorMessage(failure)}
          onRetry={canRetry(failure) ? () => void submit() : undefined}
        />
      )}

      <FormActions>
        <SubmitButton
          ref={submitButton}
          label={submitLabel}
          sendingLabel={strings.login.sending}
          sending={sending}
        />
        {children}
      </FormActions>
    </form>
  );
}
