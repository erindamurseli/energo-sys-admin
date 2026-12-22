import type { ContentListQuery, Status } from '../../shared/schemas.ts';
import type { AppContext } from '../env.ts';
import { ApiFailure, invalid, notFound } from '../errors.ts';
import { audit, likePattern, NOW, PAGE_SIZE, searchable, transact, versionGuard } from './shared.ts';

/** What projects and articles have in common: lists, trash, and checks before saving. */

export type ContentTable = 'projects' | 'posts';
const categoryType = { projects: 'project', posts: 'blog' } as const;
const listOrder = {
  projects: 'item.sort_order, item.id',
  posts: 'item.published_on DESC, item.sort_order, item.id',
} as const;

export async function listContent(db: D1Database, table: ContentTable, query: ContentListQuery) {
  const filters = [`(${searchable('item.title')} LIKE ?1 ESCAPE '\\' OR item.slug LIKE ?1 ESCAPE '\\')`];
  const values: (string | number)[] = [likePattern(query.search)];
  if (query.category) {
    filters.push('item.category_id = ?2');
    values.push(query.category);
  }
  const inStatus = {
    all: 'item.deleted_at IS NULL',
    draft: "item.deleted_at IS NULL AND item.status = 'draft'",
    published: "item.deleted_at IS NULL AND item.status = 'published'",
    trash: 'item.deleted_at IS NOT NULL',
  };
  const matching = filters.join(' AND ');
  const date = table === 'posts' ? 'item.published_on' : 'NULL';

  const [rows, counts] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        `SELECT item.id, item.slug, item.title, item.status, item.is_example, item.cover_media_id, item.service_slug,
                ${date} AS published_on, item.updated_at, item.deleted_at, item.version, category.name AS category
         FROM ${table} AS item LEFT JOIN categories AS category ON category.id = item.category_id
         WHERE ${matching} AND ${inStatus[query.status]}
         ORDER BY ${listOrder[table]} LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`,
      )
      .bind(...values),
    db
      .prepare(
        `SELECT ${Object.entries(inStatus)
          .map(([name, condition]) => `count(CASE WHEN ${condition} THEN 1 END) AS "${name}"`)
          .join(', ')} FROM ${table} AS item WHERE ${matching}`,
      )
      .bind(...values),
  ]);

  const totals = counts!.results[0] as Record<ContentListQuery['status'], number>;
  return {
    items: rows!.results.map((row) => ({
      id: row.id as number,
      slug: row.slug as string,
      title: row.title as string,
      status: row.status as Status,
      isExample: row.is_example === 1,
      coverId: row.cover_media_id as string | null,
      category: row.category as string | null,
      serviceSlug: row.service_slug as string | null,
      publishedOn: row.published_on as string | null,
      updatedAt: row.updated_at as string,
      deletedAt: row.deleted_at as string | null,
      version: row.version as number,
    })),
    counts: totals,
    total: totals[query.status],
    page: query.page,
    pageSize: PAGE_SIZE,
  };
}

export async function findContent(db: D1Database, table: ContentTable, id: number) {
  const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  if (!row) throw notFound();
  return row;
}

/** Checks what the database cannot: category type, and photos referenced inside JSON. */
export async function checkReferences(
  db: D1Database,
  table: ContentTable,
  input: { categoryId: number | null; serviceSlug: string | null },
  photoIds: Record<string, string | null>,
) {
  const errors: Record<string, string> = {};
  const [category, service] = await db.batch([
    db.prepare('SELECT 1 FROM categories WHERE id = ? AND type = ?').bind(input.categoryId, categoryType[table]),
    db.prepare('SELECT 1 FROM services WHERE slug = ?').bind(input.serviceSlug),
  ]);
  if (input.categoryId !== null && !category!.results.length) errors.categoryId = 'Kjo kategori nuk ekziston.';
  if (input.serviceSlug !== null && !service!.results.length) errors.serviceSlug = 'Ky shërbim nuk ekziston.';
  Object.assign(errors, await missingPhotos(db, photoIds));
  if (Object.keys(errors).length) throw invalid(errors);
}

/** `photoIds` maps a field path to the media id used there. */
export async function missingPhotos(db: D1Database, photoIds: Record<string, string | null>) {
  const used = Object.entries(photoIds).filter((entry): entry is [string, string] => entry[1] !== null);
  if (!used.length) return {};
  const { results } = await db
    .prepare('SELECT id FROM media WHERE id IN (SELECT value FROM json_each(?))')
    .bind(JSON.stringify(used.map(([, id]) => id)))
    .all<{ id: string }>();
  const known = new Set(results.map((row) => row.id));
  return Object.fromEntries(used.filter(([, id]) => !known.has(id)).map(([path]) => [path, 'Kjo foto nuk ekziston më.']));
}

/** A published address may be linked or indexed, so it stays fixed while published. */
export function checkEditable(row: Record<string, unknown>, input: { slug: string }) {
  if (row.deleted_at !== null) throw new ApiFailure(409, 'in_trash', 'Rikthejeni nga koshi para se ta ndryshoni.');
  if (row.status === 'published' && row.slug !== input.slug) {
    throw invalid({ slug: 'Adresa nuk ndryshohet sa kohë është e publikuar. Kalojeni fillimisht në draft.' });
  }
}

/** Trashed items become drafts, so restoring one never republishes it by surprise. */
export async function trashContent(c: AppContext, table: ContentTable, id: number) {
  const row = await findContent(c.env.DB, table, id);
  if (row.deleted_at !== null) return;
  await transact(c.env.DB, [
    c.env.DB.prepare(
      `UPDATE ${table} SET deleted_at = ${NOW}, status = 'draft', version = version + 1, updated_at = ${NOW} WHERE id = ?`,
    ).bind(id),
    audit(c, 'trash', table, id, { title: row.title, wasStatus: row.status }),
  ]);
}

export async function restoreContent(c: AppContext, table: ContentTable, id: number) {
  const row = await findContent(c.env.DB, table, id);
  if (row.deleted_at === null) return;
  await transact(c.env.DB, [
    c.env.DB.prepare(
      `UPDATE ${table} SET deleted_at = NULL, version = version + 1, updated_at = ${NOW} WHERE id = ?`,
    ).bind(id),
    audit(c, 'restore', table, id, { title: row.title }),
  ]);
}

type Columns = Record<string, string | number | null>;

/** `extra` receives nothing but runs in the same transaction, after the row exists. */
export async function insertContent(c: AppContext, table: ContentTable, slug: string, columns: Columns, extra: D1PreparedStatement[] = []) {
  const db = c.env.DB;
  const names = Object.keys(columns);
  await transact(db, [
    db
      .prepare(
        `INSERT INTO ${table} (${names.join(', ')}, sort_order)
         VALUES (${names.map(() => '?').join(', ')}, (SELECT coalesce(min(sort_order), 0) - 1 FROM ${table}))`,
      )
      .bind(...Object.values(columns)),
    ...extra,
    audit(c, 'create', table, { slug }, { title: columns.title, status: columns.status }),
  ]);
  return (await db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).bind(slug).first<number>('id'))!;
}

export async function updateContent(
  c: AppContext,
  table: ContentTable,
  id: number,
  version: number,
  columns: Columns,
  previousStatus: unknown,
  extra: D1PreparedStatement[] = [],
) {
  const db = c.env.DB;
  const names = Object.keys(columns);
  await transact(db, [
    versionGuard(db, table, 'id', id, version),
    db
      .prepare(`UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(', ')}, version = version + 1, updated_at = ${NOW} WHERE id = ?`)
      .bind(...Object.values(columns), id),
    ...extra,
    audit(c, 'update', table, id, { title: columns.title, status: columns.status, wasStatus: previousStatus }),
  ]);
}
