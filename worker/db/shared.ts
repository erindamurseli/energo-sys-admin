import type { AppContext } from '../env.ts';
import { fromDatabase } from '../errors.ts';

export const PAGE_SIZE = 20;
export const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ', 'now')";

/** Case- and accent-insensitive for Albanian: "ndricim" finds "Ndriçim". */
export const searchable = (column: string) =>
  `replace(replace(replace(replace(lower(${column}), 'ë', 'e'), 'Ë', 'e'), 'ç', 'c'), 'Ç', 'c')`;

export function likePattern(search: string): string {
  const plain = search.toLowerCase().replaceAll('ë', 'e').replaceAll('ç', 'c');
  return `%${plain.replace(/[\\%_]/g, '\\$&')}%`;
}

/** Runs the statements as one transaction: all of them, or none. */
export async function transact(db: D1Database, statements: D1PreparedStatement[]) {
  try {
    return await db.batch(statements);
  } catch (error) {
    throw fromDatabase(error);
  }
}

/**
 * First statement of an update. If the row is missing or has moved past `version`, json()
 * fails on purpose, which rolls back the whole batch; `fromDatabase` reports a conflict.
 */
export function versionGuard(db: D1Database, table: string, keyColumn: string, key: string | number, version: number) {
  return db
    .prepare(
      `SELECT json(CASE WHEN EXISTS (SELECT 1 FROM ${table} WHERE ${keyColumn} = ? AND version = ?) THEN '1' ELSE 'conflict' END)`,
    )
    .bind(key, version);
}

/** A `{ slug }` or `{ email }` key looks the new row's id up, for rows created in the same batch. */
export function audit(
  c: AppContext,
  action: string,
  entity: 'pages' | 'projects' | 'posts' | 'categories' | 'tags' | 'services' | 'leads' | 'media' | 'settings' | 'users',
  key: string | number | { slug: string } | { email: string },
  details?: Record<string, unknown>,
) {
  const [column, value] = typeof key === 'object' ? Object.entries(key)[0]! : [null, String(key)];
  const idExpression = column ? `(SELECT CAST(max(id) AS TEXT) FROM ${entity} WHERE ${column} = ?)` : '?';
  return c.env.DB.prepare(
    `INSERT INTO audit_log (actor_email, action, entity, entity_id, details) VALUES (?, ?, ?, ${idExpression}, ?)`,
  ).bind(c.var.user.email, action, entity, value, details ? JSON.stringify(details) : null);
}
