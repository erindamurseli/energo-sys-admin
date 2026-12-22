import { Hono } from 'hono';
import { z } from 'zod';
import { isPageSlug, pageSchemas, photosIn, sectionKeys, type PageInput, type PageSlug } from '../../shared/pages.ts';
import { versionSchema } from '../../shared/schemas.ts';
import { missingPhotos } from '../db/content.ts';
import { audit, NOW, transact, versionGuard } from '../db/shared.ts';
import type { AppContext, AppEnv } from '../env.ts';
import { invalid, notFound } from '../errors.ts';
import { readJson } from '../input.ts';

/** `draft` = there are saved changes that visitors do not see yet. The live page stays online. */
const status = "CASE WHEN draft IS NULL THEN 'published' ELSE 'draft' END AS status";

function readSlug(c: AppContext): PageSlug {
  const slug = c.req.param('slug') ?? '';
  if (!isPageSlug(slug)) throw notFound();
  return slug;
}

/** The unpublished edit if there is one, otherwise what is live. */
async function loadPage(db: D1Database, slug: PageSlug) {
  const [pages, sections] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT *, ${status} FROM pages WHERE slug = ?`).bind(slug),
    db.prepare('SELECT key, content FROM page_sections WHERE page_slug = ?').bind(slug),
  ]);
  const row = pages!.results[0];
  if (!row) throw notFound();
  const live = {
    title: row.title,
    heroId: row.hero_media_id,
    sections: Object.fromEntries(sections!.results.map(({ key, content }) => [key, JSON.parse(content as string)])),
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
  return {
    slug,
    path: row.path,
    status: row.status,
    version: row.version,
    updatedAt: row.updated_at,
    ...(row.draft === null ? live : (JSON.parse(row.draft as string) as PageInput)),
  };
}

/** Pages can be edited, not added or removed: each one has its own layout on the site. */
export const pages = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT slug, path, coalesce(draft ->> '$.title', title) AS title, ${status}, updated_at AS updatedAt FROM pages ORDER BY sort_order`,
    ).all();
    return c.json(results);
  })
  .get('/:slug', async (c) => c.json(await loadPage(c.env.DB, readSlug(c))))
  .put('/:slug', async (c) => {
    const slug = readSlug(c);
    const db = c.env.DB;
    const { version, publish, ...input } = (await readJson(
      c,
      pageSchemas[slug].extend({ version: versionSchema, publish: z.boolean() }),
    )) as PageInput & { version: number; publish: boolean };
    const missing = await missingPhotos(db, { heroId: input.heroId, ...photosIn(input.sections) });
    if (Object.keys(missing).length) throw invalid(missing);

    const save = publish
      ? [
          db
            .prepare(
              `UPDATE pages SET title = ?, hero_media_id = ?, seo_title = ?, seo_description = ?, draft = NULL,
                      version = version + 1, updated_at = ${NOW} WHERE slug = ?`,
            )
            .bind(input.title, input.heroId, input.seoTitle, input.seoDescription, slug),
          ...sectionKeys(slug).map((key) =>
            db
              .prepare(
                `INSERT INTO page_sections (page_slug, key, content) VALUES (?, ?, ?)
                 ON CONFLICT (page_slug, key) DO UPDATE SET content = excluded.content`,
              )
              .bind(slug, key, JSON.stringify(input.sections[key])),
          ),
        ]
      : [
          db
            .prepare(`UPDATE pages SET draft = ?, version = version + 1, updated_at = ${NOW} WHERE slug = ?`)
            .bind(JSON.stringify(input), slug),
        ];
    await transact(db, [
      versionGuard(db, 'pages', 'slug', slug, version),
      ...save,
      audit(c, publish ? 'publish' : 'save_draft', 'pages', slug, { title: input.title }),
    ]);
    return c.json(await loadPage(db, slug));
  })
  /** Drops the unpublished edit and returns the live content. */
  .post('/:slug/discard', async (c) => {
    const slug = readSlug(c);
    const db = c.env.DB;
    const { version } = await readJson(c, z.strictObject({ version: versionSchema }));
    await transact(db, [
      versionGuard(db, 'pages', 'slug', slug, version),
      db.prepare(`UPDATE pages SET draft = NULL, version = version + 1, updated_at = ${NOW} WHERE slug = ?`).bind(slug),
      audit(c, 'discard_draft', 'pages', slug),
    ]);
    return c.json(await loadPage(db, slug));
  });
