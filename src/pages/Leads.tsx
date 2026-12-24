import { Link } from 'react-router';
import { LEAD_STATUSES } from '../../shared/schemas.ts';
import { SearchBox } from '../components/SearchBox.tsx';
import { StatusTabs } from '../components/StatusTabs.tsx';
import { LoadError, Loading, Pagination, Panel, StatusBadge } from '../components/ui.tsx';
import { useLoad } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import type { Lead } from '../lib/types.ts';
import { useListFilters } from '../lib/useListFilters.ts';

const tabs = [
  { value: 'all', label: 'Të gjitha' },
  { value: 'new', label: 'Të reja' },
  { value: 'in_progress', label: 'Në proces' },
  { value: 'closed', label: 'Të mbyllura' },
] as const;
type Tab = (typeof tabs)[number]['value'];

export function Leads() {
  const { params, search, page, filter, searchFor } = useListFilters();
  const status: Tab = LEAD_STATUSES.find((value) => value === params.get('status')) ?? 'all';
  const { data, error, isLoading, reload } = useLoad<{ items: Lead[]; counts: Record<Tab, number>; total: number; pageSize: number }>(
    `/leads?${new URLSearchParams({ status, search, page: String(page) })}`,
  );
  const cell = 'px-3 py-3 align-top max-md:p-0';
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StatusTabs tabs={[...tabs]} current={status} counts={data?.counts} onChange={(value) => filter({ status: value })} />
        <SearchBox label="Kërko kërkesë" value={search} onChange={searchFor} />
      </div>
      {error && <LoadError message={error} onRetry={reload} />}
      <Panel>
        {!data && !error && <Loading />}
        {data?.items.length === 0 && (
          <p className="px-5 py-12 text-center text-muted">
            {search ? `Asnjë rezultat për “${search}”.` : status === 'all' ? 'Ende nuk ka kërkesa. Ato që vijnë nga formulari i kontaktit shfaqen këtu.' : 'Nuk ka kërkesa këtu.'}
          </p>
        )}
        {data && data.items.length > 0 && (
          <table className={`w-full text-left transition-opacity ${isLoading ? 'opacity-60' : ''}`} aria-busy={isLoading}>
            <thead className="border-b border-line text-sm text-muted max-md:sr-only">
              <tr>
                <th scope="col" className="px-3 py-3 pl-5 font-semibold">Klienti</th>
                <th scope="col" className="px-3 py-3 font-semibold">Kërkesa</th>
                <th scope="col" className="px-3 py-3 font-semibold">Statusi</th>
                <th scope="col" className="px-3 py-3 pr-5 font-semibold">Data</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((lead) => (
                <tr key={lead.id} className="border-b border-line last:border-0 hover:bg-canvas/60 max-md:relative max-md:grid max-md:gap-1 max-md:p-4">
                  <td className={`${cell} md:w-60 md:pl-5`}>
                    <Link to={`/kerkesat/${lead.id}`} className="font-semibold wrap-anywhere text-accent hover:underline max-md:after:absolute max-md:after:inset-0">{lead.name}</Link>
                    <span className="block text-sm wrap-anywhere text-muted">{lead.phone ?? lead.email}</span>
                  </td>
                  <td className={cell}>
                    {lead.service ?? 'Pa shërbim'}
                    <span className="line-clamp-1 text-sm wrap-anywhere text-muted">{lead.message}</span>
                  </td>
                  <td className={cell}><StatusBadge status={lead.status} /></td>
                  <td className={`${cell} text-sm whitespace-nowrap md:pr-5`}>{formatDateTime(lead.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={(next) => filter({ page: String(next) })} />}
    </div>
  );
}
