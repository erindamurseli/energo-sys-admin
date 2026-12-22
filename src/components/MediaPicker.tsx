import { ImagePlus, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sq } from '../i18n/sq.ts';
import { fieldErrors, mediaUpdateSchema } from '../../shared/schemas.ts';
import { api, messageOf, RequestError, useLoad } from '../lib/api.ts';
import { thumbnail } from '../lib/format.ts';
import { preparePhoto } from '../lib/photo.ts';
import type { MediaItem } from '../lib/types.ts';
import { Dialog } from './Dialog.tsx';
import { CheckField, ErrorsContext, FieldError, move, RowControls, TextField } from './fields.tsx';
import { SearchBox } from './SearchBox.tsx';
import { Button, LoadError, Loading, Pagination } from './ui.tsx';

/** Details of a photo chosen from the computer. It is resized here, so only small files are sent. */
function UploadForm({ file, action, onUploaded, onCancel }: { file: File; action: string; onUploaded: (item: MediaItem) => void; onCancel: () => void }) {
  const [preview, setPreview] = useState<string>();
  const [alt, setAlt] = useState('');
  const [illustrative, setIllustrative] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSending, setIsSending] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function upload() {
    const checked = mediaUpdateSchema.safeParse({ alt, illustrative });
    if (!checked.success) return setErrors(fieldErrors(checked.error));
    setErrors({});
    setIsSending(true);
    try {
      onUploaded(await api<MediaItem>('POST', '/media', { ...(await preparePhoto(file)), ...checked.data }));
    } catch (error) {
      setErrors({ file: messageOf(error), ...(error instanceof RequestError ? error.fields : {}) });
      setIsSending(false);
    }
  }

  return (
    <ErrorsContext value={errors}>
      <div className="grid gap-5 border-b border-line bg-canvas p-5 md:grid-cols-[16rem_minmax(0,1fr)]">
        <div>
          <img src={preview} alt="" className="aspect-[3/2] w-full rounded-md border border-line bg-white object-contain" />
          <p className="mt-2 text-sm wrap-anywhere text-muted">{file.name}</p>
          <FieldError name="file" />
        </div>
        <div className="space-y-4">
          <TextField name="alt" label="Përshkrimi i fotos" max={200} value={alt} onChange={setAlt} hint="Çfarë shihet në foto. E lexojnë Google dhe personat që nuk shohin." />
          <CheckField label="Foto ilustruese" hint="Shënojeni kur fotoja nuk është nga puna juaj." checked={illustrative} onChange={setIllustrative} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" disabled={isSending} onClick={upload}>{isSending ? 'Duke u ruajtur…' : action}</Button>
            <Button disabled={isSending} onClick={onCancel}>{sq.actions.cancel}</Button>
          </div>
        </div>
      </div>
    </ErrorsContext>
  );
}

/** Search, upload and grid, shared by the picker and the Media page. */
export function MediaBrowser({ onSelect, onUploaded, uploadAction, version = 0 }: { onSelect: (item: MediaItem) => void; onUploaded: (item: MediaItem) => void; /** Label of the button that saves a new photo. */ uploadAction: string; /** Change it to load the list again. */ version?: number }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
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
        <Button variant="primary" onClick={() => fileInput.current?.click()}>
          <Upload size={16} aria-hidden /> Ngarko nga kompjuteri
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            if (chosen) setFile(chosen);
            // Lets the same file be chosen again.
            event.target.value = '';
          }}
        />
      </div>
      {file && (
        <UploadForm
          key={`${file.name}-${file.lastModified}-${file.size}`}
          file={file}
          action={uploadAction}
          onCancel={() => setFile(null)}
          onUploaded={(item) => {
            setFile(null);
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
      {/* A steady height: the upload button must not move while the photos load. */}
      <div className="min-h-[80dvh]">
        <MediaBrowser uploadAction="Përdor këtë foto" onSelect={(item) => onPick(item.id)} onUploaded={(item) => onPick(item.id)} />
      </div>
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
