import { useCallback, useState } from 'react';
import type { z } from 'zod';
import { fieldErrors } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { messageOf, RequestError } from './api.ts';
import { useErrorFocus, useLeaveWarning } from './useLeaveWarning.ts';

/** A form saved as a whole. `Intent` tells the save buttons apart when there is more than one. */
export function useForm<T extends object, Intent extends string = 'save'>({ initial, schema, clean, send, defaultIntent = 'save' as Intent, message = () => 'U ruajt.' }: {
  initial: T;
  schema: z.ZodType;
  clean: (value: T) => T;
  /** Saves and returns what the server stored. `before` is the last saved value. */
  send: (value: T, before: T, intent: Intent) => Promise<T>;
  /** Used by Ctrl+S. */
  defaultIntent?: Intent;
  message?: (intent: Intent) => string;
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

  async function save(intent: Intent = defaultIntent) {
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
      const result = await send(cleaned, saved, intent);
      setValue(result);
      setSaved(result);
      notify(message(intent));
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
