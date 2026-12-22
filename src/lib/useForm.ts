import { useCallback, useState } from 'react';
import type { z } from 'zod';
import { fieldErrors } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { messageOf, RequestError } from './api.ts';
import { useErrorFocus, useLeaveWarning } from './useLeaveWarning.ts';

/** A form with one Save button, for content without a draft state. */
export function useForm<T extends object>({ initial, schema, clean, send }: {
  initial: T;
  schema: z.ZodType;
  clean: (value: T) => T;
  /** Saves and returns what the server stored. `before` is the last saved value. */
  send: (value: T, before: T) => Promise<T>;
}) {
  const { notify } = useFeedback();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hasConflict, setHasConflict] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty = JSON.stringify(value) !== JSON.stringify(saved);
  useLeaveWarning(isDirty);
  useErrorFocus(errors);

  const change = useCallback((changes: Partial<T>) => setValue((current) => ({ ...current, ...changes })), []);

  async function save() {
    if (isSaving) return;
    const cleaned = clean(value);
    setValue(cleaned);
    const checked = schema.safeParse(cleaned);
    if (!checked.success) {
      setErrors(fieldErrors(checked.error));
      notify('Kontrolloni fushat e shënuara me të kuqe.', 'error');
      return;
    }
    setErrors({});
    setIsSaving(true);
    try {
      const result = await send(cleaned, saved);
      setValue(result);
      setSaved(result);
      notify('U ruajt.');
    } catch (error) {
      if (error instanceof RequestError) {
        setErrors(error.fields);
        setHasConflict(error.code === 'conflict');
      }
      notify(messageOf(error), 'error');
    }
    setIsSaving(false);
  }

  return { value, change, errors, hasConflict, isDirty, isSaving, save };
}
