import { Hono } from 'hono';
import { serviceDeleteSchema, serviceSchema, versionSchema } from '../../shared/schemas.ts';
import { missingPhotos } from '../db/content.ts';
import { audit, NOW, transact, versionGuard } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure, invalid, notFound } from '../errors.ts';
import { readJson } from '../input.ts';
import { requireAdmin } from '../middleware/auth.ts';

async function loadService(db: D1Database, slug: string) {
  const row = await db.prepare('SELECT * FROM services WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  if (!row) throw notFound();
  return {
    slug: row.slug,
    parentSlug: row.parent_slug as string | null,
    version: row.version,
    updatedAt: row.updated_at,
    title: row.title,
    label: row.label,
    icon: row.icon,
    menuText: row.menu_text,
    description: row.description,
    items: JSON.parse(row.items as string),
    photoId: row.photo_media_id,
    page: JSON.parse(row.page as string),
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
}

type Place = { type: 'project' | 'post' | 'service' | 'page'; id: string; title: string };

/**
 * Projects and articles of the service, including drafts and trash, and the pages inside it: the database refuses to
 * delete it while they point to it.
 */
const usedBy = (db: D1Database, slug: string) =>
  db
    .prepare(
      `SELECT 'project' AS type, CAST(id AS TEXT) AS id, title FROM projects WHERE service_slug = ?1
       UNION ALL
       SELECT 'post', CAST(id AS TEXT), title FROM posts WHERE service_slug = ?1
       UNION ALL
       SELECT 'service', slug, title FROM services WHERE parent_slug = ?1`,
    )
    .bind(slug)
    .all<Place>()
    .then(({ results }) => results);

/** A link as `/sherbimet/<slug>/`, or as `/<slug>/` in a text or a button. */
const hasLink = (content: string) => `(instr(${content}, ?1) OR instr(${content}, ?2) OR instr(${content}, ?3))`;

/** Texts and buttons with a link to the page of the service. */
const linkedFrom = (db: D1Database, slug: string) =>
  db
    .prepare(
      `SELECT 'page' AS type, slug AS id, title FROM pages
         WHERE ${hasLink("coalesce(draft, '')")} OR EXISTS (SELECT 1 FROM page_sections WHERE page_slug = pages.slug AND ${hasLink('content')})
       UNION ALL
       SELECT 'service', slug, title FROM services WHERE slug <> ?4 AND ${hasLink('page')}
       UNION ALL
       SELECT 'project', CAST(id AS TEXT), title FROM projects WHERE ${hasLink('(overview || challenge || solution || steps)')}
       UNION ALL
       SELECT 'post', CAST(id AS TEXT), title FROM posts WHERE ${hasLink('body')}`,
    )
    .bind(`/sherbimet/${slug}/`, `(/${slug}/`, `"/${slug}/`, slug)
    .all<Place>()
    .then(({ results }) => results);

/** Edit and delete. A new service needs a complete page, so the panel cannot add one yet. */
export const services = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT slug, parent_slug AS parentSlug, title, label, icon, menu_text AS menuText, photo_media_id AS photoId, updated_at AS updatedAt
       FROM services ORDER BY sort_order`,
    ).all();
    return c.json(results);
  })
  .get('/:slug', async (c) => c.json(await loadService(c.env.DB, c.req.param('slug'))))
  .get('/:slug/usage', async (c) => {
    const slug = c.req.param('slug');
    await loadService(c.env.DB, slug);
    const [users, links] = await Promise.all([usedBy(c.env.DB, slug), linkedFrom(c.env.DB, slug)]);
    return c.json({ usedBy: users, linkedFrom: links });
  })
  .delete('/:slug', requireAdmin, async (c) => {
    const slug = c.req.param('slug');
    const db = c.env.DB;
    const { moveTo } = await readJson(c, serviceDeleteSchema);
    const { title, parentSlug } = await loadService(db, slug);
    const [{ results }, users] = await Promise.all([
      db.prepare('SELECT slug, parent_slug AS parentSlug FROM services WHERE slug <> ?').bind(slug).all<{ slug: string; parentSlug: string | null }>(),
      usedBy(db, slug),
    ]);
    if (!parentSlug && !results.some((other) => !other.parentSlug)) throw new ApiFailure(409, 'last_service', 'Ky është shërbimi i fundit kryesor dhe nuk fshihet.');
    // Pages inside this service need another main service.
    const hasPages = users.some(({ type }) => type === 'service');
    const isValid = results.some((other) => other.slug === moveTo && !(hasPages && other.parentSlug));
    if (moveTo ? !isValid : users.length) throw invalid({ moveTo: 'Zgjidhni një shërbim.' });
    // Customer requests stay; the database only clears their service.
    await transact(db, [
      ...(moveTo
        ? [
            ...['projects', 'posts'].map((table) =>
              db.prepare(`UPDATE ${table} SET service_slug = ?, version = version + 1, updated_at = ${NOW} WHERE service_slug = ?`).bind(moveTo, slug),
            ),
            db.prepare('UPDATE services SET parent_slug = ? WHERE parent_slug = ?').bind(moveTo, slug),
          ]
        : []),
      db.prepare('DELETE FROM services WHERE slug = ?').bind(slug),
      audit(c, 'delete', 'services', slug, { title, movedTo: moveTo }),
    ]);
    return c.body(null, 204);
  })
  .put('/:slug', async (c) => {
    const slug = c.req.param('slug');
    const db = c.env.DB;
    const { version, ...input } = await readJson(c, serviceSchema.extend({ version: versionSchema }));
    await loadService(db, slug);
    const missing = await missingPhotos(db, {
      photoId: input.photoId,
      ...Object.fromEntries(input.page.highlights.map((item, index) => [`page.highlights.${index}.photo`, item.photo])),
    });
    if (Object.keys(missing).length) throw invalid(missing);
    await transact(db, [
      versionGuard(db, 'services', 'slug', slug, version),
      db
        .prepare(
          `UPDATE services SET title = ?, label = ?, icon = ?, menu_text = ?, description = ?, items = ?, photo_media_id = ?,
                  page = ?, seo_title = ?, seo_description = ?, version = version + 1, updated_at = ${NOW} WHERE slug = ?`,
        )
        .bind(
          input.title, input.label, input.icon, input.menuText, input.description, JSON.stringify(input.items),
          input.photoId, JSON.stringify(input.page), input.seoTitle, input.seoDescription, slug,
        ),
      audit(c, 'update', 'services', slug, { title: input.title }),
    ]);
    return c.json(await loadService(db, slug));
  });
