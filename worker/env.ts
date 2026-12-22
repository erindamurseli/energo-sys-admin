import type { Context } from 'hono';

export interface User {
  email: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { user: User };
}

export type AppContext = Context<AppEnv>;
