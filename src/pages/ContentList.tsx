import { ArrowDown, ArrowUp, ImageOff, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LIST_STATUSES } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { inputClass, move } from '../components/fields.tsx';
import { SearchBox } from '../components/SearchBox.tsx';
import { StatusTabs } from '../components/StatusTabs.tsx';
import { ButtonLink, IconButton, LoadError, Loading, Pagination, Panel, StatusBadge } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { contentKinds, trashQuestion, useSiteAddress } from '../lib/content.ts';
import { formatDate, thumbnail } from '../lib/format.ts';
import type { Category, ContentItem, ContentKind, ContentPage } from '../lib/types.ts';
import { useListFilters } from '../lib/useListFilters.ts';

export function ContentList({ kind }: { kind: ContentKind }) {
  const words = contentKinds[kind];
  const siteAddress = useSiteAddress(kind);
  const { notify, confirm } = useFeedback();
  const { params, search, page, filter, searchFor } = useListFilters();
  const [isBusy, setIsBusy] = useState(false);

  const status = LIST_STATUSES.find((value) => value === params.get('status')) ?? 'all';
  const category = params.get('category') ?? '';
  const query = new URLSearchParams({ status, search, page: String(page), ...(category && { category }) });
  const labels = kind === 'posts' ? { ...sq.status, all: sq.nav.allPosts, published: 'Të publikuar' } : sq.status;
  const tabs = LIST_STATUSES.map((value) => ({ value, label: labels[value] }));
  const { data, error, isLoading, reload } = useLoad<ContentPage>(`/${kind}?${query}`);
  const { data: categories = [] } = useLoad<Category[]>(`/categories?type=${words.categoryType}`);

  async function run(request: () => Promise<unknown>, message: string) {
    setIsBusy(true);
    try {
      await request();
      notify(message);
    } catch (problem) {
      notify(messageOf(problem), 'error');
    }
    setIsBusy(false);
    reload();
  }

  const trash = async (item: ContentItem) => {
    if (await confirm(trashQuestion(item.title))) await run(() => api('DELETE', `/${kind}/${item.id}`), 'U zhvendos në kosh.');
  };

  const items = data?.items ?? [];
  // The order is saved for the whole list, so it can change only while all of it is on screen.
  const canReorder = kind === 'projects' && status === 'all' && !search && !category && data !== undefined && data.total === items.length && items.length > 1;
  const reorder = (from: number, to: number) =>
    run(() => api('PUT', '/projects/order', { ids: move(items, from, to).map((item) => item.id) }), 'Renditja u ruajt.');

  const cell = 'px-3 py-3 align-middle';
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StatusTabs tabs={tabs} current={status} counts={data?.counts} onChange={(value) => filter({ status: value })} />
        <ButtonLink variant="primary" to={`${words.base}/shto`}>
          <Plus size={16} aria-hidden /> {words.add}
        </ButtonLink>
      </div>
      <div className="flex flex-wrap gap-3">
        <SearchBox label={words.search} value={search} onChange={searchFor} />
        <select aria-label="Kategoria" value={category} onChange={(event) => filter({ category: event.target.value })} className={`${inputClass(false)} min-h-10 sm:w-60`}>
          <option value="">Të gjitha kategoritë</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      {error && <LoadError message={error} onRetry={reload} />}
      <Panel>
        {!data && !error && <Loading />}
        {data && items.length === 0 && <p className="px-5 py-12 text-center text-muted">{search ? `Asnjë rezultat për “${search}”.` : words.none}</p>}
        {items.length > 0 && (
          <table className={`w-full text-left transition-opacity ${isLoading || isBusy ? 'opacity-60' : ''}`} aria-busy={isLoading || isBusy}>
            <thead className="border-b border-line text-sm text-muted max-md:sr-only">
              <tr>
                <th scope="col" className={`${cell} w-24 pl-5 font-semibold`}>Foto</th>
                <th scope="col" className={`${cell} font-semibold`}>Titulli</th>
                <th scope="col" className={`${cell} font-semibold`}>Kategoria</th>
                <th scope="col" className={`${cell} font-semibold`}>Statusi</th>
                <th scope="col" className={`${cell} font-semibold`}>{kind === 'posts' ? 'Data' : 'Ndryshuar'}</th>
                {canReorder && <th scope="col" className={`${cell} pr-5 font-semibold`}>Renditja</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const editUrl = `${words.base}/${item.id}`;
                return (
                  <tr key={item.id} className="border-b border-line last:border-0 hover:bg-canvas/60 max-md:grid max-md:grid-cols-[4.5rem_1fr] max-md:gap-x-4 max-md:p-4">
                    <td className={`${cell} pl-5 max-md:row-span-4 max-md:p-0`}>
                      {item.coverId ? (
                        <img src={thumbnail(item.coverId)} alt="" width={72} height={48} loading="lazy" className="h-12 w-18 rounded-sm border border-line object-cover" />
                      ) : (
                        <span className="flex h-12 w-18 items-center justify-center rounded-sm border border-line bg-canvas text-muted">
                          <ImageOff size={16} aria-label="Pa foto" />
                        </span>
                      )}
                    </td>
                    <td className={`${cell} max-md:p-0`}>
                      {status === 'trash' ? <span className="font-semibold">{item.title}</span> : <Link to={editUrl} className="font-semibold text-accent hover:underline">{item.title}</Link>}
                      {item.isExample && <span className="ml-2 text-sm text-muted">Shembull</span>}
                      <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                        {status === 'trash' ? (
                          <button type="button" disabled={isBusy} className="text-accent hover:underline" onClick={() => run(() => api('POST', `/${kind}/${item.id}/restore`), 'U rikthye si draft.')}>
                            {sq.actions.restore}
                          </button>
                        ) : (
                          <>
                            <Link to={editUrl} aria-label={`${sq.actions.edit}: ${item.title}`} className="text-accent hover:underline">{sq.actions.edit}</Link>
                            {item.status === 'published' && (
                              <a href={siteAddress(item.slug)} target="_blank" rel="noreferrer" aria-label={`${sq.actions.view}: ${item.title}`} className="text-accent hover:underline">{sq.actions.view}</a>
                            )}
                            <button type="button" disabled={isBusy} aria-label={`${sq.actions.delete}: ${item.title}`} className="text-danger hover:underline" onClick={() => trash(item)}>{sq.actions.delete}</button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className={`${cell} max-md:p-0 max-md:pt-2 max-md:text-sm`}>{item.category ?? <span className="text-muted">Pa kategori</span>}</td>
                    <td className={`${cell} max-md:p-0 max-md:pt-1`}><StatusBadge status={item.status} /></td>
                    <td className={`${cell} text-sm whitespace-nowrap max-md:p-0 max-md:pt-1`}>
                      {kind === 'projects' ? formatDate(item.updatedAt) : item.publishedOn ? formatDate(item.publishedOn) : <span className="text-muted">{sq.toConfirm}</span>}
                    </td>
                    {canReorder && (
                      <td className={`${cell} pr-5 whitespace-nowrap max-md:col-start-2 max-md:p-0`}>
                        <IconButton icon={ArrowUp} label={`Zhvendos lart: ${item.title}`} disabled={index === 0 || isBusy} onClick={() => reorder(index, index - 1)} />
                        <IconButton icon={ArrowDown} label={`Zhvendos poshtë: ${item.title}`} disabled={index === items.length - 1 || isBusy} onClick={() => reorder(index, index + 1)} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
      {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={(next) => filter({ page: String(next) })} />}
    </div>
  );
}
