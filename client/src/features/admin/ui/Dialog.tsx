import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  description?: string;
  // Escape asks for this. The parent decides, by no longer rendering the dialog.
  onClose: () => void;
  // While true, Escape does nothing.
  busy?: boolean;
  children: ReactNode;
}

// A native modal <dialog>, open for as long as it is rendered. The browser traps the focus and
// makes the rest of the page inert. An element with data-initial-focus gets the focus on opening.
export function Dialog({ title, description, onClose, busy = false, children }: DialogProps) {
  const ids = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  // A layout effect, so that on closing it runs while the dialog is still in the page.
  useLayoutEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${ids}-title`}
      aria-describedby={description ? `${ids}-description` : undefined}
      onCancel={(event) => {
        // A file input inside also fires "cancel" when its picker is dismissed, and it bubbles.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClose={() => {
        // Chrome closes on a second Escape even if the first was prevented. Open it again, so it
        // never disappears while the parent still thinks it is open.
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
      }}
      className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[480px] overflow-y-auto rounded-card border border-border bg-surface p-5 text-fg backdrop:bg-fg/60 sm:p-8"
    >
      <div className="flex flex-col gap-5">
        <h2 id={`${ids}-title`} className="m-0 text-xl leading-tight font-semibold">
          {title}
        </h2>
        {description && (
          <p id={`${ids}-description`} className="m-0 text-base leading-normal text-muted">
            {description}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
