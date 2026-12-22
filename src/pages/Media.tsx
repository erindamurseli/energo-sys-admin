import { useState } from 'react';
import { Link } from 'react-router';
import { fieldErrors, mediaUpdateSchema } from '../../shared/schemas.ts';
import { Dialog } from '../components/Dialog.tsx';
import { useFeedback } from '../components/Feedback.tsx';
import { CheckField, ErrorsContext, TextField } from '../components/fields.tsx';
import { MediaBrowser } from '../components/MediaPicker.tsx';
import { Button, LoadError, Loading, Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { formatDate } from '../lib/format.ts';
import type { MediaDetails, MediaItem } from '../lib/types.ts';

const usePaths = { project: '/projektet', post: '/blogu', service: '/sherbimet', page: '/faqet' };

function Details({ item, onClose, onChanged }: { item: MediaDetails; onClose: () => void; onChanged: () => void }) {
  const { notify, confirm } = useFeedback();
  const [alt, setAlt] = useState(item.alt);
  const [illustrative, setIllustrative] = useState(item.illustrative);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  async function run(request: () => Promise<unknown>, message: string) {
    setIsSaving(true);
    try {
      await request();
      notify(message);
      onChanged();
      onClose();
    } catch (error) {
      notify(messageOf(error), 'error');
      setIsSaving(false);
    }
  }
  function save() {
    const checked = mediaUpdateSchema.safeParse({ alt, illustrative });
    if (!checked.success) return setErrors(fieldErrors(checked.error));
    void run(() => api('PATCH', `/media/${item.id}`, checked.data), 'U ruajt.');
  }
  async function remove() {
    if (await confirm({ title: 'Të fshihet fotoja?', text: 'Fotoja fshihet përgjithmonë. Kjo nuk mund të kthehet.', confirm: 'Fshij përgjithmonë' })) {
      await run(() => api('DELETE', `/media/${item.id}`), 'Fotoja u fshi.');
    }
  }

  const preview = item.widths.find((width) => width >= 850) ?? item.widths.at(-1);
  return (
    <ErrorsContext value={errors}>
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_20rem]">
        <img src={`/api/media/${item.id}/${preview}.webp`} alt={item.alt} width={item.width} height={item.height} className="h-auto max-h-[60dvh] w-full rounded-md border border-line bg-canvas object-contain" />
        <div className="space-y-5">
          <TextField name="alt" label="Përshkrimi i fotos" multiline rows={2} max={200} value={alt} onChange={setAlt} hint="Vlen kudo ku përdoret fotoja." />
          <CheckField label="Foto ilustruese" hint="Shënojeni kur fotoja nuk është nga puna juaj." checked={illustrative} onChange={setIllustrative} />
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" disabled={isSaving} onClick={save}>{sq.actions.save}</Button>
            {item.usedIn.length === 0 && (
              <button type="button" disabled={isSaving} className="text-sm font-semibold text-danger hover:underline" onClick={remove}>Fshij përgjithmonë</button>
            )}
          </div>
          <div className="border-t border-line pt-4 text-sm">
            <h3 className="font-sans font-semibold">Përdoret te</h3>
            {item.usedIn.length === 0 ? (
              <p className="text-muted">Askund.</p>
            ) : (
              <>
                <ul className="mt-1 space-y-1">
                  {item.usedIn.map((use) => (
                    <li key={`${use.type}-${use.id}`}><Link to={`${usePaths[use.type]}/${use.id}`} className="text-accent hover:underline">{use.title}</Link></li>
                  ))}
                </ul>
                <p className="mt-2 text-muted">Për ta fshirë, hiqeni më parë prej andej.</p>
              </>
            )}
          </div>
          <p className="border-t border-line pt-4 text-sm wrap-anywhere text-muted">
            {item.fileName}
            <br />
            {item.width} × {item.height} px, ngarkuar më {formatDate(item.createdAt)}
          </p>
        </div>
      </div>
    </ErrorsContext>
  );
}

function DetailsDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data, error, reload } = useLoad<MediaDetails>(`/media/${id}`);
  return (
    <Dialog title="Detajet e fotos" wide onClose={onClose}>
      {error && <div className="p-5"><LoadError message={error} onRetry={reload} /></div>}
      {!data && !error && <Loading />}
      {data && <Details item={data} onClose={onClose} onChanged={onChanged} />}
    </Dialog>
  );
}

export function Media() {
  const { notify } = useFeedback();
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [version, setVersion] = useState(0);
  return (
    <Panel>
      <MediaBrowser version={version} onSelect={setSelected} onUploaded={() => {
        notify('Fotoja u ngarkua.');
        setVersion((current) => current + 1);
      }} />
      {selected && <DetailsDialog id={selected.id} onClose={() => setSelected(null)} onChanged={() => setVersion((current) => current + 1)} />}
    </Panel>
  );
}
