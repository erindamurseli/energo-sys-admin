import { Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { LEAD_STATUSES } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { TextField } from '../components/fields.tsx';
import { Button, LoadError, Loading, Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, useLoad } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import type { Lead } from '../lib/types.ts';
import { useLeaveWarning } from '../lib/useLeaveWarning.ts';

function Detail({ saved }: { saved: Lead }) {
  const navigate = useNavigate();
  const { notify, confirm } = useFeedback();
  const [lead, setLead] = useState(saved);
  const [note, setNote] = useState(saved.note);
  const [isSaving, setIsSaving] = useState(false);
  const canLeave = useLeaveWarning(note !== lead.note);

  async function update(changes: { status?: Lead['status']; note?: string }) {
    setIsSaving(true);
    try {
      const result = await api<Lead>('PATCH', `/leads/${lead.id}`, changes);
      setLead(result);
      if (changes.note !== undefined) setNote(result.note);
      notify('U ruajt.');
    } catch (error) {
      notify(messageOf(error), 'error');
    }
    setIsSaving(false);
  }

  async function remove() {
    if (!(await confirm({ title: 'Të fshihet kërkesa?', text: `Kërkesa e “${lead.name}” dhe të dhënat e kontaktit fshihen përgjithmonë. Kjo nuk mund të kthehet.`, confirm: 'Fshij përgjithmonë' }))) return;
    try {
      await api('DELETE', `/leads/${lead.id}`);
      canLeave.current = true;
      notify('Kërkesa u fshi.');
      await navigate('/kerkesat');
    } catch (error) {
      notify(messageOf(error), 'error');
    }
  }

  const contact = 'inline-flex min-h-9 max-lg:min-h-11 items-center gap-3 wrap-anywhere text-accent hover:underline';
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-6">
        <Panel title={lead.name} aside={<span className="text-sm whitespace-nowrap text-muted">{formatDateTime(lead.createdAt)}</span>}>
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap gap-x-8">
              {lead.email && <a href={`mailto:${encodeURIComponent(lead.email).replace('%40', '@')}`} className={contact}><Mail size={16} aria-hidden className="shrink-0" /> {lead.email}</a>}
              {lead.phone && <a href={`tel:${lead.phone.replace(/[^+\d]/g, '')}`} className={contact}><Phone size={16} aria-hidden className="shrink-0" /> {lead.phone}</a>}
            </div>
            <p><span className="text-muted">Shërbimi:</span> {lead.service ?? 'Pa shërbim'}</p>
            <p className="border-t border-line pt-4 wrap-anywhere whitespace-pre-line">{lead.message}</p>
          </div>
        </Panel>
        <Panel title="Shënim i brendshëm">
          <div className="space-y-3 p-5">
            <TextField name="note" label="Shënim i brendshëm" hideLabel multiline max={2000} value={note} onChange={setNote} hint="E sheh vetëm ekipi, jo klienti." />
            <Button disabled={isSaving || note === lead.note || note.length > 2000} onClick={() => update({ note })}>Ruaj shënimin</Button>
          </div>
        </Panel>
      </div>
      <Panel title="Statusi">
        <fieldset disabled={isSaving} className="p-5">
          <legend className="sr-only">Statusi i kërkesës</legend>
          {LEAD_STATUSES.map((status) => (
            <label key={status} className="flex min-h-10 max-lg:min-h-11 items-center gap-3">
              <input type="radio" name="status" value={status} checked={lead.status === status} onChange={() => update({ status })} className="size-4 accent-accent" />
              {sq.leadStatus[status]}
            </label>
          ))}
        </fieldset>
        <div className="border-t border-line px-5 py-3 text-sm font-semibold">
          <button type="button" className="tap text-danger hover:underline" onClick={remove}>Fshij përgjithmonë</button>
        </div>
      </Panel>
    </div>
  );
}

export function LeadDetail() {
  const { id } = useParams();
  const { data, error, isLoading, reload } = useLoad<Lead>(`/leads/${id}`);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || isLoading) return <Loading />;
  return <Detail key={id} saved={data} />;
}
