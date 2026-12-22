import { ImagePlus, Info } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { sq } from '../i18n/sq.ts';
import { useLoad } from '../lib/api.ts';
import { thumbnail } from '../lib/format.ts';
import type { MediaItem } from '../lib/types.ts';
import { Dialog } from './Dialog.tsx';
import { FieldError, move, RowControls } from './fields.tsx';
import { SearchBox } from './SearchBox.tsx';
import { Button, LoadError, Loading, Pagination } from './ui.tsx';

/** Search and grid, shared by the picker and the Media page. */
export function MediaBrowser({ onSelect, version = 0 }: { onSelect: (item: MediaItem) => void; /** Change it to load the list again. */ version?: number }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useLoad<{ items: MediaItem[]; total: number; pageSize: number }>(`/media?${new URLSearchParams({ search, page: String(page) })}`);
  useEffect(() => {
    if (version) reload();
  }, [version, reload]);
  const searchFor = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <SearchBox label="Kërko foto" value={search} onChange={searchFor} />
      </div>
      <p className="flex gap-2 border-b border-line bg-canvas px-5 py-3 text-sm text-muted">
        <Info size={16} aria-hidden className="mt-0.5 shrink-0" />
        {sq.mediaReadOnly}
      </p>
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
      <MediaBrowser onSelect={(item) => onPick(item.id)} />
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
