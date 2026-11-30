import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AdminSession } from '../../../services/admin/auth.service';
import { setUnauthenticatedHandler } from '../../../services/apiClient';
import { ReauthDialog } from './ReauthDialog';
import { endSession, hasSession, SESSION_KEY, startSession } from './session';

interface Waiting {
  promise: Promise<boolean>;
  settle: (signedIn: boolean) => void;
}

// Handles an expired session for the whole panel. The failed calls wait while the dialog is open;
// the screen underneath stays mounted, so its form keeps what was typed.
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const waiting = useRef<Waiting | null>(null);
  const [open, setOpen] = useState(false);

  const settle = (signedIn: boolean) => {
    const current = waiting.current;
    waiting.current = null;
    setOpen(false);
    current?.settle(signedIn);
  };

  useEffect(() => {
    const unregister = setUnauthenticatedHandler(() => {
      // Without a session there is nothing to recover: the first load, the login and a late answer
      // after logging out never open the dialog.
      if (!hasSession(client)) return Promise.resolve(false);
      // Calls that fail together share one dialog.
      if (!waiting.current) {
        let resolve!: (signedIn: boolean) => void;
        const promise = new Promise<boolean>((done) => {
          resolve = done;
        });
        waiting.current = { promise, settle: resolve };
        setOpen(true);
      }
      return waiting.current.promise;
    });
    return () => {
      unregister();
      waiting.current?.settle(false);
      waiting.current = null;
    };
  }, [client]);

  return (
    <>
      {children}
      {open && (
        <ReauthDialog
          email={client.getQueryData<AdminSession | null>(SESSION_KEY)?.email}
          onSuccess={(session) => {
            startSession(client, session);
            settle(true);
          }}
          onCancel={() => {
            settle(false);
            endSession(client);
          }}
        />
      )}
    </>
  );
}
