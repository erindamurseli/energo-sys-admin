import { ExternalLink } from 'lucide-react';
import { useRef } from 'react';
import { useOutletContext, useParams } from 'react-router';
import { serviceSchema, type ServiceInput } from '../../shared/schemas.ts';
import { Repeater, TextField, TextList, TitleTextFields } from '../components/fields.tsx';
import { FormLayout } from '../components/FormLayout.tsx';
import { IconField } from '../components/IconField.tsx';
import { PhotoField } from '../components/MediaPicker.tsx';
import { SeoFields } from '../components/SeoFields.tsx';
import { LoadError, Loading, Panel } from '../components/ui.tsx';
import { api, useLoad } from '../lib/api.ts';
import { servicePath } from '../lib/format.ts';
import { useForm } from '../lib/useForm.ts';

type SavedService = ServiceInput & { slug: string; parentSlug: string | null; version: number; updatedAt: string };

const filled = (items: string[]) => items.filter((item) => item.trim());
const hasText = (item: { title: string; text: string }) => Boolean(item.title.trim() || item.text.trim());
const clean = (service: ServiceInput): ServiceInput => ({
  ...service,
  items: filled(service.items),
  page: {
    ...service.page,
    overview: filled(service.page.overview),
    signs: filled(service.page.signs),
    scope: service.page.scope.filter(hasText),
    highlights: service.page.highlights.filter((item) => hasText(item) || item.photo),
    steps: service.page.steps.filter(hasText),
    properties: service.page.properties.filter(hasText),
    faqs: service.page.faqs.filter((faq) => faq.question.trim() || faq.answer.trim()),
  },
});

const fieldsOf = ({ slug: _slug, parentSlug: _parentSlug, version: _version, updatedAt: _updatedAt, ...fields }: SavedService): ServiceInput => fields;

function Form({ saved }: { saved: SavedService }) {
  const { siteUrl } = useOutletContext<{ siteUrl: string }>();
  const version = useRef(saved.version);
  const form = useForm<ServiceInput>({
    initial: fieldsOf(saved),
    schema: serviceSchema,
    clean,
    send: async (value) => {
      const result = await api<SavedService>('PUT', `/services/${saved.slug}`, { ...value, version: version.current });
      version.current = result.version;
      return fieldsOf(result);
    },
  });
  const { value: service, change } = form;
  const { page } = service;
  const changePage = (changes: Partial<ServiceInput['page']>) => change({ page: { ...page, ...changes } });
  const address = `${siteUrl}${servicePath(saved)}`;

  return (
    <FormLayout
      form={form}
      saveExtra={
        <a href={address} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
          Shiko faqen e shërbimit <ExternalLink size={14} aria-hidden />
        </a>
      }
      side={
        <>
          <Panel title="Fotoja kryesore">
            <div className="p-5">
              <PhotoField name="photoId" label="Fotoja kryesore" hideLabel value={service.photoId || null} onChange={(id) => change({ photoId: id ?? '' })} />
            </div>
          </Panel>
          <Panel title="Ikona">
            <div className="p-5">
              <IconField name="icon" value={service.icon} onChange={(icon) => change({ icon })} />
            </div>
          </Panel>
        </>
      }
    >
      <Panel title="Menyja dhe kartela">
        <div className="space-y-5 p-5">
          {saved.parentSlug && <p className="rounded-md bg-canvas p-3 text-sm text-muted">Kjo faqe shfaqet si link i vogël nën shërbimet kryesore. Rreshti në meny, etiketa, përshkrimi dhe ikona ruhen, por nuk shfaqen në faqe.</p>}
          <TextField name="title" label="Emri i shërbimit" max={120} value={service.title} onChange={(title) => change({ title })} hint={<span className="break-all">{address}</span>} />
          <TextField name="menuText" label="Rreshti në meny" max={80} value={service.menuText} onChange={(menuText) => change({ menuText })} hint="Shfaqet nën emrin, te menyja “Shërbimet”." />
          <TextField name="label" label="Etiketa e shkurtër" max={40} value={service.label} onChange={(label) => change({ label })} hint="Një fjalë, p.sh. “Projektim”." />
          <TextField name="description" label="Përshkrimi në kartelë" multiline rows={2} max={300} value={service.description} onChange={(description) => change({ description })} />
          <TextList name="items" label="Pikat në kartelë (deri në 6)" what="pikë" items={service.items} onChange={(items) => change({ items })} />
        </div>
      </Panel>
      <Panel title="Hyrja e faqes">
        <div className="space-y-6 p-5">
          <TextField name="page.overviewTitle" label="Titulli" max={160} value={page.overviewTitle} onChange={(overviewTitle) => changePage({ overviewTitle })} />
          <TextField name="page.lead" label="Fjalia hyrëse" multiline max={600} value={page.lead} onChange={(lead) => changePage({ lead })} />
          <TextList name="page.overview" label="Teksti" what="paragraf" rows={3} items={page.overview} onChange={(overview) => changePage({ overview })} />
          <TextList name="page.signs" label="Kur ju duhet ky shërbim" what="pikë" items={page.signs} onChange={(signs) => changePage({ signs })} />
        </div>
      </Panel>
      <Panel title="Çfarë përfshin">
        <div className="space-y-6 p-5">
          <TextField name="page.scopeTitle" label="Titulli" max={160} value={page.scopeTitle} onChange={(scopeTitle) => changePage({ scopeTitle })} />
          <Repeater name="page.scope" label="Punët e përfshira" what="punë" items={page.scope} empty={{ title: '', text: '' }} onChange={(scope) => changePage({ scope })}>
            {(item, set, path) => <TitleTextFields path={path} value={item} onChange={(next) => set({ ...item, ...next })} />}
          </Repeater>
        </div>
      </Panel>
      <Panel title="Pikat e theksuara">
        <div className="p-5">
          <Repeater name="page.highlights" label="Me ikonë dhe foto (deri në 6)" what="pikë të theksuar" items={page.highlights} empty={{ icon: 'check' as const, title: '', text: '', photo: '' }} onChange={(highlights) => changePage({ highlights })}>
            {(item, set, path) => (
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
                <div className="space-y-2">
                  <IconField name={`${path}.icon`} value={item.icon} onChange={(icon) => set({ ...item, icon })} />
                  <TitleTextFields path={path} value={item} onChange={(next) => set({ ...item, ...next })} />
                </div>
                <PhotoField name={`${path}.photo`} label="Fotoja" hideLabel value={item.photo || null} onChange={(photo) => set({ ...item, photo: photo ?? '' })} />
              </div>
            )}
          </Repeater>
        </div>
      </Panel>
      <Panel title="Hapat e punës">
        <div className="p-5">
          <Repeater name="page.steps" label="Hapat, sipas radhës" what="hap" items={page.steps} empty={{ title: '', text: '' }} onChange={(steps) => changePage({ steps })}>
            {(item, set, path) => <TitleTextFields path={path} value={item} onChange={(next) => set({ ...item, ...next })} />}
          </Repeater>
        </div>
      </Panel>
      <Panel title="Llojet e objekteve">
        <div className="space-y-6 p-5">
          <TextField name="page.propertiesTitle" label="Titulli" max={160} value={page.propertiesTitle} onChange={(propertiesTitle) => changePage({ propertiesTitle })} />
          <Repeater name="page.properties" label="Objektet" what="objekt" items={page.properties} empty={{ icon: 'building' as const, title: '', text: '' }} onChange={(properties) => changePage({ properties })}>
            {(item, set, path) => (
              <div className="space-y-2">
                <IconField name={`${path}.icon`} value={item.icon} onChange={(icon) => set({ ...item, icon })} />
                <TitleTextFields path={path} value={item} onChange={(next) => set({ ...item, ...next })} />
              </div>
            )}
          </Repeater>
        </div>
      </Panel>
      <Panel title="Pyetjet e shpeshta">
        <div className="p-5">
          <Repeater name="page.faqs" label="Pyetjet dhe përgjigjet" what="pyetje" items={page.faqs} empty={{ question: '', answer: '' }} onChange={(faqs) => changePage({ faqs })}>
            {(item, set, path) => (
              <div className="space-y-2">
                <TextField name={`${path}.question`} label="Pyetja" hideLabel placeholder="Pyetja" value={item.question} onChange={(question) => set({ ...item, question })} />
                <TextField name={`${path}.answer`} label="Përgjigjja" hideLabel placeholder="Përgjigjja" multiline value={item.answer} onChange={(answer) => set({ ...item, answer })} />
              </div>
            )}
          </Repeater>
        </div>
      </Panel>
      <SeoFields title={service.seoTitle} description={service.seoDescription} onChange={change} />
    </FormLayout>
  );
}

export function ServiceEdit() {
  const { slug } = useParams();
  const { data, error, isLoading, reload } = useLoad<SavedService>(`/services/${slug}`);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || isLoading) return <Loading />;
  return <Form key={slug} saved={data} />;
}
