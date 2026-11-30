import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusRegion } from './StatusRegion';

export interface NoticeState {
  message: string;
  tone: 'success' | 'error';
  // Moves the focus to the h1: the button that had it is gone, or about to go.
  focusHeading: boolean;
}

const EMPTY: NoticeState = { message: '', tone: 'success', focusHeading: false };

// The result of the last action on a screen. Clear it when another one starts, so that the same
// text is announced again the next time.
export function useNotice() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState(EMPTY);

  // An effect runs after a closing dialog has given the focus back to its button.
  useEffect(() => {
    if (notice.focusHeading) heading.current?.focus();
  }, [notice]);

  const notify = useCallback(
    (message: string, options: Partial<Omit<NoticeState, 'message'>> = {}) =>
      setNotice({ ...EMPTY, ...options, message }),
    [],
  );
  const clear = useCallback(() => setNotice(EMPTY), []);

  return { heading, notice, notify, clear };
}

export function Notice({ notice }: { notice: NoticeState }) {
  return (
    <>
      <StatusRegion message={notice.tone === 'success' ? notice.message : ''} />
      {notice.tone === 'error' && notice.message && (
        <p
          role="alert"
          className="m-0 rounded-xl border border-danger bg-danger-soft p-4 text-base text-danger"
        >
          {notice.message}
        </p>
      )}
    </>
  );
}
