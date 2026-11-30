import type { ReactNode } from 'react';
import { Brand } from './Brand';

// Screens without the navigation: the login and the session check.
export function StandaloneScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-4 p-4 sm:p-6">
      <Brand />
      <div className="flex flex-col gap-6 rounded-card border border-border bg-surface p-5 sm:p-8">
        {children}
      </div>
    </main>
  );
}
