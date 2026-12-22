import { ExternalLink, FileText, FolderKanban, LogOut, Menu, Plus, UserRound } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { sq } from '../i18n/sq.ts';
import type { Me } from '../lib/types.ts';
import { IconButton } from '../components/ui.tsx';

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
    <details ref={ref} className="relative">
      <summary aria-label={label} className={`flex min-h-10 list-none items-center gap-2 rounded-md font-semibold [&::-webkit-details-marker]:hidden ${className}`}>
        {summary}
      </summary>
      <div className="absolute right-0 z-30 mt-2 min-w-56 rounded-md border border-line bg-white py-2 shadow-lg">{children}</div>
    </details>
  );
}

const menuItem = 'flex min-h-10 items-center gap-3 px-4 hover:bg-canvas';

export function TopBar({ title, me, onOpenMenu }: { title: string; me: Me | undefined; onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
      <IconButton icon={Menu} label="Hap menynë" className="lg:hidden" onClick={onOpenMenu} />
      <h1 className="min-w-0 flex-1 truncate text-xl">{title}</h1>
      <Dropdown label="Shto përmbajtje të re" className="bg-accent px-3 text-white hover:bg-accent-dark sm:px-4" summary={<><Plus size={17} aria-hidden /> {sq.actions.add}</>}>
        <Link to="/projektet/shto" className={menuItem}>
          <FolderKanban size={16} aria-hidden /> Projekt
        </Link>
        <Link to="/blogu/shto" className={menuItem}>
          <FileText size={16} aria-hidden /> Artikull
        </Link>
      </Dropdown>
      <a href={me?.siteUrl} target="_blank" rel="noreferrer" aria-label="Shiko faqen, hapet në skedë të re" className="inline-flex min-h-10 items-center gap-2 rounded-md px-2 font-semibold hover:text-accent">
        <ExternalLink size={17} aria-hidden /> <span className="hidden md:inline">Shiko faqen</span>
      </a>
      <Dropdown label="Llogaria" className="px-2 hover:text-accent" summary={<UserRound size={19} aria-hidden />}>
        <p className="border-b border-line px-4 pt-1 pb-3 text-sm">
          <span className="block text-muted">Keni hyrë si</span>
          <span className="font-semibold break-all">{me?.email}</span>
        </p>
        {import.meta.env.DEV ? (
          <p className="px-4 pt-3 pb-1 text-sm text-muted">Dalja punon vetëm online.</p>
        ) : (
          <a href={me?.logoutUrl} className={`${menuItem} mt-2`}>
            <LogOut size={16} aria-hidden /> Dil
          </a>
        )}
      </Dropdown>
    </header>
  );
}
