import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { sq } from '../i18n/sq.ts';

const button = 'inline-flex min-h-10 max-lg:min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors disabled:opacity-55';
const variants = {
  primary: `${button} bg-accent text-white enabled:hover:bg-accent-dark [a&]:hover:bg-accent-dark`,
  secondary: `${button} border border-field bg-white text-ink enabled:hover:border-ink [a&]:hover:border-ink`,
  danger: `${button} bg-danger text-white enabled:hover:brightness-90`,
};
type Variant = keyof typeof variants;

export function Button({ variant = 'secondary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ variant = 'secondary', className = '', ...props }: LinkProps & { variant?: Variant }) {
  return <Link className={`${variants[variant]} ${className}`} {...props} />;
}

export function IconButton({ icon: Icon, label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-9 max-lg:size-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors enabled:hover:bg-canvas enabled:hover:text-ink disabled:opacity-35 ${className}`}
      {...props}
    >
      <Icon size={17} aria-hidden />
    </button>
  );
}

export function Panel({ title, aside, children, className = '' }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-md border border-line bg-white ${className}`}>
      {title && (
        <header className="flex min-h-12 items-center justify-between gap-4 border-b border-line px-5 py-2">
          <h2 className="text-base">{title}</h2>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

const tones = {
  published: 'text-success',
  draft: 'text-warning',
  new: 'text-accent',
  in_progress: 'text-warning',
  closed: 'text-muted',
  active: 'text-success',
  disabled: 'text-muted',
};

export function StatusBadge({ status }: { status: keyof typeof tones }) {
  const label = { ...sq.statusOne, ...sq.leadStatus, ...sq.accountStatus }[status];
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold ${tones[status]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

export function Loading() {
  return (
    <p role="status" className="px-5 py-10 text-center text-muted">
      {sq.loading}
    </p>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-danger bg-white px-5 py-4 text-danger">
      {message}
      <Button onClick={onRetry}>{sq.actions.retry}</Button>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  return (
    <nav aria-label="Faqet" className="flex items-center justify-end gap-3 text-sm">
      <Button disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Para
      </Button>
      <span>
        Faqja {page} nga {pages}
      </span>
      <Button disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Tjetra
      </Button>
    </nav>
  );
}
