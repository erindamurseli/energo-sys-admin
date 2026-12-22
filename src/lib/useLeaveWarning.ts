import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { useFeedback } from '../components/Feedback.tsx';

/** Asks before unsaved changes are lost. Set the returned ref to true to leave without asking. */
export function useLeaveWarning(isDirty: boolean) {
  const { confirm } = useFeedback();
  const canLeave = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => isDirty && !canLeave.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    void confirm({ title: 'Të dilni pa ruajtur?', text: 'Ndryshimet e paruajtura do të humbin.', confirm: 'Dil pa ruajtur' }).then((leave) => (leave ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);
  return canLeave;
}

/** Moves the cursor to the first field with a problem. */
export function useErrorFocus(errors: Record<string, string>) {
  useEffect(() => {
    const first = document.querySelector('[data-error]');
    first?.closest('div, fieldset')?.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
  }, [errors]);
}
