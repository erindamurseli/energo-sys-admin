import { TextField } from './fields.tsx';
import { Panel } from './ui.tsx';

/** With `defaults`, empty fields fall back to the page's own title and description. */
export function SeoFields({ title, description, defaults, onChange }: {
  title: string | null;
  description: string | null;
  defaults?: { title: string; description: string };
  onChange: (changes: { seoTitle?: string; seoDescription?: string }) => void;
}) {
  return (
    <Panel title="SEO (Google)">
      <div className="space-y-5 p-5">
        <TextField name="seoTitle" label="Titulli në Google" value={title} max={70} placeholder={defaults?.title} hint={defaults && 'Bosh: përdoret titulli i faqes.'} onChange={(seoTitle) => onChange({ seoTitle })} />
        <TextField name="seoDescription" label="Përshkrimi në Google" multiline rows={2} value={description} max={170} placeholder={defaults?.description} hint={defaults && 'Bosh: përdoret përmbledhja.'} onChange={(seoDescription) => onChange({ seoDescription })} />
      </div>
    </Panel>
  );
}
