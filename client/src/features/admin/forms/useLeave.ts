import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Arrival } from '../ui/useArrivalNotice';

// Leaves a form that has nothing left to save, because it was created or no longer exists. Call it
// after form.reset(): it waits for the form to be clean, or the warning about unsaved changes would
// stop it. It replaces the entry, so that "back" does not return to a screen that is done.
export function useLeave(dirty: boolean) {
  const navigate = useNavigate();
  const [next, setNext] = useState<{ to: string; arrival: Arrival } | null>(null);

  useEffect(() => {
    if (next && !dirty) void navigate(next.to, { replace: true, state: { arrival: next.arrival } });
  }, [next, dirty, navigate]);

  return (to: string, arrival: Arrival) => setNext({ to, arrival });
}
