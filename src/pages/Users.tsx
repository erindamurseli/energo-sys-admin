import { KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { fieldErrors } from '../../shared/schemas.ts';
import { PASSWORD_MIN, ROLES, userCreateSchema, userUpdateSchema, type Role } from '../../shared/users.ts';
import { Dialog } from '../components/Dialog.tsx';
import { useFeedback } from '../components/Feedback.tsx';
import { ErrorsContext, TextField } from '../components/fields.tsx';
import { PasswordField } from '../components/PasswordField.tsx';
import { Button, IconButton, LoadError, Loading, Panel, StatusBadge } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import { api, messageOf, RequestError, useLoad } from '../lib/api.ts';
import { formatDate } from '../lib/format.ts';
import { useSession } from '../lib/session.ts';
import type { UserAccount } from '../lib/types.ts';
import { AdminsOnly } from './Notices.tsx';

const roleHints: Record<Role, string> = {
  admin: 'Menaxhon gjithçka, edhe cilësimet dhe përdoruesit.',
  editor: 'Menaxhon përmbajtjen dhe kërkesat, por jo cilësimet dhe përdoruesit.',
};

/** 16 characters without look-alikes such as 0 and O. */
function randomPassword() {
  const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const picked: string[] = [];
  // Skips values that would make some letters more likely than others.
  while (picked.length < 16) for (const byte of crypto.getRandomValues(new Uint8Array(32))) if (byte < 224 && picked.length < 16) picked.push(letters[byte % letters.length]!);
  return picked.join('');
}

function UserDialog({ user, onClose, onSaved }: { user: UserAccount | null; onClose: () => void; onSaved: () => void }) {
  const { me, setMe } = useSession();
  const { notify } = useFeedback();
  const isSelf = user?.id === me.id;
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? ('editor' as Role), isActive: user?.isActive ?? true });
  const [password, setPassword] = useState<string | null>(user ? null : '');
  /** Remounts the field so that a generated password is visible. */
  const [generated, setGenerated] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { isActive, ...rest } = form;
    const input = user ? { ...form, ...(password !== null && { password }) } : { ...rest, password };
    const checked = (user ? userUpdateSchema : userCreateSchema).safeParse(input);
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    setIsSaving(true);
    try {
      const saved = await api<UserAccount>(user ? 'PUT' : 'POST', user ? `/users/${user.id}` : '/users', checked.data);
      if (isSelf) setMe({ ...me, name: saved.name, email: saved.email });
      notify(user ? 'U ruajt.' : 'Përdoruesi u shtua.');
      onSaved();
    } catch (problem) {
      const fields = problem instanceof RequestError ? problem.fields : {};
      setErrors(fields);
      if (!Object.keys(fields).length) notify(messageOf(problem), 'error');
      setIsSaving(false);
    }
  }

  return (
    <Dialog title={user ? 'Ndrysho përdoruesin' : 'Shto përdorues'} onClose={onClose}>
      <ErrorsContext value={errors}>
        <form noValidate onSubmit={submit} className="space-y-5 p-5">
          <TextField name="name" label="Emri dhe mbiemri" autoComplete="off" value={form.name} onChange={(name) => setForm({ ...form, name })} />
          <TextField name="email" label="Email" type="email" autoComplete="off" value={form.email} onChange={(email) => setForm({ ...form, email })} />
          {isSelf ? (
            <p className="text-sm text-muted">Kjo është llogaria juaj. Rolin dhe statusin mund t’jua ndryshojë vetëm një administrator tjetër; fjalëkalimin e ndryshoni nga menyja lart djathtas.</p>
          ) : (
            <>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Roli</legend>
                <div className="space-y-2">
                  {ROLES.map((role) => (
                    <label key={role} className="flex items-start gap-3">
                      <input type="radio" name="role" value={role} checked={form.role === role} onChange={() => setForm({ ...form, role })} className="mt-1.5 accent-accent" />
                      <span><span className="font-semibold">{sq.roles[role]}</span><span className="block text-sm text-muted">{roleHints[role]}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {password === null ? (
                <Button onClick={() => setPassword('')}><KeyRound size={16} aria-hidden /> Vendos fjalëkalim të ri</Button>
              ) : (
                <div className="space-y-2">
                  <PasswordField
                    key={generated}
                    name="password"
                    label={user ? 'Fjalëkalimi i ri' : 'Fjalëkalimi'}
                    autoComplete="new-password"
                    startsVisible={generated > 0}
                    value={password}
                    onChange={setPassword}
                    hint={`Të paktën ${PASSWORD_MIN} shenja. Jepjani personit në mënyrë të sigurt; ai mund ta ndryshojë vetë pas hyrjes.`}
                  />
                  <button
                    type="button"
                    className="tap text-sm font-semibold text-accent hover:underline"
                    onClick={() => {
                      setPassword(randomPassword());
                      setGenerated(generated + 1);
                    }}
                  >
                    Gjenero një fjalëkalim
                  </button>
                </div>
              )}
              {user && (
                <label className="flex items-start gap-3">
                  <input type="checkbox" name="isActive" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="mt-1.5 accent-accent" />
                  <span><span className="font-semibold">Llogaria është aktive</span><span className="block text-sm text-muted">Kur e çaktivizoni, personi del menjëherë nga paneli dhe nuk mund të hyjë më.</span></span>
                </label>
              )}
            </>
          )}
          <div className="flex justify-end gap-3">
            <Button onClick={onClose}>{sq.actions.cancel}</Button>
            <Button type="submit" variant="primary" disabled={isSaving}>{user ? sq.actions.save : 'Shto përdorues'}</Button>
          </div>
        </form>
      </ErrorsContext>
    </Dialog>
  );
}

function UserList() {
  const { me } = useSession();
  const { data, error, reload } = useLoad<UserAccount[]>('/users');
  const { notify, confirm } = useFeedback();
  const [open, setOpen] = useState<{ user: UserAccount | null } | null>(null);

  async function remove(user: UserAccount) {
    const isSure = await confirm({
      title: `Të fshihet ${user.name}?`,
      text: 'Llogaria fshihet përgjithmonë. Përmbajtja që ka shkruar mbetet. Për ta ndalur përkohësisht, çaktivizojeni te “Edito”.',
      confirm: 'Fshij përgjithmonë',
    });
    if (!isSure) return;
    try {
      await api('DELETE', `/users/${user.id}`);
      notify('Përdoruesi u fshi.');
    } catch (problem) {
      notify(messageOf(problem), 'error');
    }
    reload();
  }

  const cell = 'px-3 py-3 align-middle max-md:block max-md:p-0 max-md:pt-1';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-muted">Personat që mund të hyjnë në panel.</p>
        <Button variant="primary" onClick={() => setOpen({ user: null })}><UserPlus size={17} aria-hidden /> Shto përdorues</Button>
      </div>
      {error && <LoadError message={error} onRetry={reload} />}
      <Panel>
        {!data && !error && <Loading />}
        {data && (
          <table className="w-full text-left">
            <thead className="border-b border-line text-sm text-muted max-md:sr-only">
              <tr>
                {['Emri', 'Roli', 'Statusi', 'Krijuar'].map((label) => <th key={label} scope="col" className="px-3 py-3 font-semibold first:pl-5">{label}</th>)}
                <th scope="col" className="py-3 pr-5"><span className="sr-only">Veprime</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((user) => (
                <tr key={user.id} className="border-b border-line last:border-0 hover:bg-canvas/60 max-md:relative max-md:block max-md:p-4 max-md:pr-26">
                  <td className={`${cell} pl-5 wrap-anywhere`}>
                    <span className="font-semibold">{user.name}</span>{user.id === me.id && <span className="text-sm text-muted"> (ju)</span>}
                    <span className="block text-sm text-muted">{user.email}</span>
                  </td>
                  <td className={cell}>
                    <span className={`rounded-sm border px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${user.role === 'admin' ? 'border-navy bg-navy text-white' : 'border-field'}`}>{sq.roles[user.role]}</span>
                  </td>
                  <td className={cell}><StatusBadge status={user.isActive ? 'active' : 'disabled'} /></td>
                  <td className={`${cell} text-sm whitespace-nowrap max-md:hidden`}>{formatDate(user.createdAt)}</td>
                  <td className="py-2 pr-5 text-right whitespace-nowrap max-md:absolute max-md:top-2 max-md:right-2 max-md:p-0">
                    <IconButton icon={Pencil} label={`${sq.actions.edit}: ${user.name}`} onClick={() => setOpen({ user })} />
                    <IconButton icon={Trash2} label={user.id === me.id ? 'Llogaria juaj nuk fshihet' : `${sq.actions.delete}: ${user.name}`} disabled={user.id === me.id} onClick={() => remove(user)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {open && (
        <UserDialog
          user={open.user}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

export function Users() {
  return useSession().me.role === 'admin' ? <UserList /> : <AdminsOnly />;
}
