import { Hono } from 'hono';
import { leadListQuery, leadUpdateSchema } from '../../shared/schemas.ts';
import { audit, likePattern, PAGE_SIZE, searchable, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { notFound } from '../errors.ts';
import { readId, readJson, readQuery } from '../input.ts';

export const leadColumns = `lead.id, lead.status, lead.name, lead.email, lead.phone, lead.service_slug AS serviceSlug,
  service.title AS service, lead.message, lead.note, lead.created_at AS createdAt
  FROM quote_requests AS lead LEFT JOIN services AS service ON service.slug = lead.service_slug`;

async function loadLead(db: D1Database, id: number) {
  const lead = await db.prepare(`SELECT ${leadColumns} WHERE lead.id = ?`).bind(id).first();
  if (!lead) throw notFound();
  return lead;
}

/** The change history records only the request number, never the client's details. */
export const leads = new Hono<AppEnv>()
  .get('/', async (c) => {
    const query = readQuery(c, leadListQuery);
    const db = c.env.DB;
    const matching = `(${['name', 'email', 'message'].map((column) => `${searchable(`lead.${column}`)} LIKE ?1 ESCAPE '\\'`).join(' OR ')} OR lead.phone LIKE ?1 ESCAPE '\\')`;
    const pattern = likePattern(query.search);
    const [items, counts] = await db.batch<Record<string, number>>([
      db
        .prepare(
          `SELECT ${leadColumns} WHERE ${matching} AND (?2 = 'all' OR lead.status = ?2)
           ORDER BY lead.created_at DESC, lead.id DESC LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`,
        )
        .bind(pattern, query.status),
      db
        .prepare(
          `SELECT count(*) AS "all", count(CASE status WHEN 'new' THEN 1 END) AS new,
                  count(CASE status WHEN 'in_progress' THEN 1 END) AS in_progress, count(CASE status WHEN 'closed' THEN 1 END) AS closed
           FROM quote_requests AS lead WHERE ${matching}`,
        )
        .bind(pattern),
    ]);
    const totals = counts!.results[0]!;
    return c.json({ items: items!.results, counts: totals, total: totals[query.status], page: query.page, pageSize: PAGE_SIZE });
  })
  .get('/:id', async (c) => c.json(await loadLead(c.env.DB, readId(c))))
  .patch('/:id', async (c) => {
    const id = readId(c);
    const input = await readJson(c, leadUpdateSchema);
    const db = c.env.DB;
    await loadLead(db, id);
    await transact(db, [
      db
        .prepare('UPDATE quote_requests SET status = coalesce(?, status), note = coalesce(?, note) WHERE id = ?')
        .bind(input.status ?? null, input.note ?? null, id),
      audit(c, 'update', 'leads', id, { status: input.status, noteChanged: input.note !== undefined }),
    ]);
    return c.json(await loadLead(db, id));
  })
  .delete('/:id', async (c) => {
    const id = readId(c);
    await loadLead(c.env.DB, id);
    await transact(c.env.DB, [
      c.env.DB.prepare('DELETE FROM quote_requests WHERE id = ?').bind(id),
      audit(c, 'delete', 'leads', id),
    ]);
    return c.body(null, 204);
  });
