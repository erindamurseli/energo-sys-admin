import { useId } from 'react';
import type { Icon } from '../lib/types.ts';
import { icons } from '../lib/siteIcons.ts';
import { inputClass } from './fields.tsx';

const names: Record<Icon, string> = {
  plan: 'Plan', panel: 'Kuadër elektrik', home: 'Shtëpi', shield: 'Mburojë', tools: 'Vegla', eye: 'Sy', building: 'Ndërtesë',
  shop: 'Dyqan', factory: 'Fabrikë', certificate: 'Certifikatë', calendar: 'Kalendar', clock: 'Orë', mail: 'Email', pin: 'Vendndodhje',
  phone: 'Telefon', user: 'Person', check: 'Shenjë kontrolli', plus: 'Plus', arrow: 'Shigjetë', chevron: 'Kënd', facebook: 'Facebook',
};

export function SiteIcon({ name, size = 24 }: { name: Icon; size?: number }) {
  // The markup comes from our own constant list, never from the database.
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: icons[name] }} />;
}

export function IconField({ name, value, onChange }: { name: string; value: Icon; onChange: (icon: Icon) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line text-accent">
        <SiteIcon name={value} />
      </span>
      <label htmlFor={id} className="sr-only">
        Ikona
      </label>
      <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value as Icon)} className={`${inputClass(false)} min-h-10`}>
        {Object.entries(names).map(([icon, label]) => (
          <option key={icon} value={icon}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
