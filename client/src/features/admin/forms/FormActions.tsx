import type { MouseEvent, ReactNode } from 'react';

// Pressing a button normally takes the focus from the field, which validates it right then. The
// error that appears can push the button away before the mouse is released, and the click is lost.
// This leaves the focus where it was until the click is done. The keyboard is not affected.
export const keepFieldFocus = {
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
};

// The buttons at the end of a form.
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3" {...keepFieldFocus}>
      {children}
    </div>
  );
}
