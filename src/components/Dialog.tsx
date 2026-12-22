import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { sq } from '../i18n/sq.ts';
import { IconButton } from './ui.tsx';

/** Native modal dialog: the browser traps focus and restores it on close. */
export function Dialog({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        // File inputs inside also send "cancel" when their picker is dismissed.
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
      className={`max-h-[90dvh] w-[calc(100vw-2rem)] rounded-md bg-white text-ink ${wide ? 'max-w-5xl' : 'max-w-md'}`}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-white py-2 pr-3 pl-5">
        <h2 className="text-lg">{title}</h2>
        <IconButton icon={X} label={sq.actions.close} onClick={onClose} />
      </header>
      {children}
    </dialog>
  );
}
