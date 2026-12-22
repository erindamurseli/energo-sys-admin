import { Hono } from 'hono';
import { contentListQuery, orderSchema, projectSchema, versionSchema, type ProjectInput } from '../../shared/schemas.ts';
import { checkEditable, checkReferences, findContent, insertContent, listContent, restoreContent, trashContent, updateContent } from '../db/content.ts';
import { audit, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { readId, readJson, readQuery } from '../input.ts';

const toColumns = (input: ProjectInput) => ({
  slug: input.slug,
  status: input.status,
  title: input.title,
  category_id: input.categoryId,
  service_slug: input.serviceSlug,
  summary: input.summary,
  is_example: Number(input.isExample),
  client: input.client,
  location: input.location,
  year: input.year,
  cover_media_id: input.coverId,
  overview: JSON.stringify(input.overview),
  challenge: JSON.stringify(input.challenge),
  solution: JSON.stringify(input.solution),
  steps: JSON.stringify(input.steps),
  specs: JSON.stringify(input.specs),
  gallery: JSON.stringify(input.gallery),
  seo_title: input.seoTitle,
  seo_description: input.seoDescription,
});

const json = (value: unknown) => JSON.parse(value as string);
const fromRow = (row: Record<string, unknown>) => ({
  id: row.id,
  version: row.version,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at,
  slug: row.slug,
  status: row.status,
  title: row.title,
  categoryId: row.category_id,
  serviceSlug: row.service_slug,
  summary: row.summary,
  isExample: row.is_example === 1,
  client: row.client,
  location: row.location,
  year: row.year,
  coverId: row.cover_media_id,
  overview: json(row.overview),
  challenge: json(row.challenge),
  solution: json(row.solution),
  steps: json(row.steps),
  specs: json(row.specs),
  gallery: json(row.gallery),
  seoTitle: row.seo_title,
  seoDescription: row.seo_description,
});

const photosOf = (input: ProjectInput) => ({
  coverId: input.coverId,
  'challenge.photo': input.challenge.photo,
  'solution.photo': input.solution.photo,
  ...Object.fromEntries(input.gallery.map((id, index) => [`gallery.${index}`, id])),
});

export const projects = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listContent(c.env.DB, 'projects', readQuery(c, contentListQuery))))
  .post('/', async (c) => {
    const input = await readJson(c, projectSchema);
    await checkReferences(c.env.DB, 'projects', input, photosOf(input));
    const id = await insertContent(c, 'projects', input.slug, toColumns(input));
    return c.json(fromRow(await findContent(c.env.DB, 'projects', id)), 201);
  })
  .put('/order', async (c) => {
    const { ids } = await readJson(c, orderSchema);
    const db = c.env.DB;
    const { results } = await db.prepare('SELECT id FROM projects WHERE deleted_at IS NULL').all<{ id: number }>();
    const current = new Set(results.map((row) => row.id));
    if (new Set(ids).size !== ids.length || ids.length !== current.size || !ids.every((id) => current.has(id))) {
      throw new ApiFailure(409, 'conflict', 'Lista e projekteve ka ndryshuar. Rifreskoni faqen.');
    }
    await transact(db, [
      db
        .prepare('UPDATE projects SET sort_order = (SELECT key FROM json_each(?1) WHERE value = projects.id) WHERE deleted_at IS NULL')
        .bind(JSON.stringify(ids)),
      audit(c, 'reorder', 'projects', 'all'),
    ]);
    return c.body(null, 204);
  })
  .get('/:id', async (c) => c.json(fromRow(await findContent(c.env.DB, 'projects', readId(c)))))
  .put('/:id', async (c) => {
    const id = readId(c);
    const { version, ...input } = await readJson(c, projectSchema.safeExtend({ version: versionSchema }));
    const row = await findContent(c.env.DB, 'projects', id);
    checkEditable(row, input);
    await checkReferences(c.env.DB, 'projects', input, photosOf(input));
    await updateContent(c, 'projects', id, version, toColumns(input), row.status);
    return c.json(fromRow(await findContent(c.env.DB, 'projects', id)));
  })
  .delete('/:id', async (c) => {
    await trashContent(c, 'projects', readId(c));
    return c.body(null, 204);
  })
  .post('/:id/restore', async (c) => {
    await restoreContent(c, 'projects', readId(c));
    return c.body(null, 204);
  });
