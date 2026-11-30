import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { StatusRegion } from '../ui/StatusRegion';

interface Shell {
  // History key of the entry the panel opened on. That first screen does not take the focus.
  initialKey: string;
  announce: (message: string) => void;
}

const ShellContext = createContext<Shell>({ initialKey: 'default', announce: () => {} });

export const useShell = () => useContext(ShellContext);

// Holds the region that announces each screen. It outlives the screens: a live region only speaks
// when its text changes while it is already on the page.
export function ShellProvider({ children }: { children: ReactNode }) {
  const { key } = useLocation();
  const [initialKey] = useState(key);
  const [message, announce] = useState('');
  const shell = useMemo(() => ({ initialKey, announce }), [initialKey]);

  return (
    <ShellContext value={shell}>
      {children}
      <StatusRegion message={message} visuallyHidden />
    </ShellContext>
  );
}
