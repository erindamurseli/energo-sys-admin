import { Hono } from 'hono';
import { settingsUpdateSchema } from '../../shared/schemas.ts';
import { audit, NOW, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { readJson } from '../input.ts';
import { leadColumns } from './leads.ts';

export const me = new Hono<AppEnv>().get('/', (c) =>
  c.json({ email: c.var.user.email, siteUrl: c.env.SITE_URL, logoutUrl: '/cdn-cgi/access/logout' }),
);

export const dashboard = new Hono<AppEnv>().get('/', async (c) => {
  const [counts, recent] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT (SELECT count(*) FROM projects WHERE deleted_at IS NULL) AS projects,
              (SELECT count(*) FROM posts WHERE deleted_at IS NULL) AS posts,
              (SELECT count(*) FROM quote_requests WHERE status = 'new') AS newLeads,
              (SELECT count(*) FROM projects WHERE deleted_at IS NULL AND status = 'draft') AS draftProjects,
              (SELECT count(*) FROM projects WHERE deleted_at IS NULL AND status = 'draft') +
              (SELECT count(*) FROM posts WHERE deleted_at IS NULL AND status = 'draft') AS drafts`,
    ),
    c.env.DB.prepare(`SELECT ${leadColumns} ORDER BY lead.created_at DESC, lead.id DESC LIMIT 5`),
  ]);
  return c.json({ counts: counts!.results[0], recentLeads: recent!.results });
});

async function loadSettings(db: D1Database) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string | null }>();
  return Object.fromEntries(results.map(({ key, value }) => [key, value]));
}

export const settings = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await loadSettings(c.env.DB)))
  .put('/', async (c) => {
    const input = await readJson(c, settingsUpdateSchema);
    const db = c.env.DB;
    await transact(db, [
      ...Object.entries(input).map(([key, value]) =>
        db
          .prepare(
            `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ${NOW})
             ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          )
          .bind(key, value),
      ),
      audit(c, 'update', 'settings', 'site', input),
    ]);
    return c.json(await loadSettings(db));
  });
