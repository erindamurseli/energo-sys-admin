import { ExternalLink, FileText, FolderKanban, KeyRound, LogOut, Menu, Plus, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { sq } from '../i18n/sq.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { IconButton } from '../components/ui.tsx';
import { api, messageOf } from '../lib/api.ts';
import { useSession } from '../lib/session.ts';
import { PasswordDialog } from './PasswordDialog.tsx';

/** A <details> menu that also closes on Escape, on an outside click, and after a choice. */
function Dropdown({ label, summary, children, className = '' }: { label: string; summary: ReactNode; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    ref.current!.open = false;
  }, [location]);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) ref.current!.open = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !ref.current?.open) return;
      ref.current.open = false;
      ref.current.querySelector('summary')!.focus();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <details ref={ref} className="sm:relative">
      <summary aria-label={label} className={`flex min-h-10 list-none items-center gap-2 max-lg:min-h-11 max-lg:min-w-11 max-lg:justify-center rounded-md font-semibold [&::-webkit-details-marker]:hidden ${className}`}>
        {summary}
      </summary>
      <div className="absolute right-4 z-30 mt-2 max-w-[calc(100vw-2rem)] min-w-56 sm:right-0 rounded-md border border-line bg-white py-2 shadow-lg">{children}</div>
    </details>
  );
}

const menuItem = 'flex w-full min-h-10 max-lg:min-h-11 items-center gap-3 px-4 hover:bg-canvas';

export function TopBar({ title, onOpenMenu }: { title: string; onOpenMenu: () => void }) {
  const { me } = useSession();
  const { notify } = useFeedback();
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  async function logOut() {
    try {
      await api('POST', '/auth/logout');
      // A full reload also drops everything the panel had loaded.
      location.assign('/');
    } catch (error) {
      notify(messageOf(error), 'error');
    }
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center gap-1 border-b border-line bg-white px-4 sm:gap-3 sm:px-6">
      <IconButton icon={Menu} label="Hap menynë" className="-ml-2 lg:hidden" onClick={onOpenMenu} />
      <h1 className="min-w-0 flex-1 truncate text-lg sm:text-xl">{title}</h1>
      <Dropdown label="Shto përmbajtje të re" className="bg-accent px-3 text-white hover:bg-accent-dark sm:px-4" summary={<><Plus size={17} aria-hidden /> <span className="max-sm:hidden">{sq.actions.add}</span></>}>
        <Link to="/projektet/shto" className={menuItem}>
          <FolderKanban size={16} aria-hidden /> Projekt
        </Link>
        <Link to="/blogu/shto" className={menuItem}>
          <FileText size={16} aria-hidden /> Artikull
        </Link>
      </Dropdown>
      <a href={me.siteUrl} target="_blank" rel="noreferrer" aria-label="Shiko faqen, hapet në skedë të re" className="inline-flex min-h-10 items-center gap-2 rounded-md px-2 max-lg:min-h-11 max-lg:min-w-11 max-lg:justify-center font-semibold hover:text-accent">
        <ExternalLink size={17} aria-hidden /> <span className="hidden md:inline">Shiko faqen</span>
      </a>
      <Dropdown label={`Llogaria: ${me.name}`} className="px-2 hover:text-accent" summary={<><UserRound size={19} aria-hidden /><span className="hidden max-w-40 truncate lg:inline">{me.name}</span></>}>
        <p className="border-b border-line px-4 pt-1 pb-3 text-sm">
          <span className="block font-semibold wrap-anywhere">{me.name}</span>
          <span className="block break-all">{me.email}</span>
          <span className="text-muted">{sq.roles[me.role]}</span>
        </p>
        <button type="button" className={`${menuItem} mt-2`} onClick={() => setIsChangingPassword(true)}>
          <KeyRound size={16} aria-hidden /> Ndrysho fjalëkalimin
        </button>
        <button type="button" className={menuItem} onClick={logOut}>
          <LogOut size={16} aria-hidden /> Dil
        </button>
      </Dropdown>
      {isChangingPassword && <PasswordDialog onClose={() => setIsChangingPassword(false)} />}
    </header>
  );
}
