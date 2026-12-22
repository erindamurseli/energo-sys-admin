import { useCallback, useEffect, useState } from 'react';
import type { ApiError } from '../../shared/schemas.ts';

export class RequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const sessionExpired = () =>
  new RequestError('Hyrja ka skaduar. Hapeni panelin në një skedë tjetër, hyni, pastaj provoni përsëri këtu.', 'session');

export async function api<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    method,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
    // Cloudflare Access answers an expired session with a redirect to its login page.
    redirect: 'manual',
    signal,
  }).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    throw new RequestError('Nuk ka lidhje me serverin. Kontrolloni internetin.', 'offline');
  });
  if (response.type === 'opaqueredirect' || response.status === 401) throw sessionExpired();
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as ApiError | null)?.error;
    throw new RequestError(error?.message ?? 'Ndodhi një gabim. Provoni përsëri.', error?.code ?? 'server_error', error?.fields);
  }
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Ndodhi një gabim.');

/** Loads `path`, keeping the previous data on screen while a new path loads. */
export function useLoad<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; path?: string | null }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    api<T>('GET', path, undefined, controller.signal)
      .then((data) => setState({ data, path }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState((current) => ({ ...current, error: messageOf(error), path }));
      });
    return () => controller.abort();
  }, [path, attempt]);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return { data: state.data, error: state.error, isLoading: path !== null && state.path !== path, reload };
}
