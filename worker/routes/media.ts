import { Hono } from 'hono';
import { mediaListQuery, mediaUpdateSchema } from '../../shared/schemas.ts';
import { audit, likePattern, PAGE_SIZE, searchable, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure, notFound } from '../errors.ts';
import { readJson, readQuery } from '../input.ts';

const columns = `id, file_name AS fileName, mime_type AS mimeType, width, height, size_bytes AS sizeBytes,
  widths, alt, illustrative, transparent, created_at AS createdAt FROM media`;
const fromRow = (row: Record<string, unknown>) => ({
  ...row,
  widths: JSON.parse(row.widths as string),
  illustrative: row.illustrative === 1,
  transparent: row.transparent === 1,
});

async function loadMedia(db: D1Database, id: string) {
  const row = await db.prepare(`SELECT ${columns} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  if (!row) throw notFound();
  return fromRow(row);
}

/** Everything that shows the photo, including drafts and trash. */
const usedIn = (db: D1Database, id: string) =>
  db
    .prepare(
      `SELECT 'project' AS type, CAST(id AS TEXT) AS id, title FROM projects
         WHERE cover_media_id = ?1 OR EXISTS (SELECT 1 FROM json_tree(json_array(json(challenge), json(solution), json(gallery))) WHERE atom = ?1)
       UNION ALL
       SELECT 'post', CAST(id AS TEXT), title FROM posts
         WHERE cover_media_id = ?1 OR EXISTS (SELECT 1 FROM json_tree(posts.body) WHERE atom = ?1)
       UNION ALL
       SELECT 'service', slug, title FROM services
         WHERE photo_media_id = ?1 OR EXISTS (SELECT 1 FROM json_tree(services.page) WHERE atom = ?1)
       UNION ALL
       SELECT 'page', slug, title FROM pages
         WHERE hero_media_id = ?1
            OR EXISTS (SELECT 1 FROM json_tree(coalesce(pages.draft, 'null')) WHERE atom = ?1)
            OR EXISTS (SELECT 1 FROM page_sections, json_tree(page_sections.content) WHERE page_slug = pages.slug AND atom = ?1)`,
    )
    .bind(id)
    .all<{ type: string; id: string; title: string }>()
    .then(({ results }) => results);

/**
 * Photos are static files of the website (energo-sys-ui/public/media), so the panel can neither
 * add nor remove them until there is photo storage. The removed R2 version is in Git: 39104ad.
 */
const readOnly = (): never => {
  throw new ApiFailure(503, 'media_read_only', 'Ngarkimi dhe fshirja e fotove janë çaktivizuar përkohësisht.');
};

export const media = new Hono<AppEnv>()
  .get('/', async (c) => {
    const query = readQuery(c, mediaListQuery);
    const matching = `${searchable('alt')} LIKE ?1 ESCAPE '\\' OR ${searchable('file_name')} LIKE ?1 ESCAPE '\\'`;
    const pattern = likePattern(query.search);
    const [items, total] = await c.env.DB.batch<Record<string, unknown>>([
      c.env.DB.prepare(
        `SELECT ${columns} WHERE ${matching} ORDER BY created_at DESC, id LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`,
      ).bind(pattern),
      c.env.DB.prepare(`SELECT count(*) AS total FROM media WHERE ${matching}`).bind(pattern),
    ]);
    return c.json({ items: items!.results.map(fromRow), total: total!.results[0]!.total, page: query.page, pageSize: PAGE_SIZE });
  })
  .post('/', readOnly)
  .get('/:id', async (c) => {
    const id = c.req.param('id');
    return c.json({ ...(await loadMedia(c.env.DB, id)), usedIn: await usedIn(c.env.DB, id) });
  })
  // Lists know only the photo id, and a small photo has no 480-pixel copy.
  .get('/:id/thumb', async (c) => {
    const { widths } = (await loadMedia(c.env.DB, c.req.param('id'))) as unknown as { widths: number[] };
    return c.redirect(`${c.env.SITE_URL}/media/${c.req.param('id')}/${widths[0]}.webp`);
  })
  .get('/:id/:file{\\d+\\.webp}', (c) => c.redirect(`${c.env.SITE_URL}/media/${c.req.param('id')}/${c.req.param('file')}`))
  .patch('/:id', async (c) => {
    const id = c.req.param('id');
    const input = await readJson(c, mediaUpdateSchema);
    await loadMedia(c.env.DB, id);
    await transact(c.env.DB, [
      c.env.DB.prepare('UPDATE media SET alt = ?, illustrative = ? WHERE id = ?').bind(input.alt, Number(input.illustrative), id),
      audit(c, 'update', 'media', id, { alt: input.alt, illustrative: input.illustrative }),
    ]);
    return c.json(await loadMedia(c.env.DB, id));
  })
  .delete('/:id', readOnly);
