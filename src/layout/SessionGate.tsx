import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { fieldErrors } from '../../shared/schemas.ts';
import { loginSchema } from '../../shared/users.ts';
import logo from '../assets/logo-light.png';
import { Dialog } from '../components/Dialog.tsx';
import { ErrorsContext, TextField } from '../components/fields.tsx';
import { PasswordField } from '../components/PasswordField.tsx';
import { Button, LoadError, Loading } from '../components/ui.tsx';
import { api, messageOf, RequestError } from '../lib/api.ts';
import { SessionContext, sessionEvents } from '../lib/session.ts';
import type { Me } from '../lib/types.ts';

function LoginForm({ onSuccess }: { onSuccess: (me: Me) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');
  const [isSending, setIsSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = loginSchema.safeParse({ email, password });
    setProblem('');
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    setIsSending(true);
    try {
      onSuccess(await api<Me>('POST', '/auth/login', checked.data));
    } catch (error) {
      setProblem(messageOf(error));
      setPassword('');
      setIsSending(false);
    }
  }

  return (
    <ErrorsContext value={errors}>
      <form noValidate onSubmit={submit} className="space-y-5">
        <p role="alert" className={problem ? 'border-l-3 border-danger bg-canvas px-4 py-3 text-danger' : 'hidden'}>{problem}</p>
        <TextField name="email" label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} />
        <PasswordField name="password" label="Fjalëkalimi" autoComplete="current-password" value={password} onChange={setPassword} />
        <Button type="submit" variant="primary" className="min-h-11 w-full" disabled={isSending}>{isSending ? 'Duke hyrë…' : 'Hyr'}</Button>
      </form>
    </ErrorsContext>
  );
}

function LoginPage({ onSuccess }: { onSuccess: (me: Me) => void }) {
  useEffect(() => {
    document.title = 'Hyr | Paneli Energo Sys';
  }, []);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-navy px-4 py-10">
      <img src={logo} alt="Energo Sys" width={112} />
      <div className="mt-8 w-full max-w-sm rounded-md bg-white p-6 sm:p-8">
        <h1 className="mb-6 text-2xl">Hyr në panel</h1>
        <LoginForm onSuccess={onSuccess} />
      </div>
      <p className="mt-6 max-w-sm text-center text-sm text-white/75">Keni harruar fjalëkalimin? Administratori mund t’ju vendosë një të ri.</p>
    </main>
  );
}

/** Shows the login screen or the panel. When a session ends mid-work, asks again on top of it, so nothing typed is lost. */
export function SessionGate({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>();
  const [error, setError] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  function load() {
    setError('');
    api<Me>('GET', '/auth/me')
      .then(setMe)
      .catch((problem: unknown) => (problem instanceof RequestError && problem.code === 'session' ? setMe(null) : setError(messageOf(problem))));
  }
  useEffect(load, []);
  useEffect(() => {
    const onExpired = () => setIsExpired(true);
    sessionEvents.addEventListener('expired', onExpired);
    return () => sessionEvents.removeEventListener('expired', onExpired);
  }, []);

  if (error) return <main className="mx-auto max-w-xl p-6"><LoadError message={error} onRetry={load} /></main>;
  if (me === undefined) return <Loading />;
  const signIn = (next: Me) => {
    setIsExpired(false);
    // Someone else must not continue in the first person's open screen.
    if (me && me.id !== next.id) return location.assign('/');
    setMe(next);
    sessionEvents.dispatchEvent(new Event('renewed'));
  };
  if (!me) return <LoginPage onSuccess={signIn} />;
  return (
    <SessionContext value={{ me, setMe }}>
      {children}
      {isExpired && (
        <Dialog title="Hyni përsëri" onClose={() => setIsExpired(false)}>
          <div className="p-5">
            <p className="mb-5 text-muted">Hyrja ka skaduar. Ajo që keni shkruar është ende këtu: hyni dhe ruajeni përsëri.</p>
            <LoginForm onSuccess={signIn} />
          </div>
        </Dialog>
      )}
    </SessionContext>
  );
}
