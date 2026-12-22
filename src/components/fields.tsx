import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { createContext, useContext, useId, type ReactNode } from 'react';
import { Button, IconButton } from './ui.tsx';

/** Messages by field path, such as `steps.0.title`. */
export const ErrorsContext = createContext<Record<string, string>>({});

export const inputClass = (hasError: boolean) =>
  `block w-full rounded-md border bg-white px-3 py-2 placeholder:text-muted disabled:bg-canvas disabled:text-muted ${hasError ? 'border-danger' : 'border-field'}`;

export function FieldError({ id, name }: { id?: string; name: string }) {
  const message = useContext(ErrorsContext)[name];
  return message ? (
    <p id={id} data-error className="mt-1 text-sm text-danger">
      {message}
    </p>
  ) : null;
}

interface TextFieldProps {
  name: string;
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  max?: number;
  hint?: ReactNode;
  type?: string;
  disabled?: boolean;
  placeholder?: string;
  hideLabel?: boolean;
  /** Id of a <datalist> with suggestions. */
  list?: string;
  autoComplete?: string;
  className?: string;
}

export function TextField({ name, label, value, onChange, multiline, rows = 3, max, hint, type = 'text', disabled, placeholder, hideLabel, list, autoComplete, className = '' }: TextFieldProps) {
  const id = useId();
  const hasError = name in useContext(ErrorsContext);
  const text = value ?? '';
  const shared = {
    id,
    name,
    value: text,
    disabled,
    placeholder,
    'aria-invalid': hasError || undefined,
    'aria-describedby': `${id}-hint ${id}-error`,
  };
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1 block text-sm font-semibold'}>
        {label}
      </label>
      {multiline ? (
        <textarea {...shared} rows={rows} onChange={(event) => onChange(event.target.value)} className={`${inputClass(hasError)} field-sizing-content`} style={{ minHeight: `${rows * 1.5 + 1.1}rem` }} />
      ) : (
        <input {...shared} type={type} list={list} autoComplete={autoComplete} onChange={(event) => onChange(event.target.value)} className={`${inputClass(hasError)} min-h-10`} />
      )}
      <FieldError id={`${id}-error`} name={name} />
      {(hint || max) && (
        <p id={`${id}-hint`} className="mt-1 flex justify-between gap-4 text-sm text-muted">
          <span>{hint}</span>
          {max && (
            <span className={`tabular-nums ${text.length > max ? 'font-semibold text-danger' : ''}`}>
              {text.length}/{max}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

export function SelectField({ name, label, value, onChange, options, placeholder }: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  const id = useId();
  const hasError = name in useContext(ErrorsContext);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <select id={id} name={name} value={value} aria-invalid={hasError || undefined} aria-describedby={`${id}-error`} onChange={(event) => onChange(event.target.value)} className={`${inputClass(hasError)} min-h-10`}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldError id={`${id}-error`} name={name} />
    </div>
  );
}

export function CheckField({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 size-4 shrink-0 accent-accent" />
      <span>
        {label}
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function move<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function RowControls({ index, count, what, onMove, onRemove }: { index: number; count: number; what: string; onMove: (to: number) => void; onRemove: () => void }) {
  const position = `${what} ${index + 1}`;
  return (
    <div className="flex shrink-0">
      <IconButton icon={ArrowUp} label={`Zhvendos lart: ${position}`} disabled={index === 0} onClick={() => onMove(index - 1)} />
      <IconButton icon={ArrowDown} label={`Zhvendos poshtë: ${position}`} disabled={index === count - 1} onClick={() => onMove(index + 1)} />
      <IconButton icon={Trash2} label={`Hiq: ${position}`} onClick={onRemove} />
    </div>
  );
}

/** A list the user can extend, reorder and shorten. Empty rows are dropped on save. */
export function Repeater<T>({ name, label, what, items, onChange, empty, children }: {
  name: string;
  label: string;
  /** Singular, for the button and for screen readers. */
  what: string;
  items: T[];
  onChange: (items: T[]) => void;
  empty: T;
  children: (item: T, change: (item: T) => void, path: string) => ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-1">
            <div className="min-w-0 flex-1">{children(item, (next) => onChange(items.with(index, next)), `${name}.${index}`)}</div>
            <RowControls index={index} count={items.length} what={what} onMove={(to) => onChange(move(items, index, to))} onRemove={() => onChange(items.toSpliced(index, 1))} />
          </li>
        ))}
      </ul>
      <FieldError name={name} />
      <Button className={items.length ? 'mt-3' : ''} onClick={() => onChange([...items, empty])}>
        <Plus size={16} aria-hidden /> Shto {what}
      </Button>
    </fieldset>
  );
}

export function TitleTextFields({ path, value, onChange }: { path: string; value: { title: string; text: string }; onChange: (changes: { title?: string; text?: string }) => void }) {
  return (
    <div className="space-y-2">
      <TextField name={`${path}.title`} label="Titulli" hideLabel placeholder="Titulli" value={value.title} onChange={(title) => onChange({ title })} />
      <TextField name={`${path}.text`} label="Përshkrimi" hideLabel placeholder="Përshkrimi" multiline rows={2} value={value.text} onChange={(text) => onChange({ text })} />
    </div>
  );
}

export function TextList({ rows = 1, ...props }: { name: string; label: string; what: string; items: string[]; onChange: (items: string[]) => void; rows?: number }) {
  return (
    <Repeater {...props} empty="">
      {(item, change, path) => <TextField name={path} label={props.what} hideLabel multiline={rows > 1} rows={rows} value={item} onChange={change} />}
    </Repeater>
  );
}
