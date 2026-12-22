import { Hono } from 'hono';
import { serviceSchema, versionSchema } from '../../shared/schemas.ts';
import { missingPhotos } from '../db/content.ts';
import { audit, NOW, transact, versionGuard } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { invalid, notFound } from '../errors.ts';
import { readJson } from '../input.ts';

async function loadService(db: D1Database, slug: string) {
  const row = await db.prepare('SELECT * FROM services WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  if (!row) throw notFound();
  return {
    slug: row.slug,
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

/** Edit only: adding or removing a service would also change the menu and page addresses. */
export const services = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT slug, title, label, icon, menu_text AS menuText, photo_media_id AS photoId, updated_at AS updatedAt
       FROM services ORDER BY sort_order`,
    ).all();
    return c.json(results);
  })
  .get('/:slug', async (c) => c.json(await loadService(c.env.DB, c.req.param('slug'))))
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
