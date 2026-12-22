import { projectSchema, type ProjectInput } from '../../shared/schemas.ts';
import { EditLayout } from '../components/EditLayout.tsx';
import { EditLoader, type EditOptions } from '../components/EditLoader.tsx';
import { CheckField, Repeater, SelectField, TextField, TextList, TitleTextFields } from '../components/fields.tsx';
import { PhotoField, PhotoListField } from '../components/MediaPicker.tsx';
import { SeoFields } from '../components/SeoFields.tsx';
import { Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import type { SavedProject } from '../lib/types.ts';
import { useEditor } from '../lib/useEditor.ts';

const empty: ProjectInput = {
  slug: '', status: 'draft', title: '', categoryId: null, serviceSlug: null, summary: '', isExample: false, client: null,
  location: null, year: null, coverId: null, overview: [''], challenge: { text: [], photo: null },
  solution: { text: [], points: [], photo: null }, steps: [], specs: [], gallery: [], seoTitle: null, seoDescription: null,
};

const filled = (items: string[]) => items.filter((item) => item.trim());
const clean = (project: ProjectInput): ProjectInput => ({
  ...project,
  overview: filled(project.overview),
  challenge: { ...project.challenge, text: filled(project.challenge.text) },
  solution: { ...project.solution, text: filled(project.solution.text), points: filled(project.solution.points) },
  steps: project.steps.filter((step) => step.title.trim() || step.text.trim()),
  specs: project.specs.filter((spec) => spec.label.trim() || spec.value?.trim()),
});

function Form({ saved, options }: { saved: SavedProject | undefined; options: EditOptions }) {
  const editor = useEditor<ProjectInput>({ kind: 'projects', schema: projectSchema, empty, saved, clean });
  const { draft, change } = editor;
  const { challenge, solution } = draft;
  return (
    <EditLayout
      kind="projects"
      editor={editor}
      main={
        <>
          <Panel title="Përmbledhja">
            <div className="space-y-6 p-5">
              <TextField name="summary" label="Përshkrimi i shkurtër" multiline rows={2} max={300} value={draft.summary} onChange={(summary) => change({ summary })} hint="Një ose dy fjali, më mirë 120–155 shkronja." />
              <TextList name="overview" label="Teksti hyrës" what="paragraf" rows={3} items={draft.overview} onChange={(overview) => change({ overview })} />
            </div>
          </Panel>
          <Panel title="Sfida">
            <div className="space-y-6 p-5">
              <TextList name="challenge.text" label="Teksti" what="paragraf" rows={3} items={challenge.text} onChange={(text) => change({ challenge: { ...challenge, text } })} />
              <PhotoField name="challenge.photo" label="Fotoja" value={challenge.photo} onChange={(photo) => change({ challenge: { ...challenge, photo } })} />
            </div>
          </Panel>
          <Panel title="Zgjidhja">
            <div className="space-y-6 p-5">
              <TextList name="solution.text" label="Teksti" what="paragraf" rows={3} items={solution.text} onChange={(text) => change({ solution: { ...solution, text } })} />
              <TextList name="solution.points" label="Pikat kryesore" what="pikë" items={solution.points} onChange={(points) => change({ solution: { ...solution, points } })} />
              <PhotoField name="solution.photo" label="Fotoja" value={solution.photo} onChange={(photo) => change({ solution: { ...solution, photo } })} />
            </div>
          </Panel>
          <Panel title="Hapat e realizimit">
            <div className="p-5">
              <Repeater name="steps" label="Hapat, sipas radhës" what="hap" items={draft.steps} empty={{ title: '', text: '' }} onChange={(steps) => change({ steps })}>
                {(step, set, path) => <TitleTextFields path={path} value={step} onChange={(changes) => set({ ...step, ...changes })} />}
              </Repeater>
            </div>
          </Panel>
          <Panel title="Specifikat teknike">
            <div className="p-5">
              <Repeater name="specs" label={`Vlera bosh shfaqet si “${sq.toConfirm}”`} what="specifikë" items={draft.specs} empty={{ label: '', value: null }} onChange={(specs) => change({ specs })}>
                {(spec, set, path) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <TextField name={`${path}.label`} label="Emri i specifikës" hideLabel placeholder="p.sh. Fuqia e instaluar" value={spec.label} onChange={(label) => set({ ...spec, label })} />
                    <TextField name={`${path}.value`} label="Vlera" hideLabel placeholder={sq.toConfirm} value={spec.value} onChange={(value) => set({ ...spec, value: value || null })} />
                  </div>
                )}
              </Repeater>
            </div>
          </Panel>
          <Panel title="Galeria">
            <div className="p-5">
              <PhotoListField name="gallery" label="Fotot e projektit" items={draft.gallery} onChange={(gallery) => change({ gallery })} />
            </div>
          </Panel>
          <SeoFields title={draft.seoTitle} description={draft.seoDescription} defaults={{ title: draft.title, description: draft.summary }} onChange={change} />
        </>
      }
      side={
        <>
          <Panel title="Fotoja kryesore">
            <div className="p-5">
              <PhotoField name="coverId" label="Fotoja kryesore" hideLabel value={draft.coverId} onChange={(coverId) => change({ coverId })} />
            </div>
          </Panel>
          <Panel title="Kategoria">
            <div className="space-y-4 p-5">
              <SelectField name="categoryId" label="Kategoria" placeholder="Zgjidhni kategorinë" value={String(draft.categoryId ?? '')} onChange={(value) => change({ categoryId: value ? Number(value) : null })} options={options.categories.map(({ id, name }) => ({ value: String(id), label: name }))} />
              <SelectField name="serviceSlug" label="Shërbimi" placeholder="Zgjidhni shërbimin" value={draft.serviceSlug ?? ''} onChange={(value) => change({ serviceSlug: value || null })} options={options.services.map(({ slug, title }) => ({ value: slug, label: title }))} />
            </div>
          </Panel>
          <Panel title="Të dhënat e projektit">
            <div className="space-y-4 p-5">
              <TextField name="client" label="Klienti" placeholder={sq.toConfirm} value={draft.client} onChange={(client) => change({ client: client || null })} hint="Vetëm me lejen e klientit." />
              <TextField name="location" label="Vendi" placeholder={sq.toConfirm} value={draft.location} onChange={(location) => change({ location: location || null })} />
              <TextField name="year" label="Viti" placeholder={sq.toConfirm} value={draft.year} onChange={(year) => change({ year: year || null })} />
              <CheckField label="Projekt shembull" hint="Shfaq njoftimin se nuk është projekt i realizuar." checked={draft.isExample} onChange={(isExample) => change({ isExample })} />
            </div>
          </Panel>
        </>
      }
    />
  );
}

export function ProjectEdit() {
  return <EditLoader<ProjectInput> kind="projects">{(saved, options) => <Form saved={saved} options={options} />}</EditLoader>;
}
