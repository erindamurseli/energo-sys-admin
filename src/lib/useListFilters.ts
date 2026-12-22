import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/** Filters live in the address, so Back and shared links work. Changing one returns to page 1. */
export function useListFilters() {
  const [params, setParams] = useSearchParams();
  const filter = useCallback(
    (changes: Record<string, string>) =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        if (!('page' in changes)) next.delete('page');
        for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
        return next;
      }),
    [setParams],
  );
  const searchFor = useCallback((search: string) => filter({ search }), [filter]);
  return { params, search: params.get('search') ?? '', page: Number(params.get('page')) || 1, filter, searchFor };
}
