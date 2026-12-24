import { Link, useOutletContext } from 'react-router';
import { LoadError, Loading, Panel, StatusBadge } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { useLoad } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import type { PageSummary } from '../lib/types.ts';

export function Pages() {
  const { siteUrl } = useOutletContext<{ siteUrl: string }>();
  const { data, error, reload } = useLoad<PageSummary[]>('/pages');
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const cell = 'px-3 py-3 align-middle';
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-muted">Tekstet dhe fotot e faqeve kryesore. “Draft” do të thotë se ka ndryshime të ruajtura që vizitorët ende nuk i shohin.</p>
      <Panel>
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-muted max-md:sr-only">
            <tr>
              <th scope="col" className={`${cell} pl-5 font-semibold`}>Titulli</th>
              <th scope="col" className={`${cell} font-semibold`}>Adresa</th>
              <th scope="col" className={`${cell} font-semibold`}>Statusi</th>
              <th scope="col" className={`${cell} pr-5 font-semibold`}>Ndryshuar</th>
            </tr>
          </thead>
          <tbody>
            {data.map((page) => (
              <tr key={page.slug} className="border-b border-line last:border-0 hover:bg-canvas/60 max-md:block max-md:p-4">
                <td className={`${cell} pl-5 max-md:block max-md:p-0`}>
                  <Link to={`/faqet/${page.slug}`} className="font-semibold text-accent hover:underline">{page.title}</Link>
                  <div className="mt-1 flex gap-4 text-sm max-lg:mt-0">
                    <Link to={`/faqet/${page.slug}`} aria-label={`${sq.actions.edit}: ${page.title}`} className="tap text-accent hover:underline">{sq.actions.edit}</Link>
                    <a href={siteUrl + page.path} target="_blank" rel="noreferrer" aria-label={`${sq.actions.view}: ${page.title}`} className="tap text-accent hover:underline">{sq.actions.view}</a>
                  </div>
                </td>
                <td className={`${cell} text-sm text-muted max-md:block max-md:p-0 max-md:pt-2`}>{page.path}</td>
                <td className={`${cell} max-md:block max-md:p-0 max-md:pt-1`}><StatusBadge status={page.status} /></td>
                <td className={`${cell} pr-5 text-sm whitespace-nowrap max-md:block max-md:p-0 max-md:pt-1`}>{formatDateTime(page.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
