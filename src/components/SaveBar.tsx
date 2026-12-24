import type { ReactNode } from 'react';

/** Phones and tablets: the save buttons stay in reach at the bottom of a long form. Desktop has them in the side column. */
export function SaveBar({ isDirty, children }: { isDirty: boolean; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 -mb-4 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden">
      <p role="status" className="mb-2 text-sm font-semibold text-warning empty:hidden">
        {isDirty ? 'Keni ndryshime të paruajtura.' : ''}
      </p>
      <div className="flex gap-2 *:flex-auto *:max-lg:px-2">{children}</div>
    </div>
  );
}
