import type { ReactNode } from 'react';
import type { useForm } from '../lib/useForm.ts';
import { ConflictNotice } from './ConflictNotice.tsx';
import { ErrorsContext } from './fields.tsx';
import { Button, Panel } from './ui.tsx';

/** Same two columns as the edit screen, with a single Save button unless `savePanel` replaces it. */
export function FormLayout({ form, saveExtra, savePanel, side, children }: {
  form: Pick<ReturnType<typeof useForm>, 'errors' | 'hasConflict' | 'isDirty' | 'isSaving'> & { save: () => Promise<void> };
  saveExtra?: ReactNode;
  savePanel?: ReactNode;
  side?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ErrorsContext value={form.errors}>
      {form.hasConflict && <ConflictNotice />}
      <div
        inert={form.isSaving}
        onKeyDown={(event) => {
          if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
          event.preventDefault();
          void form.save();
        }}
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
      >
        <div className="space-y-6">{children}</div>
        <div className={`space-y-6 ${savePanel ? 'self-stretch' : 'lg:sticky lg:top-22'}`}>
          {savePanel ? <div className="z-10 lg:sticky lg:top-22">{savePanel}</div> : <Panel title="Ruajtja">
            <div className="space-y-3 p-5">
              <p role="status" className={`text-sm ${form.isDirty ? 'font-semibold text-warning' : 'text-muted'}`}>
                {form.isDirty ? 'Keni ndryshime të paruajtura.' : 'Gjithçka është e ruajtur.'}
              </p>
              <Button variant="primary" className="w-full" disabled={form.isSaving} onClick={() => form.save()}>
                {form.isSaving ? 'Duke u ruajtur…' : 'Ruaj ndryshimet'}
              </Button>
              {saveExtra}
            </div>
          </Panel>}
          {side}
        </div>
      </div>
    </ErrorsContext>
  );
}
