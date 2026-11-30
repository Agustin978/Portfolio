import { lazy, Suspense, useLayoutEffect } from 'react';
import { pillClassName } from '../components/ui/PillLink';
import i18n from '../i18n';
import { DEFAULT_LANGUAGE } from '../i18n/languages';
import { loadAdmin } from './loadAdmin';

const AdminRoot = lazy(() =>
  loadAdmin().then(
    (admin) => ({ default: admin.AdminRoot }),
    () => ({ default: LoadFailed }),
  ),
);

// The only part of the panel in the public bundle. Its three texts are written here because
// strings.ts belongs to the panel's chunk, which has not loaded yet (or could not).
export function AdminRoute() {
  // "/admin" has no language, so detection may have picked the browser's. The panel is in Spanish;
  // on the way out, the site gets its own language back.
  useLayoutEffect(() => {
    document.documentElement.lang = 'es';
    return () => {
      document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE;
    };
  }, []);

  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <Suspense
        fallback={
          <p role="status" className="m-0 p-6">
            Cargando el panel…
          </p>
        }
      >
        <AdminRoot />
      </Suspense>
    </>
  );
}

function LoadFailed() {
  return (
    <main className="flex flex-col items-start gap-4 p-6">
      <h1 className="m-0 text-2xl">No se pudo cargar el panel</h1>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={pillClassName('primary')}
      >
        Reintentar
      </button>
    </main>
  );
}
