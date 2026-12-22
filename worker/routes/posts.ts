import { Hono } from 'hono';
import { contentListQuery, postSchema, versionSchema, type PostInput } from '../../shared/schemas.ts';
import { checkEditable, checkReferences, findContent, insertContent, listContent, restoreContent, trashContent, updateContent } from '../db/content.ts';
import type { AppEnv } from '../env.ts';
import { invalid } from '../errors.ts';
import { readId, readJson, readQuery } from '../input.ts';

const toColumns = (input: PostInput) => ({
  slug: input.slug,
  status: input.status,
  title: input.title,
  category_id: input.categoryId,
  service_slug: input.serviceSlug,
  summary: input.summary,
  description: input.description,
  is_example: Number(input.isExample),
  published_on: input.publishedOn,
  author: input.author,
  cover_media_id: input.coverId,
  body: JSON.stringify(input.body),
  seo_title: input.seoTitle,
  seo_description: input.seoDescription,
});

async function loadPost(db: D1Database, id: number) {
  const row = await findContent(db, 'posts', id);
  const { results } = await db.prepare('SELECT tag_id FROM post_tags WHERE post_id = ? ORDER BY tag_id').bind(id).all<{ tag_id: number }>();
  return {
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
    description: row.description,
    isExample: row.is_example === 1,
    publishedOn: row.published_on,
    author: row.author,
    coverId: row.cover_media_id,
    body: JSON.parse(row.body as string),
    tagIds: results.map((tag) => tag.tag_id),
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
}

async function check(db: D1Database, input: PostInput) {
  const photos: Record<string, string | null> = { coverId: input.coverId };
  input.body.forEach((block, index) => {
    if (block.type === 'photos') block.photos.forEach((id, position) => (photos[`body.${index}.photos.${position}`] = id));
  });
  await checkReferences(db, 'posts', input, photos);
  const known = await db
    .prepare('SELECT count(*) AS total FROM tags WHERE id IN (SELECT value FROM json_each(?))')
    .bind(JSON.stringify(input.tagIds))
    .first<number>('total');
  if (known !== new Set(input.tagIds).size) throw invalid({ tagIds: 'Një nga etiketat nuk ekziston më.' });
}

const addTags = (db: D1Database, slug: string, tagIds: number[]) =>
  db
    .prepare('INSERT INTO post_tags (post_id, tag_id) SELECT DISTINCT posts.id, tag.value FROM posts, json_each(?) AS tag WHERE posts.slug = ?')
    .bind(JSON.stringify(tagIds), slug);

export const posts = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listContent(c.env.DB, 'posts', readQuery(c, contentListQuery))))
  .post('/', async (c) => {
    const input = await readJson(c, postSchema);
    await check(c.env.DB, input);
    const id = await insertContent(c, 'posts', input.slug, toColumns(input), [addTags(c.env.DB, input.slug, input.tagIds)]);
    return c.json(await loadPost(c.env.DB, id), 201);
  })
  .get('/:id', async (c) => c.json(await loadPost(c.env.DB, readId(c))))
  .put('/:id', async (c) => {
    const id = readId(c);
    const db = c.env.DB;
    const { version, ...input } = await readJson(c, postSchema.safeExtend({ version: versionSchema }));
    const row = await findContent(db, 'posts', id);
    checkEditable(row, input);
    await check(db, input);
    await updateContent(c, 'posts', id, version, toColumns(input), row.status, [
      db.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(id),
      addTags(db, input.slug, input.tagIds),
    ]);
    return c.json(await loadPost(db, id));
  })
  .delete('/:id', async (c) => {
    await trashContent(c, 'posts', readId(c));
    return c.body(null, 204);
  })
  .post('/:id/restore', async (c) => {
    await restoreContent(c, 'posts', readId(c));
    return c.body(null, 204);
  });
