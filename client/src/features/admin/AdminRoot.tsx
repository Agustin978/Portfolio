import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Outlet } from 'react-router';
import { configureAdminQueries } from './adminQueries';
import { AuthProvider } from './auth/AuthProvider';
import { ShellProvider } from './layout/Shell';

export function AdminRoot() {
  const client = useQueryClient();
  // During the first render, not in an effect: the screens below start their queries before the
  // effects of this component run.
  useState(() => configureAdminQueries(client));

  return (
    <ShellProvider>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </ShellProvider>
  );
}
