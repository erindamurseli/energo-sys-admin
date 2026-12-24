import { ExternalLink } from 'lucide-react';
import { useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router';
import { isPageSlug, pageSchemas, sectionKeys, type PageInput, type PageSlug, type SectionContent, type SectionKey } from '../../shared/pages.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { TextField } from '../components/fields.tsx';
import { FormLayout } from '../components/FormLayout.tsx';
import { PhotoField } from '../components/MediaPicker.tsx';
import { LinkSuggestions, SectionCard } from '../components/pageSections.tsx';
import { SeoFields } from '../components/SeoFields.tsx';
import { Button, LoadError, Loading, Panel, StatusBadge } from '../components/ui.tsx';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import type { PageSummary, ServiceSummary } from '../lib/types.ts';
import { useForm } from '../lib/useForm.ts';
import { NotFound } from './Notices.tsx';

type SavedPage = PageInput & PageSummary & { version: number };

const fieldsOf = ({ title, heroId, sections, seoTitle, seoDescription }: SavedPage): PageInput => ({ title, heroId, sections, seoTitle, seoDescription });

/** A row counts as empty when nothing was typed or chosen in it. Its icon and type have a default. */
function isEmpty(value: unknown): boolean {
  if (typeof value === 'string') return !value.trim();
  if (typeof value !== 'object' || value === null) return value === null;
  return Object.entries(value).every(([key, item]) => key === 'icon' || key === 'type' || isEmpty(item));
}
function withoutEmptyRows<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutEmptyRows).filter((item) => !isEmpty(item)) as T;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutEmptyRows(item)])) as T;
}

/** Detail pages reuse parts of their main page. */
const alsoShownOn: Partial<Record<PageSlug, string>> = {
  sherbimet: 'Titulli i faqes është edhe titulli i madh (H1) në ballinë. Fotoja e ballinës, kutia e pyetjeve dhe banderola e kontaktit shfaqen edhe te faqja e çdo shërbimi.',
  projektet: 'Fotoja e ballinës dhe banderola e kontaktit shfaqen edhe te faqja e çdo projekti.',
  blog: 'Fotoja e ballinës dhe banderola e kontaktit shfaqen edhe te çdo artikull dhe kategori.',
};

function Form({ slug, saved, services, onDiscarded }: { slug: PageSlug; saved: SavedPage; services: ServiceSummary[]; onDiscarded: (page: SavedPage) => void }) {
  const { siteUrl } = useOutletContext<{ siteUrl: string }>();
  const { notify, confirm } = useFeedback();
  const [stored, setStored] = useState(saved);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const version = useRef(saved.version);
  const form = useForm<PageInput, 'draft' | 'publish'>({
    initial: fieldsOf(saved),
    schema: pageSchemas[slug],
    clean: withoutEmptyRows,
    defaultIntent: 'draft',
    message: (intent) => (intent === 'publish' ? 'U publikua.' : 'U ruajt si draft.'),
    send: async (value, _before, intent) => {
      const result = await api<SavedPage>('PUT', `/pages/${slug}`, { ...value, version: version.current, publish: intent === 'publish' });
      version.current = result.version;
      setStored(result);
      return fieldsOf(result);
    },
  });
  const { value: page, change, isSaving, isDirty } = form;
  const setSection = <Key extends SectionKey>(key: Key, value: SectionContent[Key]) => change({ sections: { ...page.sections, [key]: value } });
  const slides = page.sections.hero?.slides;
  const isDraft = stored.status === 'draft';

  async function discard() {
    const isSure = await confirm({
      title: 'Të hidhet drafti?',
      text: 'Ndryshimet e papublikuara humbasin dhe editori kthehet te versioni që shohin vizitorët.',
      confirm: 'Hidh draftin',
    });
    if (!isSure) return;
    setIsDiscarding(true);
    try {
      const result = await api<SavedPage>('POST', `/pages/${slug}/discard`, { version: version.current });
      notify('Drafti u hodh.');
      onDiscarded(result);
    } catch (error) {
      notify(messageOf(error), 'error');
      setIsDiscarding(false);
    }
  }

  const saveButtons = (
    <>
      <Button variant="primary" disabled={isSaving || isDiscarding} onClick={() => form.save('publish')}>{isSaving ? 'Duke u ruajtur…' : 'Publiko'}</Button>
      <Button disabled={isSaving || isDiscarding} onClick={() => form.save('draft')}>Ruaj ndryshimet</Button>
    </>
  );
  return (
    <FormLayout
      form={form}
      saveButtons={saveButtons}
      savePanel={
        <Panel title="Publikimi">
          <dl className="space-y-2 px-5 py-4 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Statusi</dt><dd><StatusBadge status={stored.status} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Ruajtur</dt><dd>{formatDateTime(stored.updatedAt)}</dd></div>
          </dl>
          <p role="status" className={`px-5 text-sm ${isDirty ? 'font-semibold text-warning' : 'text-muted'}`}>
            {isDirty ? 'Keni ndryshime të paruajtura.' : isDraft ? 'Drafti është ruajtur. Vizitorët shohin ende versionin e fundit të publikuar.' : 'Gjithçka është e publikuar.'}
          </p>
          <div className="grid gap-2 px-5 pt-3 pb-4">
            <div className="grid gap-2 max-lg:hidden">{saveButtons}</div>
            <p className="text-sm text-muted">“Ruaj ndryshimet” i mban si draft, pa i shfaqur në faqe.</p>
          </div>
          <div className="flex flex-wrap justify-between gap-3 border-t border-line px-5 py-3 text-sm font-semibold">
            <a href={siteUrl + stored.path} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-2 text-accent hover:underline">
              Shiko <ExternalLink size={14} aria-hidden />
            </a>
            {isDraft && <button type="button" disabled={isSaving || isDiscarding} className="tap text-danger hover:underline" onClick={discard}>Hidh draftin</button>}
          </div>
        </Panel>
      }
      side={
        <>
          <Panel title="Fotoja e ballinës / Hero">
            <div className="space-y-5 p-5">
              {slides ? (
                slides.map((slide, index) => (
                  <PhotoField key={index} name={`hero-${index}`} label={`Pamja ${index + 1}`} value={slide.photo || null} onChange={(id) => setSection('hero', { ...page.sections.hero!, slides: slides.with(index, { ...slide, photo: id ?? '' }) })} />
                ))
              ) : (
                <>
                  <PhotoField name="heroId" label="Fotoja e ballinës" hideLabel value={page.heroId} onChange={(heroId) => change({ heroId })} />
                  <p className="text-sm text-muted">Një figurë pa sfond (PNG) qëndron mbi ballinë. Një foto e zakonshme mbush anën e djathtë.</p>
                </>
              )}
            </div>
          </Panel>
          <SeoFields title={page.seoTitle} description={page.seoDescription} onChange={change} />
        </>
      }
    >
      <LinkSuggestions services={services} />
      <Panel>
        <div className="space-y-3 p-5">
          <TextField name="title" label="Titulli i faqes" value={page.title} max={80} onChange={(title) => change({ title })} hint={<span className="break-all">{siteUrl + stored.path}</span>} className="[&_input]:min-h-12 [&_input]:font-heading [&_input]:text-xl [&_input]:font-bold" />
          {slug === 'home' && <p className="text-sm text-muted">Ky titull shfaqet vetëm në panel. Titulli i madh në faqe është te pamja e parë e heros.</p>}
          {alsoShownOn[slug] && <p className="text-sm text-muted">{alsoShownOn[slug]}</p>}
        </div>
      </Panel>
      {sectionKeys(slug).map((key, index) => {
        const value = page.sections[key];
        return value && <SectionCard key={key} section={key} value={value} startsOpen={index === 0} onChange={(next) => setSection(key, next)} />;
      })}
    </FormLayout>
  );
}

function Loader({ slug }: { slug: PageSlug }) {
  const page = useLoad<SavedPage>(`/pages/${slug}`);
  const services = useLoad<ServiceSummary[]>('/services');
  const [discarded, setDiscarded] = useState<SavedPage>();
  const failed = [page, services].find((request) => request.error);
  if (failed) return <LoadError message={failed.error!} onRetry={failed.reload} />;
  if (!page.data || !services.data) return <Loading />;
  const saved = discarded ?? page.data;
  return <Form key={saved.version} slug={slug} saved={saved} services={services.data} onDiscarded={setDiscarded} />;
}

export function PageEdit() {
  const { slug = '' } = useParams();
  return isPageSlug(slug) ? <Loader key={slug} slug={slug} /> : <NotFound />;
}
