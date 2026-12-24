import { Pencil, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { categorySchema, fieldErrors, tagSchema } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { ErrorsContext, TextField } from '../components/fields.tsx';
import { Button, IconButton, LoadError, Loading, Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, RequestError, useLoad } from '../lib/api.ts';
import { slugify } from '../lib/format.ts';

type Kind = 'project' | 'blog' | 'tags';
interface Row {
  id: number;
  slug: string;
  name: string;
  description?: string;
  count: number;
}
const blank = { name: '', slug: '', description: '' };

/** Categories and tags: a small form beside the list, as in WordPress. */
export function Taxonomy({ kind }: { kind: Kind }) {
  const isTag = kind === 'tags';
  const path = isTag ? '/tags' : '/categories';
  const { data, error, reload } = useLoad<Row[]>(isTag ? path : `${path}?type=${kind}`);
  const { notify, confirm } = useFeedback();
  const formTop = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState(blank);
  const [hasOwnSlug, setHasOwnSlug] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  function open(row: Row | null) {
    setEditing(row);
    setForm(row ? { name: row.name, slug: row.slug, description: row.description ?? '' } : blank);
    setHasOwnSlug(row !== null);
    setErrors({});
    // On small screens the form is above the list, often out of view.
    if (row) formTop.current?.scrollIntoView({ block: 'nearest' });
  }

  async function save() {
    const { name, slug, description } = form;
    const input = isTag ? { name, slug } : { type: kind, name, slug, description };
    const checked = (isTag ? tagSchema : categorySchema).safeParse(input);
    if (!checked.success) return setErrors(fieldErrors(checked.error));
    setIsSaving(true);
    try {
      if (editing) await api('PUT', `${path}/${editing.id}`, isTag ? { name } : { name, description });
      else await api('POST', path, input);
      notify('U ruajt.');
      open(null);
      reload();
    } catch (problem) {
      setErrors(problem instanceof RequestError ? problem.fields : {});
      notify(messageOf(problem), 'error');
    }
    setIsSaving(false);
  }

  async function remove(row: Row) {
    if (!(await confirm({ title: `Të fshihet “${row.name}”?`, text: 'Fshirja nuk mund të kthehet.', confirm: sq.actions.delete }))) return;
    try {
      await api('DELETE', `${path}/${row.id}`);
      notify('U fshi.');
      if (editing?.id === row.id) open(null);
    } catch (problem) {
      notify(messageOf(problem), 'error');
    }
    reload();
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div ref={formTop}>
        <Panel title={editing ? 'Ndrysho' : isTag ? 'Shto etiketë' : 'Shto kategori'}>
          <ErrorsContext value={errors}>
            <form
              className="space-y-4 p-5"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <TextField name="name" label="Emri" value={form.name} onChange={(name) => setForm({ ...form, name, slug: hasOwnSlug ? form.slug : slugify(name) })} />
              <TextField
                name="slug"
                label="Adresa (slug)"
                value={form.slug}
                disabled={editing !== null}
                hint={editing ? 'Nuk ndryshohet pas krijimit.' : undefined}
                onChange={(slug) => {
                  setHasOwnSlug(true);
                  setForm({ ...form, slug });
                }}
              />
              {!isTag && <TextField name="description" label="Përshkrimi" multiline max={170} value={form.description} onChange={(description) => setForm({ ...form, description })} hint={kind === 'blog' ? 'Shfaqet në Google për faqen e kategorisë.' : 'Opsional.'} />}
              <div className="flex gap-3">
                <Button type="submit" variant="primary" disabled={isSaving}>{sq.actions.save}</Button>
                {editing && <Button onClick={() => open(null)}>{sq.actions.cancel}</Button>}
              </div>
            </form>
          </ErrorsContext>
        </Panel>
      </div>
      <div className="space-y-4">
        {error && <LoadError message={error} onRetry={reload} />}
        <Panel>
          {!data && !error && <Loading />}
          {data?.length === 0 && <p className="px-5 py-10 text-center text-muted">{isTag ? 'Ende nuk ka etiketa.' : 'Ende nuk ka kategori.'}</p>}
          {data && data.length > 0 && (
            <table className="w-full text-left">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold max-sm:px-3">Emri</th>
                  <th scope="col" className="px-3 py-3 font-semibold max-sm:hidden">Adresa</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Përdorime</th>
                  <th scope="col" className="px-5 py-3 max-sm:px-1"><span className="sr-only">Veprime</span></th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-2 font-semibold wrap-anywhere max-sm:px-3">{row.name}</td>
                    <td className="px-3 py-2 text-sm text-muted max-sm:hidden">{row.slug}</td>
                    <td className="px-3 py-2 tabular-nums">{row.count}</td>
                    <td className="px-5 py-2 text-right whitespace-nowrap max-sm:px-1">
                      <IconButton icon={Pencil} label={`${sq.actions.edit}: ${row.name}`} onClick={() => open(row)} />
                      <IconButton icon={Trash2} label={row.count ? `${row.name} përdoret dhe nuk fshihet` : `${sq.actions.delete}: ${row.name}`} disabled={row.count > 0} onClick={() => remove(row)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <p className="text-sm text-muted">Fshihen vetëm ato që nuk përdoren askund, as në draft apo kosh.</p>
      </div>
    </div>
  );
}
