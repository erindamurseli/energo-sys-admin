import { ChevronDown } from 'lucide-react';
import { useContext, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Action, SectionContent, SectionKey } from '../../shared/pages.ts';
import { TextBlockEditor } from './BlockEditor.tsx';
import { ErrorsContext, Repeater, SelectField, TextField, TextList, TitleTextFields } from './fields.tsx';
import { IconField } from './IconField.tsx';
import { PhotoField } from './MediaPicker.tsx';

/** A form for each section of the static pages. They match `PageSections` on the site. */

interface FieldsProps<T> {
  path: string;
  value: T;
  set: (changes: Partial<T>) => void;
}

const LINKS_ID = 'adresat-e-faqes';
/** Suggestions for button addresses. Rendered once per page editor. */
export function LinkSuggestions({ services }: { services: { slug: string; title: string }[] }) {
  const pages = [
    ['/', 'Ballina'], ['/rreth-nesh/', 'Rreth nesh'], ['/sherbimet/', 'Shërbimet'], ['/projektet/', 'Projektet'], ['/blog/', 'Blog'],
    ['/kontakti/', 'Kontakti'], ['/privatesia/', 'Privatësia'], ...services.map(({ slug, title }) => [`/sherbimet/${slug}/`, title]),
  ];
  return <datalist id={LINKS_ID}>{pages.map(([href, label]) => <option key={href} value={href}>{label}</option>)}</datalist>;
}

function ActionFields({ path, label, value, onChange }: { path: string; label: string; value: Action; onChange: (action: Action) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name={`${path}.label`} label="Teksti" max={40} value={value.label} onChange={(text) => onChange({ ...value, label: text })} />
        <TextField name={`${path}.href`} label="Të çon te" list={LINKS_ID} hint="P.sh. /kontakti/ ose https://…" value={value.href} onChange={(href) => onChange({ ...value, href })} />
      </div>
    </fieldset>
  );
}

function HeadingFields({ path, value, set }: FieldsProps<{ tagline: string; title: string }>) {
  return (
    <div className="grid gap-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
      <TextField name={`${path}.tagline`} label="Mbititulli" max={40} value={value.tagline} onChange={(tagline) => set({ tagline })} />
      <TextField name={`${path}.title`} label="Titulli" max={120} value={value.title} onChange={(title) => set({ title })} />
    </div>
  );
}

const Heading = (props: FieldsProps<{ tagline: string; title: string }>) => <HeadingFields {...props} />;
const HeadingAction = ({ path, value, set }: FieldsProps<SectionContent['projects']>) => (
  <>
    <HeadingFields path={path} value={value} set={set} />
    <ActionFields path={`${path}.action`} label="Butoni" value={value.action} onChange={(action) => set({ action })} />
  </>
);
const requiredPhoto = (id: string | null) => id ?? '';

type Editor<T> = { title: string; note?: ReactNode; Fields: (props: FieldsProps<T>) => ReactNode };

export const sectionEditors: { [Key in SectionKey]: Editor<SectionContent[Key]> } = {
  hero: {
    title: 'Hero: pamjet që ndërrohen',
    Fields: ({ path, value, set }) => (
      <>
        <Repeater name={`${path}.slides`} label="Pamjet (deri në 5)" what="pamje" items={value.slides} empty={{ kicker: '', title: '', underlined: '', text: '', photo: '', backdrop: null }} onChange={(slides) => set({ slides })}>
          {(slide, change, row) => (
            <div className="space-y-4 rounded-md border border-line p-4">
              <TextField name={`${row}.kicker`} label="Mbititulli" max={60} value={slide.kicker} onChange={(kicker) => change({ ...slide, kicker })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name={`${row}.title`} label="Titulli, rreshti i parë" max={40} value={slide.title} onChange={(title) => change({ ...slide, title })} />
                <TextField name={`${row}.underlined`} label="Titulli, rreshti i nënvizuar" max={40} value={slide.underlined} onChange={(underlined) => change({ ...slide, underlined })} />
              </div>
              <TextField name={`${row}.text`} label="Nëntitulli" multiline rows={2} max={200} value={slide.text} onChange={(text) => change({ ...slide, text })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <PhotoField name={`${row}.photo`} label="Fotoja" value={slide.photo || null} onChange={(id) => change({ ...slide, photo: requiredPhoto(id) })} />
                <PhotoField name={`${row}.backdrop`} label="Fotoja e zbehtë prapa" value={slide.backdrop} onChange={(backdrop) => change({ ...slide, backdrop })} />
              </div>
              <p className="text-sm text-muted">Një figurë pa sfond (PNG) del para vijave. Një foto e zakonshme mbush anën e djathtë, dhe fotoja e zbehtë nuk shfaqet.</p>
            </div>
          )}
        </Repeater>
        <ActionFields path={`${path}.primary`} label="Butoni kryesor" value={value.primary} onChange={(primary) => set({ primary })} />
        <ActionFields path={`${path}.secondary`} label="Butoni i dytë" value={value.secondary} onChange={(secondary) => set({ secondary })} />
      </>
    ),
  },
  features: {
    title: 'Tri pikat nën hero',
    Fields: ({ path, value, set }) => (
      <Repeater name={`${path}.items`} label="Pikat (deri në 3)" what="pikë" items={value.items} empty={{ icon: 'check' as const, title: '', text: '' }} onChange={(items) => set({ items })}>
        {(item, change, row) => (
          <div className="space-y-2">
            <IconField name={`${row}.icon`} value={item.icon} onChange={(icon) => change({ ...item, icon })} />
            <TitleTextFields path={row} value={item} onChange={(next) => change({ ...item, ...next })} />
          </div>
        )}
      </Repeater>
    ),
  },
  about: {
    title: 'Rreth nesh',
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <TextList name={`${path}.paragraphs`} label="Teksti" what="paragraf" rows={3} items={value.paragraphs} onChange={(paragraphs) => set({ paragraphs })} />
        <TextField name={`${path}.badge`} label="Teksti në kutinë mbi foto" max={60} value={value.badge} onChange={(badge) => set({ badge })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoField name={`${path}.photo`} label="Fotoja e madhe" value={value.photo || null} onChange={(id) => set({ photo: requiredPhoto(id) })} />
          <PhotoField name={`${path}.photoSmall`} label="Fotoja e vogël" value={value.photoSmall || null} onChange={(id) => set({ photoSmall: requiredPhoto(id) })} />
        </div>
        <ActionFields path={`${path}.action`} label="Butoni" value={value.action} onChange={(action) => set({ action })} />
      </>
    ),
  },
  services: {
    title: 'Shërbimet: titulli',
    note: <>Kartelat ndryshohen te <Link to="/sherbimet" className="text-accent hover:underline">Shërbimet</Link>.</>,
    Fields: Heading,
  },
  intro: {
    title: 'Teksti hyrës',
    note: 'Shfaqet nën titullin e shërbimeve, mbi kartela. Kur është bosh, faqja nuk e shfaq.',
    Fields: ({ path, value, set }) => (
      <TextField name={`${path}.text`} label="Teksti" multiline rows={4} max={600} value={value.text} hint="Për link shkruani: [teksti](/kontakti/)" onChange={(text) => set({ text })} />
    ),
  },
  process: {
    title: 'Si punojmë',
    Fields: ({ path, value, set }) => (
      <>
        <Repeater name={`${path}.steps`} label="Hapat, sipas radhës" what="hap" items={value.steps} empty={{ title: '', text: '' }} onChange={(steps) => set({ steps })}>
          {(item, change, row) => <TitleTextFields path={row} value={item} onChange={(next) => change({ ...item, ...next })} />}
        </Repeater>
        <Repeater name={`${path}.places`} label="Shiriti blu: ku punojmë (deri në 6)" what="objekt" items={value.places} empty={{ icon: 'building' as const, label: '' }} onChange={(places) => set({ places })}>
          {(item, change, row) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <IconField name={`${row}.icon`} value={item.icon} onChange={(icon) => change({ ...item, icon })} />
              <TextField name={`${row}.label`} label="Emri" hideLabel placeholder="Emri" value={item.label} onChange={(label) => change({ ...item, label })} />
            </div>
          )}
        </Repeater>
      </>
    ),
  },
  why: {
    title: 'Pse Energo Sys',
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <TextList name={`${path}.paragraphs`} label="Teksti" what="paragraf" rows={3} items={value.paragraphs} onChange={(paragraphs) => set({ paragraphs })} />
        <PhotoField name={`${path}.photo`} label="Fotoja" value={value.photo || null} onChange={(id) => set({ photo: requiredPhoto(id) })} />
        <ActionFields path={`${path}.primary`} label="Butoni kryesor" value={value.primary} onChange={(primary) => set({ primary })} />
        <ActionFields path={`${path}.secondary`} label="Butoni i dytë" value={value.secondary} onChange={(secondary) => set({ secondary })} />
      </>
    ),
  },
  stats: {
    title: 'Shifrat: emërtimet',
    note: <>Numrat ndryshohen te <Link to="/cilesimet" className="text-accent hover:underline">Cilësimet</Link> dhe vlejnë për të gjitha faqet. Numri i shërbimeve llogaritet vetë.</>,
    Fields: ({ path, value, set }) => (
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name={`${path}.services`} label="Numri i shërbimeve" max={40} value={value.services} onChange={(services) => set({ services })} />
        <TextField name={`${path}.years`} label="Vitet e përvojës" max={40} value={value.years} onChange={(years) => set({ years })} />
        <TextField name={`${path}.projects`} label="Projektet" max={40} value={value.projects} onChange={(projects) => set({ projects })} />
        <TextField name={`${path}.clients`} label="Klientët" max={40} value={value.clients} onChange={(clients) => set({ clients })} />
      </div>
    ),
  },
  projects: {
    title: 'Projektet: titulli',
    note: <>Shfaqen gjashtë projektet e para nga <Link to="/projektet" className="text-accent hover:underline">Projektet</Link>.</>,
    Fields: HeadingAction,
  },
  gallery: {
    title: 'Galeria: titulli',
    note: <>Projektet ndryshohen te <Link to="/projektet" className="text-accent hover:underline">Projektet</Link>.</>,
    Fields: HeadingAction,
  },
  team: {
    title: 'Ekipi ynë',
    note: 'Përdorni vetëm portrete të vërteta të ekipit. Pa foto, shfaqet një vizatim.',
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <Repeater name={`${path}.members`} label="Anëtarët" what="anëtar" items={value.members} empty={{ name: '', role: '', photo: null }} onChange={(members) => set({ members })}>
          {(item, change, row) => (
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <div className="space-y-3">
                <TextField name={`${row}.name`} label="Emri" max={80} value={item.name} onChange={(name) => change({ ...item, name })} />
                <TextField name={`${row}.role`} label="Titulli i punës" max={80} value={item.role} onChange={(role) => change({ ...item, role })} />
              </div>
              <PhotoField name={`${row}.photo`} label="Portreti" value={item.photo} onChange={(photo) => change({ ...item, photo })} />
            </div>
          )}
        </Repeater>
      </>
    ),
  },
  offers: {
    title: 'Çfarë përfshin çdo shërbim: titulli',
    note: <>Kartelat ndryshohen te <Link to="/sherbimet" className="text-accent hover:underline">Shërbimet</Link>.</>,
    Fields: Heading,
  },
  reviews: {
    title: 'Vlerësimet e klientëve',
    note: 'Shkruani vetëm vlerësime të vërteta, me lejen e klientit. Kartela pa emër ose pa vlerësim nuk shfaqet në faqe. Seksioni del vetë sapo të publikohet vlerësimi i parë.',
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <Repeater name={`${path}.items`} label="Kartelat (deri në 9)" what="vlerësim" items={value.items} empty={{ name: '', service: '', rating: 5, quote: '' }} onChange={(items) => set({ items })}>
          {(item, change, row) => (
            <div className="space-y-4 rounded-md border border-line p-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]">
                <TextField name={`${row}.name`} label="Emri i klientit" max={80} value={item.name} onChange={(name) => change({ ...item, name })} />
                <TextField name={`${row}.service`} label="Shërbimi" max={80} value={item.service} onChange={(service) => change({ ...item, service })} />
                <SelectField name={`${row}.rating`} label="Yjet" placeholder="Zgjidhni" options={['5', '4', '3', '2', '1'].map((stars) => ({ value: stars, label: stars }))} value={String(item.rating || '')} onChange={(stars) => change({ ...item, rating: Number(stars) })} />
              </div>
              <TextField name={`${row}.quote`} label="Vlerësimi, me fjalët e klientit" multiline rows={3} max={600} value={item.quote} onChange={(quote) => change({ ...item, quote })} />
            </div>
          )}
        </Repeater>
        <ActionFields path={`${path}.action`} label="Butoni" value={value.action} onChange={(action) => set({ action })} />
      </>
    ),
  },
  faq: {
    title: 'Pyetje të shpeshta',
    note: '{emergjenca} zëvendësohet me linjën emergjente nga Cilësimet.',
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <TextField name={`${path}.text`} label="Teksti nën titull" multiline rows={2} max={300} value={value.text} onChange={(text) => set({ text })} />
        <Repeater name={`${path}.items`} label="Pyetjet dhe përgjigjet" what="pyetje" items={value.items} empty={{ question: '', answer: '' }} onChange={(items) => set({ items })}>
          {(item, change, row) => (
            <div className="space-y-2">
              <TextField name={`${row}.question`} label="Pyetja" hideLabel placeholder="Pyetja" value={item.question} onChange={(question) => change({ ...item, question })} />
              <TextField name={`${row}.answer`} label="Përgjigjja" hideLabel placeholder="Përgjigjja" multiline value={item.answer} onChange={(answer) => change({ ...item, answer })} />
            </div>
          )}
        </Repeater>
        <ActionFields path={`${path}.action`} label="Butoni" value={value.action} onChange={(action) => set({ action })} />
      </>
    ),
  },
  blog: {
    title: 'Blogu: titulli',
    note: <>Shfaqen tre artikujt e parë nga <Link to="/blogu" className="text-accent hover:underline">Blogu</Link>.</>,
    Fields: HeadingAction,
  },
  listing: {
    title: 'Lista e artikujve: titulli',
    Fields: ({ path, value, set }) => <TextField name={`${path}.title`} label="Titulli" max={120} value={value.title} onChange={(title) => set({ title })} />,
  },
  cta: {
    title: 'Banderola e kontaktit',
    note: <>Telefoni dhe linja emergjente ndryshohen te <Link to="/cilesimet" className="text-accent hover:underline">Cilësimet</Link>.</>,
    Fields: ({ path, value, set }) => (
      <>
        <HeadingFields path={path} value={value} set={set} />
        <TextField name={`${path}.text`} label="Teksti" multiline rows={2} max={300} value={value.text} onChange={(text) => set({ text })} />
        <PhotoField name={`${path}.photo`} label="Fotoja" value={value.photo || null} onChange={(id) => set({ photo: requiredPhoto(id) })} />
        <ActionFields path={`${path}.action`} label="Butoni" value={value.action} onChange={(action) => set({ action })} />
      </>
    ),
  },
  cards: {
    title: 'Titujt e kartelave të kontaktit',
    note: <>Këtu ndryshohen vetëm titujt. Numri i telefonit, email-i dhe adresa shkruhen te <Link to="/cilesimet" className="font-semibold text-accent hover:underline">Cilësimet</Link>.</>,
    Fields: ({ path, value, set }) => (
      <div className="grid gap-5 sm:grid-cols-3">
        <TextField name={`${path}.phone`} label="Titulli mbi numrin e telefonit" max={40} value={value.phone} onChange={(phone) => set({ phone })} />
        <TextField name={`${path}.email`} label="Titulli mbi email-in" max={40} value={value.email} onChange={(email) => set({ email })} />
        <TextField name={`${path}.address`} label="Titulli mbi adresën" max={40} value={value.address} onChange={(address) => set({ address })} />
      </div>
    ),
  },
  form: {
    title: 'Formulari',
    Fields: ({ path, value, set }) => (
      <>
        <TextField name={`${path}.title`} label="Titulli" max={120} value={value.title} onChange={(title) => set({ title })} />
        <PhotoField name={`${path}.photo`} label="Fotoja anash" value={value.photo || null} onChange={(id) => set({ photo: requiredPhoto(id) })} />
        <TextField name={`${path}.button`} label="Teksti i butonit" max={40} value={value.button} onChange={(button) => set({ button })} />
        <TextField name={`${path}.note`} label="Shënimi për të dhënat" multiline rows={2} max={400} value={value.note} hint="Për link shkruani: [teksti](/privatesia/)" onChange={(note) => set({ note })} />
        <TextField name={`${path}.sentTitle`} label="Titulli pas dërgimit" max={120} value={value.sentTitle} onChange={(sentTitle) => set({ sentTitle })} />
        <TextField name={`${path}.sentText`} label="Teksti pas dërgimit" multiline rows={2} max={400} value={value.sentText} onChange={(sentText) => set({ sentText })} />
      </>
    ),
  },
  content: {
    title: 'Teksti i faqes',
    note: (
      <>
        Për link shkruani: [teksti](https://…). {'{emaili}'}, {'{telefoni}'}, {'{adresa}'} dhe {'{orari}'} merren nga Cilësimet.
      </>
    ),
    Fields: ({ path, value, set }) => (
      <>
        <TextField name={`${path}.notice`} label="Shënimi i draftit" multiline rows={2} max={400} value={value.notice} hint="Sa kohë ka tekst këtu, shënimi shfaqet në faqe dhe faqja nuk del në Google. Fshijeni pasi teksti të miratohet nga juristi." onChange={(notice) => set({ notice })} />
        <TextField name={`${path}.lead`} label="Hyrja" multiline rows={2} max={600} value={value.lead} onChange={(lead) => set({ lead })} />
        <div className="-mx-5 -mb-5 border-t border-line">
          <TextBlockEditor name={`${path}.blocks`} blocks={value.blocks} onChange={(blocks) => set({ blocks })} />
        </div>
      </>
    ),
  },
};

/** One section as a card that opens and closes. It always opens when one of its fields has an error. */
export function SectionCard<Key extends SectionKey>({ section, value, startsOpen, onChange }: {
  section: Key;
  value: SectionContent[Key];
  startsOpen: boolean;
  onChange: (value: SectionContent[Key]) => void;
}) {
  const id = useId();
  const path = `sections.${section}`;
  const hasError = Object.keys(useContext(ErrorsContext)).some((name) => name.startsWith(`${path}.`));
  const [isOpen, setIsOpen] = useState(startsOpen);
  const isShown = isOpen || hasError;
  const { title, note, Fields } = sectionEditors[section];
  return (
    <section className="rounded-md border border-line bg-white">
      <h2 className="text-base">
        <button type="button" aria-expanded={isShown} aria-controls={id} onClick={() => setIsOpen(!isShown)} className="flex min-h-12 w-full items-center justify-between gap-4 px-5 py-2 text-left hover:text-accent">
          {title}
          <ChevronDown size={18} aria-hidden className={`shrink-0 text-muted transition-transform ${isShown ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      <div id={id} hidden={!isShown} className="border-t border-line">
        {note && <p className="border-b border-line bg-canvas px-5 py-3 text-sm text-muted">{note}</p>}
        <div className="space-y-6 p-5">
          <Fields path={path} value={value} set={(changes) => onChange({ ...value, ...changes })} />
        </div>
      </div>
    </section>
  );
}
