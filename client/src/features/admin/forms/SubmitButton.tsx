import type { RefObject } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';

interface SubmitButtonProps {
  label: string;
  sendingLabel: string;
  sending: boolean;
  ref?: RefObject<HTMLButtonElement | null>;
}

// aria-disabled instead of disabled, so it keeps the focus while it sends. The form is the one that
// ignores the extra clicks.
export function SubmitButton({ label, sendingLabel, sending, ref }: SubmitButtonProps) {
  return (
    <button
      ref={ref}
      type="submit"
      aria-disabled={sending}
      className={`${pillClassName('primary')} cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70`}
    >
      {/* Both labels share one cell, so the button keeps its width while it sends. */}
      <span className="inline-grid justify-items-center">
        <span className="col-start-1 row-start-1">{sending ? sendingLabel : label}</span>
        <span aria-hidden="true" className="invisible col-start-1 row-start-1">
          {sending ? label : sendingLabel}
        </span>
      </span>
    </button>
  );
}
