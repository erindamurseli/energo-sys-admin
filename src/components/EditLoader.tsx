import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { sq } from '../i18n/sq.ts';
import type { Category, ContentKind, Saved, ServiceSummary } from '../lib/types.ts';
import { contentKinds } from '../lib/content.ts';
import { useFeedback } from './Feedback.tsx';
import { Button, LoadError, Loading, Panel } from './ui.tsx';

export interface EditOptions {
  categories: Category[];
  services: ServiceSummary[];
}

/** Loads the item with its choices, then mounts a fresh form for it. */
export function EditLoader<T extends { title: string }>({ kind, children }: { kind: ContentKind; children: (saved: Saved<T> | undefined, options: EditOptions) => ReactNode }) {
  const { id } = useParams();
  const { notify } = useFeedback();
  const item = useLoad<Saved<T>>(id ? `/${kind}/${id}` : null);
  const categories = useLoad<Category[]>(`/categories?type=${contentKinds[kind].categoryType}`);
  const services = useLoad<ServiceSummary[]>('/services');

  const failed = [item, categories, services].find((request) => request.error);
  if (failed) return <LoadError message={failed.error!} onRetry={failed.reload} />;
  if (!categories.data || !services.data || (id && (!item.data || item.isLoading))) return <Loading />;

  const saved = id ? item.data : undefined;
  if (saved?.deletedAt) {
    return (
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <p>“{saved.title}” është në kosh. Rikthejeni për ta ndryshuar.</p>
          <Button
            variant="primary"
            onClick={() =>
              api('POST', `/${kind}/${saved.id}/restore`)
                .then(item.reload)
                .catch((error: unknown) => notify(messageOf(error), 'error'))
            }
          >
            {sq.actions.restore}
          </Button>
        </div>
      </Panel>
    );
  }
  return <div key={id ?? 'new'}>{children(saved, { categories: categories.data, services: services.data })}</div>;
}
