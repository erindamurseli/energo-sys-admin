import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Reports the text once typing pauses. */
export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => onChange(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={text}
        maxLength={100}
        placeholder={label}
        onChange={(event) => setText(event.target.value)}
        className="min-h-10 w-full rounded-md border border-field bg-white pr-3 pl-9 placeholder:text-muted"
      />
    </label>
  );
}
