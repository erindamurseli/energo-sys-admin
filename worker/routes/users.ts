import { Hono } from 'hono';
import { hashPassword } from '../../shared/password.ts';
import { userCreateSchema, userUpdateSchema } from '../../shared/users.ts';
import { audit, NOW, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure, notFound } from '../errors.ts';
import { readId, readJson } from '../input.ts';
import { requireAdmin } from '../middleware/auth.ts';

const columns = 'id, name, email, role, is_active, created_at AS createdAt, updated_at AS updatedAt';
const toUser = ({ is_active, ...row }: Record<string, unknown>) => ({ ...row, isActive: is_active === 1 });

async function loadUser(db: D1Database, id: number) {
  const row = await db.prepare(`SELECT ${columns} FROM users WHERE id = ?`).bind(id).first();
  if (!row) throw notFound();
  return toUser(row);
}

/**
 * Last statement of a change. It fails on purpose, and undoes the change, if the person
 * making it is no longer an active admin: two admins cannot remove each other at once.
 */
const stillAdmin = (db: D1Database, id: number) =>
  db
    .prepare(`SELECT json(CASE WHEN EXISTS (SELECT 1 FROM users WHERE id = ? AND role = 'admin' AND is_active = 1) THEN '1' ELSE 'conflict' END)`)
    .bind(id);

const ownAccount = (message: string) => new ApiFailure(409, 'own_account', message);

export const users = new Hono<AppEnv>()
  .use(requireAdmin)
  .get('/', async (c) => {
    const { results } = await c.env.DB.prepare(`SELECT ${columns} FROM users ORDER BY is_active DESC, name COLLATE NOCASE, id`).all();
    return c.json(results.map(toUser));
  })
  .post('/', async (c) => {
    const { name, email, role, password } = await readJson(c, userCreateSchema);
    const db = c.env.DB;
    await transact(db, [
      db.prepare('INSERT INTO users (name, email, role, password_hash) VALUES (?, ?, ?, ?)').bind(name, email, role, await hashPassword(password)),
      audit(c, 'create', 'users', { email }, { name, email, role }),
      stillAdmin(db, c.var.user.id),
    ]);
    const row = await db.prepare(`SELECT ${columns} FROM users WHERE email = ?`).bind(email).first();
    return c.json(toUser(row!), 201);
  })
  .put('/:id', async (c) => {
    const id = readId(c);
    const { name, email, role, isActive, password } = await readJson(c, userUpdateSchema);
    const db = c.env.DB;
    await loadUser(db, id);
    if (id === c.var.user.id) {
      if (role !== 'admin' || !isActive) throw ownAccount('Nuk mund ta çaktivizoni veten ose t’ia hiqni vetes rolin e administratorit.');
      if (password !== undefined) throw ownAccount('Fjalëkalimin tuaj e ndryshoni nga menyja e llogarisë.');
    }
    await transact(db, [
      db
        .prepare(`UPDATE users SET name = ?, email = ?, role = ?, is_active = ?, password_hash = coalesce(?, password_hash), updated_at = ${NOW} WHERE id = ?`)
        .bind(name, email, role, Number(isActive), password === undefined ? null : await hashPassword(password), id),
      // A disabled account or a replaced password signs the person out everywhere.
      ...(!isActive || password !== undefined ? [db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id)] : []),
      audit(c, 'update', 'users', id, { name, email, role, isActive, passwordChanged: password !== undefined }),
      stillAdmin(db, c.var.user.id),
    ]);
    return c.json(await loadUser(db, id));
  })
  .delete('/:id', async (c) => {
    const id = readId(c);
    const db = c.env.DB;
    if (id === c.var.user.id) throw ownAccount('Nuk mund ta fshini llogarinë tuaj.');
    const { name, email } = (await loadUser(db, id)) as Record<string, unknown>;
    await transact(db, [
      // Sessions go with the account. What the person wrote stays.
      db.prepare('DELETE FROM users WHERE id = ?').bind(id),
      audit(c, 'delete', 'users', id, { name, email }),
      stillAdmin(db, c.var.user.id),
    ]);
    return c.body(null, 204);
  });
