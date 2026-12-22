import { Hono } from 'hono';
import { hashPassword, NO_PASSWORD, verifyPassword } from '../../shared/password.ts';
import { loginSchema, ownPasswordSchema } from '../../shared/users.ts';
import { currentTokenHash, endSession, startSession } from '../db/sessions.ts';
import { audit, NOW, transact } from '../db/shared.ts';
import type { AppContext, AppEnv, User } from '../env.ts';
import { ApiFailure, invalid } from '../errors.ts';
import { readJson } from '../input.ts';
import { requireUser } from '../middleware/auth.ts';

const account = (c: AppContext, { id, name, email, role }: User) => ({ id, name, email, role, siteUrl: c.env.SITE_URL });

async function limit(limiter: RateLimit, key: string) {
  const { success } = await limiter.limit({ key });
  if (!success) throw new ApiFailure(429, 'too_many', 'Shumë përpjekje. Prisni një minutë dhe provoni përsëri.');
}

export const auth = new Hono<AppEnv>()
  .post('/login', async (c) => {
    // By visitor first, so that one visitor alone cannot use up an account's attempts.
    await limit(c.env.LOGIN_LIMIT, c.req.header('cf-connecting-ip') ?? 'local');
    const { email, password } = await readJson(c, loginSchema);
    await limit(c.env.ACCOUNT_LIMIT, `login:${email}`);

    const row = await c.env.DB.prepare('SELECT id, name, email, role, is_active, password_hash FROM users WHERE email = ?')
      .bind(email)
      .first<User & { is_active: number; password_hash: string }>();
    const isRight = await verifyPassword(password, row?.password_hash ?? NO_PASSWORD);
    if (!row || !isRight) throw new ApiFailure(401, 'wrong_login', 'Email-i ose fjalëkalimi nuk është i saktë.');
    // Said only to someone who knows the password.
    if (!row.is_active) throw new ApiFailure(403, 'disabled', 'Kjo llogari është çaktivizuar. Flisni me administratorin.');

    await startSession(c, row.id);
    return c.json(account(c, row));
  })
  .post('/logout', async (c) => {
    await endSession(c);
    return c.body(null, 204);
  })
  .get('/me', requireUser, (c) => c.json(account(c, c.var.user)))
  /** Changes the person's own password and signs out their other devices. */
  .post('/password', requireUser, async (c) => {
    const { id } = c.var.user;
    await limit(c.env.ACCOUNT_LIMIT, `password:${id}`);
    const input = await readJson(c, ownPasswordSchema);
    const stored = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(id).first<string>('password_hash');
    if (!(await verifyPassword(input.current, stored ?? NO_PASSWORD))) throw invalid({ current: 'Fjalëkalimi i tanishëm nuk është i saktë.' });
    await transact(c.env.DB, [
      c.env.DB.prepare(`UPDATE users SET password_hash = ?, updated_at = ${NOW} WHERE id = ?`).bind(await hashPassword(input.password), id),
      c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').bind(id, (await currentTokenHash(c)) ?? ''),
      audit(c, 'change_password', 'users', id),
    ]);
    return c.body(null, 204);
  });
