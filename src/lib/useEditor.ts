import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { z } from 'zod';
import { fieldErrors, type Status } from '../../shared/schemas.ts';
import { useFeedback } from '../components/Feedback.tsx';
import { api, messageOf, RequestError } from './api.ts';
import { contentKinds, trashQuestion } from './content.ts';
import { slugify } from './format.ts';
import type { ContentKind, Saved } from './types.ts';
import { useErrorFocus, useLeaveWarning } from './useLeaveWarning.ts';

interface Options<T> {
  kind: ContentKind;
  schema: z.ZodType;
  empty: T;
  saved: Saved<T> | undefined;
  /** Removes rows the user left blank. */
  clean: (value: T) => T;
}

export function useEditor<T extends { slug: string; title: string; status: Status }>({ kind, schema, empty, saved, clean }: Options<T>) {
  const { base } = contentKinds[kind];
  const navigate = useNavigate();
  const { notify, confirm } = useFeedback();
  const fieldsOf = (item: Saved<T>) => Object.fromEntries(Object.keys(empty).map((key) => [key, item[key as keyof T]])) as unknown as T;

  const [stored, setStored] = useState(saved);
  const [draft, setDraft] = useState<T>(() => (saved ? fieldsOf(saved) : empty));
  const [baseline, setBaseline] = useState(() => JSON.stringify(draft));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hasConflict, setHasConflict] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasOwnSlug, setHasOwnSlug] = useState(Boolean(saved));

  const isDirty = JSON.stringify(draft) !== baseline;
  const canLeave = useLeaveWarning(isDirty);
  useErrorFocus(errors);

  const change = useCallback((changes: Partial<T>) => setDraft((current) => ({ ...current, ...changes })), []);
  const changeTitle = (title: string) => change({ title, ...(hasOwnSlug ? {} : { slug: slugify(title) }) } as Partial<T>);
  const changeSlug = (slug: string) => {
    setHasOwnSlug(true);
    change({ slug } as Partial<T>);
  };

  async function save(status: Status) {
    if (isSaving) return;
    const cleaned = clean(draft);
    const candidate = { ...cleaned, status };
    setDraft(cleaned);
    const checked = schema.safeParse(candidate);
    if (!checked.success) {
      setErrors(fieldErrors(checked.error));
      notify('Kontrolloni fushat e shënuara me të kuqe.', 'error');
      return;
    }
    setErrors({});
    setIsSaving(true);
    try {
      const result = stored
        ? await api<Saved<T>>('PUT', `/${kind}/${stored.id}`, { ...candidate, version: stored.version })
        : await api<Saved<T>>('POST', `/${kind}`, candidate);
      const wasPublished = stored?.status === 'published';
      const isPublished = status === 'published';
      notify(isPublished ? (wasPublished ? 'U përditësua.' : 'U publikua.') : wasPublished ? 'U kalua në draft.' : 'Drafti u ruajt.');
      if (!stored) {
        canLeave.current = true;
        await navigate(`${base}/${result.id}`, { replace: true });
        return;
      }
      const fields = fieldsOf(result);
      setStored(result);
      setDraft(fields);
      setBaseline(JSON.stringify(fields));
    } catch (error) {
      if (error instanceof RequestError) {
        setErrors(error.fields);
        setHasConflict(error.code === 'conflict');
      }
      notify(messageOf(error), 'error');
    } finally {
      setIsSaving(false);
    }
  }

  async function trash() {
    if (!stored || !(await confirm(trashQuestion(stored.title)))) return;
    try {
      await api('DELETE', `/${kind}/${stored.id}`);
      canLeave.current = true;
      notify('U zhvendos në kosh.');
      await navigate(base);
    } catch (error) {
      notify(messageOf(error), 'error');
    }
  }

  return { draft, stored, errors, isDirty, isSaving, hasConflict, change, changeTitle, changeSlug, save, trash };
}
