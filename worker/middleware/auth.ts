import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AppEnv } from '../env.ts';
import { ApiFailure } from '../errors.ts';

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function keysOf(teamDomain: string) {
  let keys = keySets.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    keySets.set(teamDomain, keys);
  }
  return keys;
}

const signInRequired = () => new ApiFailure(401, 'unauthenticated', 'Duhet të hyni përsëri.');

/**
 * Cloudflare Access already blocks strangers before this Worker runs; checking its signed
 * token here keeps the API closed if Access is ever switched off or misconfigured.
 * `ctx.access` is not used because Cloudflare does not pass it to Workers with static assets.
 */
export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const { ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: audience, DEV_USER_EMAIL: devEmail } = c.env;

  if (import.meta.env.DEV && devEmail && new URL(c.req.url).hostname === 'localhost') {
    c.set('user', { email: devEmail });
    return next();
  }

  if (!teamDomain || !audience) throw signInRequired();
  const token = c.req.header('Cf-Access-Jwt-Assertion');
  if (!token) throw signInRequired();

  const { payload } = await jwtVerify(token, keysOf(teamDomain), {
    issuer: teamDomain,
    audience,
    algorithms: ['RS256'],
  }).catch(() => {
    throw signInRequired();
  });
  if (typeof payload.email !== 'string' || !payload.email) throw signInRequired();

  c.set('user', { email: payload.email });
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
