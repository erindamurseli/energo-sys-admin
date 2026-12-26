import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { LoadError, Loading, Panel, StatusBadge } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { useLoad } from '../lib/api.ts';
import { formatDate, servicePath, thumbnail } from '../lib/format.ts';
import { useSession } from '../lib/session.ts';
import type { PageSummary, ServiceSummary } from '../lib/types.ts';
import { ServiceDeleteDialog } from './ServiceDelete.tsx';

export function Services() {
  const { siteUrl } = useOutletContext<{ siteUrl: string }>();
  const isAdmin = useSession().me.role === 'admin';
  const { data, error, reload } = useLoad<ServiceSummary[]>('/services');
  const pages = useLoad<PageSummary[]>('/pages');
  const [deleting, setDeleting] = useState<ServiceSummary | null>(null);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const mainPage = pages.data?.find(({ slug }) => slug === 'sherbimet');
  return (
    <div className="space-y-4">
      <Panel title="Faqja kryesore e shërbimeve" aside={mainPage && <StatusBadge status={mainPage.status} />}>
        <div className="px-5 py-3">
          <p className="text-sm text-muted">Titulli, fotoja e ballinës, teksti hyrës, pyetjet, banderola e kontaktit dhe SEO për <span className="whitespace-nowrap">/sherbimet/</span>.</p>
          <p className="mt-1 flex gap-4 text-sm max-lg:mt-0">
            <Link to="/faqet/sherbimet" aria-label={`${sq.actions.edit}: Faqja kryesore e shërbimeve`} className="tap text-accent hover:underline">{sq.actions.edit}</Link>
            <a href={`${siteUrl}/sherbimet/`} target="_blank" rel="noreferrer" aria-label={`${sq.actions.view}: Faqja kryesore e shërbimeve`} className="tap text-accent hover:underline">{sq.actions.view}</a>
          </p>
        </div>
      </Panel>
      <p className="max-w-2xl text-muted">Këto tekste shfaqen në menynë “Shërbimet”, në kartela dhe në faqen e secilit shërbim.</p>
      <Panel>
        <ul>
          {data.map((service) => (
            <li key={service.slug} className="flex items-start gap-4 border-b border-line p-4 last:border-0 hover:bg-canvas/60 sm:px-5">
              <img src={thumbnail(service.photoId)} alt="" width={96} height={64} className="h-16 w-24 shrink-0 rounded-sm border border-line object-cover max-sm:h-12 max-sm:w-18" />
              <div className="min-w-0 flex-1">
                <Link to={`/sherbimet/${service.slug}`} className="font-semibold text-accent hover:underline">
                  {service.title}
                </Link>
                <p className="text-sm text-muted">{service.menuText}</p>
                <p className="mt-1 flex gap-4 text-sm max-lg:mt-0">
                  <Link to={`/sherbimet/${service.slug}`} aria-label={`${sq.actions.edit}: ${service.title}`} className="tap text-accent hover:underline">{sq.actions.edit}</Link>
                  <a href={`${siteUrl}${servicePath(service)}`} target="_blank" rel="noreferrer" aria-label={`${sq.actions.view}: ${service.title}`} className="tap text-accent hover:underline">{sq.actions.view}</a>
                  {isAdmin && <button type="button" aria-label={`Fshi: ${service.title}`} className="tap text-danger hover:underline" onClick={() => setDeleting(service)}>Fshi</button>}
                </p>
              </div>
              <p className="text-sm whitespace-nowrap text-muted max-sm:hidden">Ndryshuar {formatDate(service.updatedAt)}</p>
            </li>
          ))}
        </ul>
      </Panel>
      {deleting && (
        <ServiceDeleteDialog
          service={deleting}
          others={data.filter(({ slug }) => slug !== deleting.slug)}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
