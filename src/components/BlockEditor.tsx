import { Heading2, Images, Lightbulb, List, Pilcrow, Plus, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ArticleBlock } from '../../shared/schemas.ts';
import { FieldError, move, RowControls, TextField, TextList } from './fields.tsx';
import { PhotoListField } from './MediaPicker.tsx';

const kinds: { type: ArticleBlock['type']; label: string; icon: LucideIcon; empty: ArticleBlock }[] = [
  { type: 'paragraph', label: 'Paragraf', icon: Pilcrow, empty: { type: 'paragraph', text: '' } },
  { type: 'heading', label: 'Titull', icon: Heading2, empty: { type: 'heading', text: '' } },
  { type: 'list', label: 'Listë', icon: List, empty: { type: 'list', items: [''] } },
  { type: 'tip', label: 'Këshillë', icon: Lightbulb, empty: { type: 'tip', text: '' } },
  { type: 'photos', label: 'Foto', icon: Images, empty: { type: 'photos', photos: [] } },
];

function KindButtons({ onAdd }: { onAdd: (block: ArticleBlock) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map(({ type, label, icon: Icon, empty }) => (
        <button key={type} type="button" onClick={() => onAdd(empty)} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm font-semibold transition-colors hover:border-accent hover:text-accent">
          <Icon size={15} aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}

function BlockFields({ block, path, onChange }: { block: ArticleBlock; path: string; onChange: (block: ArticleBlock) => void }) {
  switch (block.type) {
    case 'paragraph':
      return <TextField name={`${path}.text`} label="Paragraf" hideLabel multiline value={block.text} onChange={(text) => onChange({ ...block, text })} />;
    case 'heading':
      return <TextField name={`${path}.text`} label="Titull" hideLabel value={block.text} onChange={(text) => onChange({ ...block, text })} className="[&_input]:font-heading [&_input]:text-lg [&_input]:font-bold" />;
    case 'tip':
      return <TextField name={`${path}.text`} label="Këshillë" hideLabel multiline rows={2} value={block.text} onChange={(text) => onChange({ ...block, text })} />;
    case 'list':
      return <TextList name={`${path}.items`} label="Pikat e listës" what="pikë" items={block.items} onChange={(items) => onChange({ ...block, items })} />;
    case 'photos':
      return <PhotoListField name={`${path}.photos`} label="Fotot" items={block.photos} onChange={(photos) => onChange({ ...block, photos })} />;
  }
}

/** The same five blocks the site can display, so an article cannot break its design. */
export function BlockEditor({ name, blocks, onChange }: { name: string; blocks: ArticleBlock[]; onChange: (blocks: ArticleBlock[]) => void }) {
  const [insertAfter, setInsertAfter] = useState<number | null>(null);
  return (
    <div>
      <ol>
        {blocks.map((block, index) => {
          const { label, icon: Icon } = kinds.find((kind) => kind.type === block.type)!;
          return (
            <li key={index} className="border-b border-line px-5 py-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted">
                  <Icon size={15} aria-hidden /> {label}
                </span>
                <div className="flex">
                  <button
                    type="button"
                    aria-label={`Shto bllok pas bllokut ${index + 1}`}
                    title="Shto bllok këtu poshtë"
                    aria-expanded={insertAfter === index}
                    onClick={() => setInsertAfter(insertAfter === index ? null : index)}
                    className="inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <Plus size={17} aria-hidden />
                  </button>
                  <RowControls index={index} count={blocks.length} what="blloku" onMove={(to) => onChange(move(blocks, index, to))} onRemove={() => onChange(blocks.toSpliced(index, 1))} />
                </div>
              </div>
              <BlockFields block={block} path={`${name}.${index}`} onChange={(next) => onChange(blocks.with(index, next))} />
              {insertAfter === index && (
                <div className="mt-3 rounded-md bg-canvas p-3">
                  <KindButtons
                    onAdd={(added) => {
                      onChange(blocks.toSpliced(index + 1, 0, added));
                      setInsertAfter(null);
                    }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="px-5 py-4">
        <FieldError name={name} />
        <p className="mb-2 text-sm font-semibold">Shto në fund</p>
        <KindButtons onAdd={(added) => onChange([...blocks, added])} />
      </div>
    </div>
  );
}
