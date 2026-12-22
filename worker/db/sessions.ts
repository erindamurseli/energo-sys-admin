import type { AppContext, User } from '../env.ts';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { NOW } from './shared.ts';

/** `__Host-` makes browsers insist on Secure, this exact host and the whole site. */
const COOKIE = '__Host-energo-session';
const DAYS = 7;
const options = { path: '/', httpOnly: true, secure: true, sameSite: 'Lax' } as const;

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return new Uint8Array(digest).toHex();
}

export async function currentTokenHash(c: AppContext): Promise<string | null> {
  const token = getCookie(c, COOKIE);
  return token ? hashToken(token) : null;
}

/** Always read from the database, so a disabled account or a new role counts at once. */
export async function findUser(c: AppContext): Promise<User | null> {
  const tokenHash = await currentTokenHash(c);
  if (!tokenHash) return null;
  return c.env.DB.prepare(
    `SELECT users.id, users.name, users.email, users.role FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > ${NOW} AND users.is_active = 1`,
  )
    .bind(tokenHash)
    .first<User>();
}

/** Starts a new session, replacing the one this browser had, and clears out expired ones. */
export async function startSession(c: AppContext, userId: number) {
  const previous = await currentTokenHash(c);
  const token = crypto.getRandomValues(new Uint8Array(32)).toHex();
  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM sessions WHERE expires_at <= ${NOW} OR token_hash = ?`).bind(previous ?? ''),
    c.env.DB.prepare(
      `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+${DAYS} days'))`,
    ).bind(await hashToken(token), userId),
  ]);
  setCookie(c, COOKIE, token, { ...options, maxAge: DAYS * 24 * 60 * 60 });
}

export async function endSession(c: AppContext) {
  const tokenHash = await currentTokenHash(c);
  if (tokenHash) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  deleteCookie(c, COOKIE, options);
}
