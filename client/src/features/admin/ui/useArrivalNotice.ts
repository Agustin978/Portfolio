import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { NoticeState } from './Notice';

// The result of an action that ended by changing screens. It travels in the history state.
export type Arrival = Pick<NoticeState, 'message' | 'tone'>;

// Shows it on the new screen, once: it is removed from the history, or reloading would repeat it.
export function useArrivalNotice(notify: (message: string, options: Partial<Arrival>) => void) {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const arrival = (state as { arrival?: Arrival } | null)?.arrival;

  useEffect(() => {
    if (!arrival) return;
    notify(arrival.message, { tone: arrival.tone });
    void navigate({ pathname, search }, { replace: true, state: null, preventScrollReset: true });
  }, [arrival]);
}
