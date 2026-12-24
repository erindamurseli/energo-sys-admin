import { Heading2, Heading3, Images, Lightbulb, List, Pilcrow, Plus, Table2, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { TextBlock } from '../../shared/pages.ts';
import type { ArticleBlock } from '../../shared/schemas.ts';
import { FieldError, move, Repeater, RowControls, TextField, TextList } from './fields.tsx';
import { PhotoListField } from './MediaPicker.tsx';

interface Kind<Block> {
  label: string;
  icon: LucideIcon;
  empty: Block;
}

function KindButtons<Block extends { type: string }>({ kinds, onAdd }: { kinds: Kind<Block>[]; onAdd: (block: Block) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map(({ label, icon: Icon, empty }) => (
        <button key={empty.type} type="button" onClick={() => onAdd(empty)} className="inline-flex min-h-9 max-lg:min-h-11 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm font-semibold transition-colors hover:border-accent hover:text-accent">
          <Icon size={15} aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}

/** Offers only blocks that the site can display, so a text cannot break its design. */
function BlockList<Block extends { type: string }>({ name, kinds, blocks, onChange, children }: {
  name: string;
  kinds: Kind<Block>[];
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  children: (block: Block, path: string, change: (block: Block) => void) => ReactNode;
}) {
  const [insertAfter, setInsertAfter] = useState<number | null>(null);
  return (
    <div>
      <ol>
        {blocks.map((block, index) => {
          const { label, icon: Icon } = kinds.find((kind) => kind.empty.type === block.type)!;
          return (
            <li key={index} className="border-b border-line px-5 py-3 max-sm:px-4">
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
                    className="inline-flex size-9 max-lg:size-11 items-center justify-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <Plus size={17} aria-hidden />
                  </button>
                  <RowControls index={index} count={blocks.length} what="blloku" onMove={(to) => onChange(move(blocks, index, to))} onRemove={() => onChange(blocks.toSpliced(index, 1))} />
                </div>
              </div>
              {children(block, `${name}.${index}`, (next) => onChange(blocks.with(index, next)))}
              {insertAfter === index && (
                <div className="mt-3 rounded-md bg-canvas p-3">
                  <KindButtons
                    kinds={kinds}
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
        <KindButtons kinds={kinds} onAdd={(added) => onChange([...blocks, added])} />
      </div>
    </div>
  );
}

const headingStyle = '[&_input]:font-heading [&_input]:text-lg [&_input]:font-bold';

const articleKinds: Kind<ArticleBlock>[] = [
  { label: 'Paragraf', icon: Pilcrow, empty: { type: 'paragraph', text: '' } },
  { label: 'Titull', icon: Heading2, empty: { type: 'heading', text: '' } },
  { label: 'Listë', icon: List, empty: { type: 'list', items: [''] } },
  { label: 'Këshillë', icon: Lightbulb, empty: { type: 'tip', text: '' } },
  { label: 'Foto', icon: Images, empty: { type: 'photos', photos: [] } },
];

export function BlockEditor({ name, blocks, onChange }: { name: string; blocks: ArticleBlock[]; onChange: (blocks: ArticleBlock[]) => void }) {
  return (
    <BlockList name={name} kinds={articleKinds} blocks={blocks} onChange={onChange}>
      {(block, path, change) => {
        switch (block.type) {
          case 'paragraph':
            return <TextField name={`${path}.text`} label="Paragraf" hideLabel multiline value={block.text} onChange={(text) => change({ ...block, text })} />;
          case 'heading':
            return <TextField name={`${path}.text`} label="Titull" hideLabel value={block.text} onChange={(text) => change({ ...block, text })} className={headingStyle} />;
          case 'tip':
            return <TextField name={`${path}.text`} label="Këshillë" hideLabel multiline rows={2} value={block.text} onChange={(text) => change({ ...block, text })} />;
          case 'list':
            return <TextList name={`${path}.items`} label="Pikat e listës" what="pikë" items={block.items} onChange={(items) => change({ ...block, items })} />;
          case 'photos':
            return <PhotoListField name={`${path}.photos`} label="Fotot" items={block.photos} onChange={(photos) => change({ ...block, photos })} />;
        }
      }}
    </BlockList>
  );
}

const textKinds: Kind<TextBlock>[] = [
  { label: 'Paragraf', icon: Pilcrow, empty: { type: 'paragraph', text: '' } },
  { label: 'Titull', icon: Heading2, empty: { type: 'heading', text: '' } },
  { label: 'Nëntitull', icon: Heading3, empty: { type: 'subheading', text: '' } },
  { label: 'Listë', icon: List, empty: { type: 'list', items: [{ title: '', text: '' }] } },
  { label: 'Tabelë', icon: Table2, empty: { type: 'table', items: [{ label: '', value: '' }] } },
];

/** For long text pages, such as Privatësia. */
export function TextBlockEditor({ name, blocks, onChange }: { name: string; blocks: TextBlock[]; onChange: (blocks: TextBlock[]) => void }) {
  return (
    <BlockList name={name} kinds={textKinds} blocks={blocks} onChange={onChange}>
      {(block, path, change) => {
        switch (block.type) {
          case 'paragraph':
            return <TextField name={`${path}.text`} label="Paragraf" hideLabel multiline value={block.text} onChange={(text) => change({ ...block, text })} />;
          case 'heading':
          case 'subheading':
            return <TextField name={`${path}.text`} label="Titull" hideLabel value={block.text} onChange={(text) => change({ ...block, text })} className={block.type === 'heading' ? headingStyle : '[&_input]:font-semibold'} />;
          case 'list':
            return (
              <Repeater name={`${path}.items`} label="Pikat e listës" what="pikë" items={block.items} empty={{ title: '', text: '' }} onChange={(items) => change({ ...block, items })}>
                {(item, set, row) => (
                  <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <TextField name={`${row}.title`} label="Fjala e theksuar" hideLabel placeholder="Me të zeza" value={item.title} onChange={(title) => set({ ...item, title })} />
                    <TextField name={`${row}.text`} label="Teksti" hideLabel placeholder="Teksti" multiline rows={1} value={item.text} onChange={(text) => set({ ...item, text })} />
                  </div>
                )}
              </Repeater>
            );
          case 'table':
            return (
              <Repeater name={`${path}.items`} label="Rreshtat" what="rresht" items={block.items} empty={{ label: '', value: '' }} onChange={(items) => change({ ...block, items })}>
                {(item, set, row) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <TextField name={`${row}.label`} label="Emri" hideLabel placeholder="Emri" value={item.label} onChange={(label) => set({ ...item, label })} />
                    <TextField name={`${row}.value`} label="Vlera" hideLabel placeholder="Vlera" value={item.value} onChange={(value) => set({ ...item, value })} />
                  </div>
                )}
              </Repeater>
            );
        }
      }}
    </BlockList>
  );
}
