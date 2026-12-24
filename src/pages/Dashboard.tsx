import { FileText, FolderKanban, Inbox, PencilLine, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink, LoadError, Loading, Panel, StatusBadge } from '../components/ui.tsx';
import { useLoad } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import type { Dashboard as Data } from '../lib/types.ts';

export function Dashboard() {
  const { data, error, reload } = useLoad<Data>('/dashboard');
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { counts, recentLeads } = data;
  const cards = [
    { label: 'Projekte', value: counts.projects, icon: FolderKanban, to: '/projektet' },
    { label: 'Artikuj', value: counts.posts, icon: FileText, to: '/blogu' },
    { label: 'Kërkesa të reja', value: counts.newLeads, icon: Inbox, to: '/kerkesat?status=new' },
    { label: 'Drafts', value: counts.drafts, icon: PencilLine, to: counts.drafts > 0 && counts.draftProjects === 0 ? '/blogu?status=draft' : '/projektet?status=draft' },
  ];
  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, to }) => (
          <li key={label}>
            <Link to={to} className="flex h-full items-start justify-between rounded-md border border-line bg-white p-5 transition-colors hover:border-accent">
              <span>
                <span className="block font-heading text-3xl leading-none font-bold tabular-nums">{value}</span>
                <span className="mt-2 block text-muted">{label}</span>
              </span>
              <Icon size={20} aria-hidden className="text-accent max-sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <Panel title="Kërkesat e fundit" aside={<Link to="/kerkesat" className="tap text-sm font-semibold text-accent hover:underline">Shiko të gjitha</Link>}>
          {recentLeads.length === 0 ? (
            <p className="px-5 py-10 text-center text-muted">Ende nuk ka kërkesa. Ato që vijnë nga formulari i kontaktit shfaqen këtu.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-line text-sm text-muted max-md:sr-only">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Klienti</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Shërbimi</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Statusi</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Data</th>
                </tr>
              </thead>
              <tbody>
                {recentLeads.map((lead) => (
                  <tr key={lead.id} className="border-b border-line last:border-0 max-md:relative max-md:grid max-md:gap-1 max-md:px-5 max-md:py-4">
                    <td className="px-5 py-3 max-md:p-0">
                      <Link to={`/kerkesat/${lead.id}`} className="block font-semibold text-accent hover:underline max-md:after:absolute max-md:after:inset-0">{lead.name}</Link>
                      <span className="text-sm break-all text-muted">{lead.email}</span>
                    </td>
                    <td className="px-3 py-3 max-md:p-0">{lead.service ?? 'Pa shërbim'}</td>
                    <td className="px-3 py-3 max-md:p-0"><StatusBadge status={lead.status} /></td>
                    <td className="px-5 py-3 text-sm whitespace-nowrap max-md:p-0">{formatDateTime(lead.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel title="Veprime të shpejta">
          <div className="grid gap-3 p-5">
            <ButtonLink to="/projektet/shto"><Plus size={16} aria-hidden /> Shto projekt</ButtonLink>
            <ButtonLink to="/blogu/shto"><Plus size={16} aria-hidden /> Shto artikull</ButtonLink>
          </div>
        </Panel>
      </div>
    </div>
  );
}
