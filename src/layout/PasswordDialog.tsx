import { useState, type FormEvent } from 'react';
import { fieldErrors } from '../../shared/schemas.ts';
import { ownPasswordSchema, PASSWORD_MIN } from '../../shared/users.ts';
import { Dialog } from '../components/Dialog.tsx';
import { useFeedback } from '../components/Feedback.tsx';
import { ErrorsContext } from '../components/fields.tsx';
import { PasswordField } from '../components/PasswordField.tsx';
import { Button } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, RequestError } from '../lib/api.ts';

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { notify } = useFeedback();
  const [form, setForm] = useState({ current: '', password: '', repeated: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { repeated, ...input } = form;
    const checked = ownPasswordSchema.safeParse(input);
    const problems = checked.success ? {} : fieldErrors(checked.error);
    if (form.password !== repeated) problems.repeated = 'Fjalëkalimet nuk përputhen.';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setIsSaving(true);
    try {
      await api('POST', '/auth/password', input);
      notify('Fjalëkalimi u ndryshua.');
      onClose();
    } catch (problem) {
      const fields = problem instanceof RequestError ? problem.fields : {};
      setErrors(fields);
      if (!Object.keys(fields).length) notify(messageOf(problem), 'error');
      setIsSaving(false);
    }
  }

  return (
    <Dialog title="Ndrysho fjalëkalimin" onClose={onClose}>
      <ErrorsContext value={errors}>
        <form noValidate onSubmit={submit} className="space-y-5 p-5">
          <PasswordField name="current" label="Fjalëkalimi i tanishëm" autoComplete="current-password" value={form.current} onChange={(current) => setForm({ ...form, current })} />
          <PasswordField name="password" label="Fjalëkalimi i ri" autoComplete="new-password" hint={`Të paktën ${PASSWORD_MIN} shenja.`} value={form.password} onChange={(password) => setForm({ ...form, password })} />
          <PasswordField name="repeated" label="Përsëriteni fjalëkalimin e ri" autoComplete="new-password" value={form.repeated} onChange={(repeated) => setForm({ ...form, repeated })} />
          <p className="text-sm text-muted">Pajisjet e tjera ku keni hyrë do të kërkojnë fjalëkalimin e ri.</p>
          <div className="flex justify-end gap-3">
            <Button onClick={onClose}>{sq.actions.cancel}</Button>
            <Button type="submit" variant="primary" disabled={isSaving}>{sq.actions.save}</Button>
          </div>
        </form>
      </ErrorsContext>
    </Dialog>
  );
}
