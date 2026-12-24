import { useState } from 'react';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { slugify } from '../lib/format.ts';
import type { Tag } from '../lib/types.ts';
import { useFeedback } from './Feedback.tsx';
import { FieldError, inputClass } from './fields.tsx';
import { Button } from './ui.tsx';

export function TagSelector({ selected, onChange }: { selected: number[]; onChange: (ids: number[]) => void }) {
  const { data: tags = [], error, reload } = useLoad<Tag[]>('/tags');
  const { notify } = useFeedback();
  const [name, setName] = useState('');

  async function add() {
    const slug = slugify(name);
    if (!slug) return;
    const existing = tags.find((tag) => tag.slug === slug);
    try {
      const { id } = existing ?? (await api<Tag>('POST', '/tags', { name, slug }));
      if (!existing) reload();
      if (!selected.includes(id)) onChange([...selected, id]);
      setName('');
    } catch (problem) {
      notify(messageOf(problem), 'error');
    }
  }

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Etiketat</legend>
      {error && <p className="text-sm text-danger">{error}</p>}
      <ul className="mb-3 max-h-48 space-y-1 overflow-y-auto">
        {tags.map((tag) => (
          <li key={tag.id}>
            <label className="flex min-h-7 max-lg:min-h-11 items-center gap-3">
              <input type="checkbox" className="size-4 max-lg:size-5 accent-accent" checked={selected.includes(tag.id)} onChange={(event) => onChange(event.target.checked ? [...selected, tag.id] : selected.filter((id) => id !== tag.id))} />
              {tag.name}
            </label>
          </li>
        ))}
      </ul>
      <FieldError name="tagIds" />
      <div className="flex gap-2">
        <input
          aria-label="Etiketë e re"
          placeholder="Etiketë e re"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && void add()}
          className={`${inputClass(false)} min-w-0`}
        />
        <Button onClick={add}>Shto</Button>
      </div>
      <p className="mt-2 text-sm text-muted">Ruhen me artikullin, por faqja nuk i shfaq ende.</p>
    </fieldset>
  );
}
