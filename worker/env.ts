import type { Context } from 'hono';
import type { Role } from '../shared/users.ts';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { user: User };
}

export type AppContext = Context<AppEnv>;
