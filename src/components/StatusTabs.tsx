/** The first tab is "all" and has no filter in the address. */
export function StatusTabs<T extends string>({ tabs, current, counts, onChange }: {
  tabs: { value: T; label: string }[];
  current: T;
  counts: Record<T, number> | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <nav aria-label="Statusi" className="-mx-1 flex flex-wrap max-sm:w-[calc(100%+0.5rem)] max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:[scrollbar-width:none]">
      {tabs.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-current={current === value ? 'true' : undefined}
          onClick={() => onChange(value === 'all' ? '' : value)}
          className={`min-h-10 border-b-2 px-3 outline-offset-[-2px] max-lg:min-h-11 max-sm:shrink-0 ${current === value ? 'border-accent font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}
        >
          {label} <span className="font-normal text-muted tabular-nums">({counts?.[value] ?? '…'})</span>
        </button>
      ))}
    </nav>
  );
}
