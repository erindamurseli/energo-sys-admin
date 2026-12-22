import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { MAX_FILE_TEXT, uploadWidths } from '../../shared/photo-sizes.ts';
import { mediaListQuery, mediaUpdateSchema, mediaUploadSchema, type MediaUpload } from '../../shared/schemas.ts';
import { audit, likePattern, PAGE_SIZE, searchable, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure, invalid, notFound } from '../errors.ts';
import { readJson, readQuery } from '../input.ts';

const columns = `id, file_name AS fileName, mime_type AS mimeType, width, height, size_bytes AS sizeBytes,
  widths, alt, illustrative, transparent, created_at AS createdAt,
  EXISTS (SELECT 1 FROM media_files WHERE media_id = media.id) AS uploaded FROM media`;
const fromRow = (row: Record<string, unknown>) => ({
  ...row,
  widths: JSON.parse(row.widths as string),
  illustrative: row.illustrative === 1,
  transparent: row.transparent === 1,
  uploaded: row.uploaded === 1,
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

/** Random ending: a deleted photo's address is never reused, so files can be cached forever. */
function newId(fileName: string) {
  const name = fileName
    .replace(/\.[^.]*$/, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '');
  return `${name || 'foto'}-${crypto.randomUUID().slice(0, 8)}`;
}

/** The first bytes decide what a file is, not the type it was sent with. */
function hasTypeOf({ type, data }: MediaUpload['files'][number]) {
  const start = data.length >= 16 ? atob(data.slice(0, 16)) : '';
  if (type === 'image/webp') return start.startsWith('RIFF') && start.endsWith('WEBP');
  return start.startsWith(type === 'image/png' ? '\x89PNG\r\n\x1a\n' : '\xff\xd8\xff');
}

/** Every size the website will ask for, and nothing else. */
function isComplete({ files, width }: MediaUpload) {
  const expected = [...uploadWidths(width).map((step) => `${step}.webp`), 'og.jpg'];
  return files.length === expected.length && files.every((file, index) => file.name === expected[index] && hasTypeOf(file));
}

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
  .post(
    '/',
    bodyLimit({
      maxSize: 4 * MAX_FILE_TEXT,
      onError: () => {
        throw new ApiFailure(413, 'too_large', 'Fotoja është shumë e madhe.');
      },
    }),
    async (c) => {
      const photo = await readJson(c, mediaUploadSchema);
      if (!isComplete(photo)) throw invalid({ file: 'Fotoja nuk u lexua dot. Provoni një foto tjetër.' });
      const id = newId(photo.fileName);
      const widths = uploadWidths(photo.width);
      const size = photo.files.reduce((total, { data }) => total + Math.floor((data.length * 3) / 4), 0);
      await transact(c.env.DB, [
        c.env.DB.prepare(
          'INSERT INTO media (id, file_name, mime_type, width, height, size_bytes, widths, alt, illustrative, transparent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(
          id, photo.fileName, photo.files[0]!.type, photo.width, photo.height, size,
          JSON.stringify(widths), photo.alt, Number(photo.illustrative), Number(photo.transparent),
        ),
        ...photo.files.map(({ name, type, data }) =>
          c.env.DB.prepare('INSERT INTO media_files (media_id, name, mime_type, data) VALUES (?, ?, ?, ?)').bind(id, name, type, data),
        ),
        audit(c, 'create', 'media', id, { fileName: photo.fileName }),
      ]);
      return c.json(await loadMedia(c.env.DB, id), 201);
    },
  )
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
  .delete('/:id', async (c) => {
    const id = c.req.param('id');
    const { fileName, uploaded } = (await loadMedia(c.env.DB, id)) as unknown as { fileName: string; uploaded: boolean };
    if (!uploaded) throw new ApiFailure(409, 'built_in', 'Kjo foto është pjesë e faqes dhe nuk fshihet nga paneli.');
    const uses = await usedIn(c.env.DB, id);
    if (uses.length) {
      throw new ApiFailure(409, 'in_use', `Fotoja përdoret te: ${uses.map((item) => item.title).join(', ')}. Hiqeni prej andej para se ta fshini.`);
    }
    await transact(c.env.DB, [
      // Its files in media_files go with it.
      c.env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id),
      audit(c, 'delete', 'media', id, { fileName }),
    ]);
    return c.body(null, 204);
  });
