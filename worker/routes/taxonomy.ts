import { Hono } from 'hono';
import { categoryListQuery, categorySchema, categoryUpdateSchema, tagSchema, tagUpdateSchema } from '../../shared/schemas.ts';
import { audit, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { notFound } from '../errors.ts';
import { readId, readJson, readQuery } from '../input.ts';

// `count` includes drafts and trash, because those also block deletion.
const categoryList = `
  SELECT id, type, slug, name, description,
         (SELECT count(*) FROM projects WHERE category_id = categories.id) +
         (SELECT count(*) FROM posts WHERE category_id = categories.id) AS count
  FROM categories`;

async function requireRow(db: D1Database, table: 'categories' | 'tags', id: number) {
  const row = await db.prepare(`SELECT name FROM ${table} WHERE id = ?`).bind(id).first<{ name: string }>();
  if (!row) throw notFound();
  return row;
}

export const categories = new Hono<AppEnv>()
  .get('/', async (c) => {
    const { type } = readQuery(c, categoryListQuery);
    const { results } = await c.env.DB.prepare(`${categoryList} WHERE ?1 IS NULL OR type = ?1 ORDER BY type, sort_order, id`)
      .bind(type ?? null)
      .all();
    return c.json(results);
  })
  .post('/', async (c) => {
    const input = await readJson(c, categorySchema);
    const db = c.env.DB;
    const [created] = await transact(db, [
      db
        .prepare(
          `INSERT INTO categories (type, slug, name, description, sort_order)
           VALUES (?, ?, ?, ?, (SELECT coalesce(max(sort_order), 0) + 1 FROM categories)) RETURNING id`,
        )
        .bind(input.type, input.slug, input.name, input.description),
      audit(c, 'create', 'categories', { slug: input.slug }, { name: input.name, type: input.type }),
    ]);
    const { id } = created!.results[0] as { id: number };
    return c.json({ id, ...input, count: 0 }, 201);
  })
  .put('/:id', async (c) => {
    const id = readId(c);
    const input = await readJson(c, categoryUpdateSchema);
    const db = c.env.DB;
    await requireRow(db, 'categories', id);
    await transact(db, [
      db.prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?').bind(input.name, input.description, id),
      audit(c, 'update', 'categories', id, { name: input.name }),
    ]);
    return c.json(await db.prepare(`${categoryList} WHERE id = ?`).bind(id).first());
  })
  .delete('/:id', async (c) => {
    const id = readId(c);
    const { name } = await requireRow(c.env.DB, 'categories', id);
    await transact(c.env.DB, [
      c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id),
      audit(c, 'delete', 'categories', id, { name }),
    ]);
    return c.body(null, 204);
  });

const tagList = 'SELECT id, slug, name, (SELECT count(*) FROM post_tags WHERE tag_id = tags.id) AS count FROM tags';

export const tags = new Hono<AppEnv>()
  .get('/', async (c) => c.json((await c.env.DB.prepare(`${tagList} ORDER BY name`).all()).results))
  .post('/', async (c) => {
    const input = await readJson(c, tagSchema);
    const db = c.env.DB;
    const [created] = await transact(db, [
      db.prepare('INSERT INTO tags (slug, name) VALUES (?, ?) RETURNING id').bind(input.slug, input.name),
      audit(c, 'create', 'tags', { slug: input.slug }, { name: input.name }),
    ]);
    const { id } = created!.results[0] as { id: number };
    return c.json({ id, ...input, count: 0 }, 201);
  })
  .put('/:id', async (c) => {
    const id = readId(c);
    const input = await readJson(c, tagUpdateSchema);
    const db = c.env.DB;
    await requireRow(db, 'tags', id);
    await transact(db, [
      db.prepare('UPDATE tags SET name = ? WHERE id = ?').bind(input.name, id),
      audit(c, 'update', 'tags', id, { name: input.name }),
    ]);
    return c.json(await db.prepare(`${tagList} WHERE id = ?`).bind(id).first());
  })
  .delete('/:id', async (c) => {
    const id = readId(c);
    const { name } = await requireRow(c.env.DB, 'tags', id);
    await transact(c.env.DB, [
      c.env.DB.prepare('DELETE FROM tags WHERE id = ?').bind(id),
      audit(c, 'delete', 'tags', id, { name }),
    ]);
    return c.body(null, 204);
  });
