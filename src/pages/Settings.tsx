import { settingsSchema, type Settings as Values } from '../../shared/schemas.ts';
import { TextField } from '../components/fields.tsx';
import { FormLayout } from '../components/FormLayout.tsx';
import { SeoFields } from '../components/SeoFields.tsx';
import { LoadError, Loading, Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, useLoad } from '../lib/api.ts';
import { useForm } from '../lib/useForm.ts';

type Key = keyof Values;
interface Field {
  key: Key;
  label: string;
  type?: string;
  hint?: string;
  placeholder?: string;
}

const groups: { title: string; fields: Field[] }[] = [
  {
    title: 'Kontakti',
    fields: [
      { key: 'phone', label: 'Telefoni', type: 'tel' },
      { key: 'email', label: 'Email-i', type: 'email' },
      { key: 'address', label: 'Adresa' },
      { key: 'hours', label: 'Orari', hint: 'P.sh. “E hënë – e premte, 08:00–17:00”.' },
      { key: 'emergency', label: 'Linja emergjente' },
    ],
  },
  {
    title: 'Shifrat në faqe',
    fields: [
      { key: 'years_experience', label: 'Vite përvojë' },
      { key: 'projects_completed', label: 'Projekte të realizuara' },
      { key: 'clients', label: 'Klientë' },
    ],
  },
  {
    title: 'Rrjetet sociale',
    fields: [
      { key: 'facebook', label: 'Facebook', type: 'url', placeholder: 'https://' },
      { key: 'instagram', label: 'Instagram', type: 'url', placeholder: 'https://' },
      { key: 'linkedin', label: 'LinkedIn', type: 'url', placeholder: 'https://' },
    ],
  },
];

function Form({ saved }: { saved: Values }) {
  const form = useForm<Values>({
    initial: saved,
    schema: settingsSchema,
    clean: (value) => value,
    send: (value, before) => {
      const changed = Object.fromEntries(Object.entries(value).filter(([key, item]) => item !== before[key as Key]));
      return Object.keys(changed).length ? api<Values>('PUT', '/settings', changed) : Promise.resolve(before);
    },
  });
  const { value: settings, change } = form;
  return (
    <FormLayout form={form}>
      {groups.map((group) => (
        <Panel key={group.title} title={group.title}>
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            {group.fields.map(({ key, label, type, hint, placeholder }) => (
              <TextField key={key} name={key} label={label} type={type} hint={hint} placeholder={placeholder ?? (key === 'email' ? undefined : sq.toConfirm)} value={settings[key]} onChange={(text) => change({ [key]: key === 'email' ? text : text || null })} />
            ))}
          </div>
          <p className="border-t border-line px-5 py-3 text-sm text-muted">
            {group.title === 'Rrjetet sociale' ? 'Rrjetet bosh nuk shfaqen në faqe.' : `Fushat bosh shfaqen në faqe si “${sq.toConfirm}”.`}
          </p>
        </Panel>
      ))}
      <SeoFields
        title={settings.seo_title}
        description={settings.seo_description}
        names={{ title: 'seo_title', description: 'seo_description' }}
        heading="SEO e faqes kryesore"
        onChange={({ seoTitle, seoDescription }) => change({ ...(seoTitle !== undefined && { seo_title: seoTitle }), ...(seoDescription !== undefined && { seo_description: seoDescription }) })}
      />
    </FormLayout>
  );
}

export function Settings() {
  const { data, error, reload } = useLoad<Values>('/settings');
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return <Form saved={data} />;
}
