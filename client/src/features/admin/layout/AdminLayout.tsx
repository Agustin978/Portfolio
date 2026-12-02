import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, ScrollRestoration, useLocation } from 'react-router';
import { logout } from '../../../services/admin/auth.service';
import { endSession } from '../auth/session';
import { strings } from '../strings';
import { hasUnsavedChanges, LeaveDialog } from '../ui/UnsavedChanges';
import { Brand } from './Brand';
import { navItems } from './navItems';

const MAIN_ID = 'contenido';
const NAV_ID = 'admin-nav';

const itemClassName =
  'flex min-h-11 w-full items-center rounded-xl px-3 text-left text-base text-fg no-underline transition-colors hover:bg-subtle';

// From 1024 px, a sidebar. Below that, a top bar whose "Menú" button opens the same navigation.
export function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <a
        href={`#${MAIN_ID}`}
        onClick={(event) => {
          // Moves the focus without adding "#contenido" to the history of the panel.
          event.preventDefault();
          main.current?.focus();
        }}
        // not-sr-only also resets the padding, so the size it has when visible is set on focus.
        className="sr-only z-20 rounded-pill bg-fg text-bg focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:inline-flex focus:min-h-11 focus:items-center focus:px-5"
      >
        {strings.skip}
      </a>

      <header
        className="border-b border-border bg-surface p-4 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return;
          setOpen(false);
          menuButton.current?.focus();
        }}
      >
        <div className="flex items-center justify-between lg:px-3">
          <Brand />
          <button
            ref={menuButton}
            type="button"
            aria-expanded={open}
            aria-controls={NAV_ID}
            onClick={() => setOpen((current) => !current)}
            className="min-h-11 cursor-pointer rounded-pill border border-border-field px-5 text-base font-medium hover:bg-subtle lg:hidden"
          >
            {strings.nav.menu}
          </button>
        </div>
        <nav
          id={NAV_ID}
          aria-label={strings.nav.label}
          className={`${open ? 'block' : 'hidden'} pt-4 lg:block`}
        >
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {navItems.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/admin'}
                  onClick={() => {
                    setOpen(false);
                    // On the screen that is already open there is no new h1 to take the focus, and
                    // this link is about to be hidden with the menu.
                    if (open && pathname === to) menuButton.current?.focus();
                  }}
                  className={`${itemClassName} aria-[current=page]:bg-fg aria-[current=page]:font-medium aria-[current=page]:text-bg`}
                >
                  {label}
                </NavLink>
              </li>
            ))}
            <li className="mt-2 border-t border-border pt-2">
              <LogoutButton />
            </li>
          </ul>
        </nav>
      </header>

      {/* Focusable only by script (the skip link), so it never shows a focus ring of its own. */}
      <main
        id={MAIN_ID}
        ref={main}
        tabIndex={-1}
        className="flex w-full max-w-page min-w-0 flex-col gap-6 p-4 outline-none sm:p-6 lg:p-10"
      >
        {children}
      </main>
      <ScrollRestoration />
    </div>
  );
}

function LogoutButton() {
  const client = useQueryClient();
  const busy = useRef(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const leave = async () => {
    if (busy.current) return;
    busy.current = true;
    setConfirming(false);
    setSending(true);
    setFailed(false);
    try {
      await logout();
      // ProtectedRoute sees that the session is gone and goes to the login.
      endSession(client);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-disabled={sending}
        onClick={() => {
          if (hasUnsavedChanges()) setConfirming(true);
          else void leave();
        }}
        className={`${itemClassName} cursor-pointer aria-disabled:cursor-progress aria-disabled:opacity-70`}
      >
        {sending ? strings.nav.loggingOut : strings.nav.logout}
      </button>
      {failed && (
        <p role="alert" className="m-0 px-3 py-2 text-sm text-danger">
          {strings.session.logoutFailed}
        </p>
      )}
      <LeaveDialog
        open={confirming}
        onLeave={() => void leave()}
        onStay={() => setConfirming(false)}
      />
    </>
  );
}
