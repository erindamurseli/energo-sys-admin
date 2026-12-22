import { TextField } from './fields.tsx';
import { Panel } from './ui.tsx';

/** With `defaults`, empty fields fall back to the page's own title and description. */
export function SeoFields({ title, description, defaults, names = { title: 'seoTitle', description: 'seoDescription' }, heading = 'SEO (Google)', onChange }: {
  title: string | null;
  description: string | null;
  defaults?: { title: string; description: string };
  names?: { title: string; description: string };
  heading?: string;
  onChange: (changes: { seoTitle?: string; seoDescription?: string }) => void;
}) {
  return (
    <Panel title={heading}>
      <div className="space-y-5 p-5">
        <TextField name={names.title} label="Titulli në Google" value={title} max={70} placeholder={defaults?.title} hint={defaults && 'Bosh: përdoret titulli i faqes.'} onChange={(seoTitle) => onChange({ seoTitle })} />
        <TextField name={names.description} label="Përshkrimi në Google" multiline rows={2} value={description} max={170} placeholder={defaults?.description} hint={defaults && 'Bosh: përdoret përmbledhja.'} onChange={(seoDescription) => onChange({ seoDescription })} />
      </div>
    </Panel>
  );
}
