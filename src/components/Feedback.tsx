import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { sq } from '../i18n/sq.ts';
import { Dialog } from './Dialog.tsx';
import { Button } from './ui.tsx';

interface Question {
  title: string;
  text: string;
  confirm: string;
}
interface Feedback {
  notify: (message: string, tone?: 'success' | 'error') => void;
  confirm: (question: Question) => Promise<boolean>;
}

const FeedbackContext = createContext<Feedback | null>(null);
export const useFeedback = () => useContext(FeedbackContext)!;

/** Short notices and "are you sure" questions, available on every screen. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ id: number; message: string; tone: 'success' | 'error' } | null>(null);
  const [question, setQuestion] = useState<(Question & { answer: (value: boolean) => void }) | null>(null);

  const notify = useCallback<Feedback['notify']>((message, tone = 'success') => {
    const id = Date.now() + Math.random();
    setNotice({ id, message, tone });
    setTimeout(() => setNotice((current) => (current?.id === id ? null : current)), tone === 'error' ? 9000 : 4000);
  }, []);
  const confirm = useCallback<Feedback['confirm']>(
    (next) =>
      new Promise((resolve) => {
        setQuestion({
          ...next,
          answer: (value) => {
            setQuestion(null);
            resolve(value);
          },
        });
      }),
    [],
  );
  const value = useMemo(() => ({ notify, confirm }), [notify, confirm]);

  return (
    <FeedbackContext value={value}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 left-4 z-50 flex justify-end max-lg:top-20 max-lg:bottom-auto pointer-events-none">
        {notice && (
          <p
            key={notice.id}
            className={`pointer-events-auto max-w-md rounded-md px-5 py-3 text-white shadow-lg ${notice.tone === 'error' ? 'bg-danger' : 'bg-navy'}`}
          >
            {notice.message}
          </p>
        )}
      </div>
      {question && (
        <Dialog title={question.title} onClose={() => question.answer(false)}>
          <p className="px-5 py-5">{question.text}</p>
          <footer className="flex justify-end gap-3 border-t border-line px-5 py-4">
            <Button onClick={() => question.answer(false)}>{sq.actions.cancel}</Button>
            <Button variant="danger" onClick={() => question.answer(true)}>
              {question.confirm}
            </Button>
          </footer>
        </Dialog>
      )}
    </FeedbackContext>
  );
}
