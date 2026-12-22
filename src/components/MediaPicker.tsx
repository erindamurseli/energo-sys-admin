import { ImagePlus, Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fieldErrors, mediaUpdateSchema } from '../../shared/schemas.ts';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, RequestError, useLoad } from '../lib/api.ts';
import { thumbnail } from '../lib/format.ts';
import type { MediaItem } from '../lib/types.ts';
import { Dialog } from './Dialog.tsx';
import { CheckField, ErrorsContext, FieldError, move, RowControls, TextField } from './fields.tsx';
import { SearchBox } from './SearchBox.tsx';
import { Button, LoadError, Loading, Pagination } from './ui.tsx';

function UploadForm({ onUploaded }: { onUploaded: (item: MediaItem) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [illustrative, setIllustrative] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSending, setIsSending] = useState(false);

  async function upload() {
    const checked = mediaUpdateSchema.safeParse({ alt, illustrative });
    const problems = checked.success ? {} : fieldErrors(checked.error);
    if (!file) problems.file = 'Zgjidhni një foto.';
    setErrors(problems);
    if (!file || Object.keys(problems).length) return;
    const form = new FormData();
    form.set('file', file);
    form.set('alt', alt);
    form.set('illustrative', String(illustrative));
    setIsSending(true);
    try {
      onUploaded(await api<MediaItem>('POST', '/media', form));
    } catch (error) {
      setErrors({ file: messageOf(error), ...(error instanceof RequestError ? error.fields : {}) });
      setIsSending(false);
    }
  }

  return (
    <ErrorsContext value={errors}>
      <div className="grid gap-4 border-b border-line bg-canvas px-5 py-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-semibold">
            Foto nga kompjuteri
            <input
              type="file"
              name="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full rounded-md border border-field bg-white p-1.5 font-normal file:mr-3 file:rounded-sm file:border-0 file:bg-canvas file:px-3 file:py-1.5 file:font-semibold"
            />
          </label>
          <FieldError name="file" />
          <p className="mt-1 text-sm text-muted">JPG, PNG, WebP ose AVIF, deri në 15 MB.</p>
        </div>
        <TextField name="alt" label="Përshkrimi i fotos" value={alt} onChange={setAlt} hint="Çfarë shihet në foto. E lexojnë Google dhe personat që nuk shohin." />
        <CheckField label="Foto ilustruese" hint="Shënojeni kur fotoja nuk është nga puna juaj." checked={illustrative} onChange={setIllustrative} />
        <div className="flex items-end sm:justify-end">
          <Button variant="primary" disabled={isSending} onClick={upload}>
            <Upload size={16} aria-hidden /> {isSending ? 'Duke u ngarkuar…' : 'Ngarko foton'}
          </Button>
        </div>
      </div>
    </ErrorsContext>
  );
}

/** Search, upload and grid, shared by the picker and the Media page. */
export function MediaBrowser({ onSelect, onUploaded, version = 0 }: { onSelect: (item: MediaItem) => void; onUploaded: (item: MediaItem) => void; /** Change it to load the list again. */ version?: number }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isUploading, setIsUploading] = useState(false);
  const { data, error, reload } = useLoad<{ items: MediaItem[]; total: number; pageSize: number }>(`/media?${new URLSearchParams({ search, page: String(page) })}`);
  useEffect(() => {
    if (version) reload();
  }, [version, reload]);
  // Deleting the only photo on the last page would otherwise leave an empty page.
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : page;
  if (page > lastPage) setPage(lastPage);
  const searchFor = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <SearchBox label="Kërko foto" value={search} onChange={searchFor} />
        <Button aria-expanded={isUploading} onClick={() => setIsUploading(!isUploading)}>
          <Upload size={16} aria-hidden /> Ngarko foto të re
        </Button>
      </div>
      {isUploading && (
        <UploadForm
          onUploaded={(item) => {
            setIsUploading(false);
            onUploaded(item);
          }}
        />
      )}
      <div className="space-y-5 p-5">
        {error && <LoadError message={error} onRetry={reload} />}
        {!data && !error && <Loading />}
        {data?.items.length === 0 && <p className="py-8 text-center text-muted">Nuk u gjet asnjë foto.</p>}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data?.items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onSelect(item)} className="group block w-full text-left">
                <img src={thumbnail(item.id)} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-md border border-line object-cover transition-opacity group-hover:opacity-80" />
                <span className="mt-2 line-clamp-2 text-sm">{item.alt}</span>
                {item.illustrative && <span className="text-sm text-muted">Foto ilustruese</span>}
              </button>
            </li>
          ))}
        </ul>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </div>
    </>
  );
}

function MediaPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Zgjidhni foton" wide onClose={onClose}>
      <MediaBrowser onSelect={(item) => onPick(item.id)} onUploaded={(item) => onPick(item.id)} />
    </Dialog>
  );
}

export function PhotoField({ name, label, value, onChange, hideLabel }: { name: string; label: string; value: string | null; onChange: (id: string | null) => void; hideLabel?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div role="group" aria-label={label}>
      {!hideLabel && <p className="mb-1 text-sm font-semibold">{label}</p>}
      {value ? (
        <>
          <img src={thumbnail(value)} alt="" className="aspect-[3/2] w-full max-w-80 rounded-md border border-line object-cover" />
          <div className="mt-2 flex gap-4 text-sm font-semibold">
            <button type="button" name={name} className="text-accent hover:underline" onClick={() => setIsOpen(true)}>
              Ndrysho foton
            </button>
            <button type="button" className="text-danger hover:underline" onClick={() => onChange(null)}>
              Hiq foton
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          name={name}
          onClick={() => setIsOpen(true)}
          className="flex aspect-[3/2] w-full max-w-80 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-field bg-canvas text-muted transition-colors hover:border-accent hover:text-accent"
        >
          <ImagePlus size={22} aria-hidden />
          Zgjidhni foton
        </button>
      )}
      <FieldError name={name} />
      {isOpen && (
        <MediaPicker
          onClose={() => setIsOpen(false)}
          onPick={(id) => {
            onChange(id);
            setIsOpen(false);
          }}
        />
      )}
    </div>
  );
}

export function PhotoListField({ name, label, items, onChange }: { name: string; label: string; items: string[]; onChange: (items: string[]) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-sm font-semibold">{label}</p>
      <ul className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {items.map((id, index) => (
          <li key={index}>
            <img src={thumbnail(id)} alt="" className="aspect-[3/2] w-full rounded-md border border-line object-cover" />
            <RowControls index={index} count={items.length} what="foto" onMove={(to) => onChange(move(items, index, to))} onRemove={() => onChange(items.toSpliced(index, 1))} />
            <FieldError name={`${name}.${index}`} />
          </li>
        ))}
      </ul>
      <Button name={name} onClick={() => setIsOpen(true)}>
        <ImagePlus size={16} aria-hidden /> {sq.actions.add} foto
      </Button>
      <FieldError name={name} />
      {isOpen && (
        <MediaPicker
          onClose={() => setIsOpen(false)}
          onPick={(id) => {
            onChange([...items, id]);
            setIsOpen(false);
          }}
        />
      )}
    </div>
  );
}
