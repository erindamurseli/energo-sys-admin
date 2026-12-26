import { useState } from 'react';
import { Link } from 'react-router';
import { Dialog } from '../components/Dialog.tsx';
import { useFeedback } from '../components/Feedback.tsx';
import { ErrorsContext, SelectField } from '../components/fields.tsx';
import { Button, LoadError, Loading } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, RequestError, useLoad } from '../lib/api.ts';
import type { ServiceSummary, ServiceUsage, UsePlace } from '../lib/types.ts';

const paths = { project: '/projektet', post: '/blogu', service: '/sherbimet', page: '/faqet' };

function Places({ items }: { items: UsePlace[] }) {
  return (
    <ul className="mt-1 max-h-40 list-disc space-y-1 overflow-y-auto pl-5">
      {items.map(({ type, id, title }) => (
        <li key={`${type}-${id}`}><Link to={`${paths[type]}/${id}`} className="wrap-anywhere text-accent hover:underline">{title}</Link></li>
      ))}
    </ul>
  );
}

/** What uses this service moves to another one. Pages inside it can only move to a main service. */
export function ServiceDeleteDialog({ service, others, onClose, onDeleted }: { service: ServiceSummary; others: ServiceSummary[]; onClose: () => void; onDeleted: () => void }) {
  const { notify } = useFeedback();
  const { data: usage, error, reload } = useLoad<ServiceUsage>(`/services/${service.slug}/usage`);
  const [moveTo, setMoveTo] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDeleting, setIsDeleting] = useState(false);

  const hasPages = usage?.usedBy.some(({ type }) => type === 'service');
  const targets = others.filter(({ parentSlug }) => !(hasPages && parentSlug));

  async function remove() {
    if (usage!.usedBy.length && !moveTo) return setErrors({ moveTo: 'Zgjidhni një shërbim.' });
    setErrors({});
    setIsDeleting(true);
    try {
      await api('DELETE', `/services/${service.slug}`, { moveTo: moveTo || null });
      notify('Shërbimi u fshi.');
      onDeleted();
    } catch (problem) {
      const fields = problem instanceof RequestError ? problem.fields : {};
      setErrors(fields);
      notify(messageOf(problem), 'error');
      setIsDeleting(false);
      // Something may have started using the service in the meantime.
      reload();
    }
  }

  return (
    <Dialog title={`Të fshihet “${service.title}”?`} onClose={onClose}>
      <ErrorsContext value={errors}>
        <div className="space-y-4 px-5 py-5">
          <p>A jeni të sigurt që dëshironi ta fshini këtë shërbim? Ky veprim nuk mund të kthehet.</p>
          {error && <LoadError message={error} onRetry={reload} />}
          {!usage && !error && <Loading />}
          {usage && usage.usedBy.length > 0 && (
            <>
              <div className="text-sm">
                <p className="font-semibold">E përdorin këto projekte, artikuj ose faqe shërbimesh:</p>
                <Places items={usage.usedBy} />
              </div>
              <SelectField name="moveTo" label="Zhvendosi te shërbimi" placeholder="Zgjidhni shërbimin" value={moveTo} onChange={setMoveTo} options={targets.map(({ slug, title }) => ({ value: slug, label: title }))} />
            </>
          )}
          {usage && usage.linkedFrom.length > 0 && (
            <div className="rounded-md bg-canvas p-3 text-sm">
              <p className="font-semibold text-warning">Këto tekste kanë link te ky shërbim. Linku nuk do të punojë më, prandaj ndryshojeni:</p>
              <Places items={usage.linkedFrom} />
            </div>
          )}
        </div>
      </ErrorsContext>
      <footer className="flex justify-end gap-3 border-t border-line px-5 py-4">
        <Button onClick={onClose}>{sq.actions.cancel}</Button>
        <Button variant="danger" disabled={!usage || isDeleting} onClick={remove}>{isDeleting ? 'Duke u fshirë…' : 'Fshi'}</Button>
      </footer>
    </Dialog>
  );
}
