/** The first tab is "all" and has no filter in the address. */
export function StatusTabs<T extends string>({ tabs, current, counts, onChange }: {
  tabs: { value: T; label: string }[];
  current: T;
  counts: Record<T, number> | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <nav aria-label="Statusi" className="-mx-1 flex flex-wrap">
      {tabs.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-current={current === value ? 'true' : undefined}
          onClick={() => onChange(value === 'all' ? '' : value)}
          className={`min-h-10 border-b-2 px-3 ${current === value ? 'border-accent font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}
        >
          {label} <span className="font-normal text-muted tabular-nums">({counts?.[value] ?? '…'})</span>
        </button>
      ))}
    </nav>
  );
}
