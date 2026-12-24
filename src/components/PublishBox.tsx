import { ExternalLink } from 'lucide-react';
import type { Status } from '../../shared/schemas.ts';
import { formatDateTime } from '../lib/format.ts';
import { Button, Panel, StatusBadge } from './ui.tsx';

export function PublishButtons({ isPublished, isSaving, onSave }: { isPublished: boolean; isSaving: boolean; onSave: (status: Status) => void }) {
  return (
    <>
      <Button variant="primary" disabled={isSaving} onClick={() => onSave('published')}>
        {isSaving ? 'Duke u ruajtur…' : isPublished ? 'Përditëso' : 'Publiko'}
      </Button>
      <Button disabled={isSaving} onClick={() => onSave('draft')}>
        {isPublished ? 'Kalo në Draft' : 'Ruaj Draft'}
      </Button>
    </>
  );
}

export function PublishBox({ status, savedAt, isDirty, isSaving, viewUrl, onSave, onTrash }: {
  status: Status;
  savedAt: string | undefined;
  isDirty: boolean;
  isSaving: boolean;
  viewUrl: string | null;
  onSave: (status: Status) => void;
  onTrash: (() => void) | null;
}) {
  const isPublished = status === 'published';
  return (
    <Panel title="Publikimi">
      <dl className="space-y-2 px-5 py-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Statusi</dt>
          <dd>
            <StatusBadge status={status} />
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Ruajtur</dt>
          <dd>{savedAt ? formatDateTime(savedAt) : 'Ende jo'}</dd>
        </div>
      </dl>
      <p role="status" className="px-5 text-sm font-semibold text-warning empty:hidden max-lg:hidden">
        {isDirty ? 'Keni ndryshime të paruajtura.' : ''}
      </p>
      <div className="grid gap-2 px-5 pt-3 pb-4 max-lg:hidden">
        <PublishButtons isPublished={isPublished} isSaving={isSaving} onSave={onSave} />
      </div>
      {(viewUrl || onTrash) && (
        <div className="flex flex-wrap justify-between gap-3 border-t border-line px-5 py-3 text-sm font-semibold">
          {viewUrl ? (
            <a href={viewUrl} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-2 text-accent hover:underline">
              Shiko <ExternalLink size={14} aria-hidden />
            </a>
          ) : (
            <span />
          )}
          {onTrash && (
            <button type="button" className="tap text-danger hover:underline" onClick={onTrash}>
              Zhvendos në kosh
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
