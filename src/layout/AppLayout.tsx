import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { sq } from '../i18n/sq.ts';
import { useSession } from '../lib/session.ts';
import { Sidebar } from './Sidebar.tsx';
import { TopBar } from './TopBar.tsx';

export function AppLayout() {
  const { me } = useSession();
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const title = (useMatches().at(-1)?.handle as { title: string } | undefined)?.title ?? '';

  useEffect(() => {
    document.title = `${title} | Paneli Energo Sys`;
  }, [title]);
  useEffect(() => drawer.current?.close(), [location]);

  return (
    <div className="lg:pl-60">
      <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Kalo te përmbajtja
      </a>
      <div className="fixed inset-y-0 left-0 hidden w-60 lg:block">
        <Sidebar />
      </div>
      <dialog
        ref={drawer}
        aria-label="Menyja"
        onClick={(event) => event.target === drawer.current && drawer.current.close()}
        className="m-0 h-dvh max-h-none w-64 max-w-[85vw]"
      >
        <Sidebar />
        <button type="button" aria-label={sq.actions.close} onClick={() => drawer.current?.close()} className="absolute top-4 right-2 inline-flex size-11 items-center justify-center rounded-md text-white focus-visible:outline-white">
          <X size={20} aria-hidden />
        </button>
      </dialog>
      <TopBar title={title} onOpenMenu={() => drawer.current?.showModal()} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl p-4 outline-none sm:p-6">
        <Outlet context={{ siteUrl: me.siteUrl }} />
      </main>
      <ScrollRestoration />
    </div>
  );
}
