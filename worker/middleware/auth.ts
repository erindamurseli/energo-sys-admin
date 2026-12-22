import { createMiddleware } from 'hono/factory';
import { findUser } from '../db/sessions.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure } from '../errors.ts';

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const user = await findUser(c);
  if (!user) throw new ApiFailure(401, 'unauthenticated', 'Duhet të hyni përsëri.');
  c.set('user', user);
  return next();
});

export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (c.var.user.role !== 'admin') throw new ApiFailure(403, 'forbidden', 'Vetëm administratorët kanë qasje këtu.');
  return next();
});

/** Stops other websites from sending changes with a signed-in user's cookie. */
export const sameOriginWrites = createMiddleware<AppEnv>(async (c, next) => {
  const isRead = c.req.method === 'GET' || c.req.method === 'HEAD';
  if (!isRead && c.req.header('origin') !== new URL(c.req.url).origin) {
    throw new ApiFailure(403, 'forbidden_origin', 'Kërkesa nuk u lejua.');
  }
  return next();
});
