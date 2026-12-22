import { createContext, useContext } from 'react';
import type { Me } from './types.ts';

interface Session {
  me: Me;
  setMe: (me: Me) => void;
}
export const SessionContext = createContext<Session | null>(null);
/** Only inside the signed-in part of the panel. */
export const useSession = () => useContext(SessionContext)!;

/** `expired`: the server asked for a new login. `renewed`: the same person signed in again. */
export const sessionEvents = new EventTarget();
