import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { fieldErrors, mediaListQuery, mediaUpdateSchema } from '../../shared/schemas.ts';
import { audit, likePattern, PAGE_SIZE, searchable, transact } from '../db/shared.ts';
import type { AppEnv } from '../env.ts';
import { ApiFailure, invalid, notFound } from '../errors.ts';
import { preparePhoto } from '../images.ts';
import { readJson, readQuery } from '../input.ts';

const MAX_UPLOAD = 15 * 1024 * 1024;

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
      maxSize: MAX_UPLOAD,
      onError: () => {
        throw new ApiFailure(413, 'too_large', 'Fotoja është më e madhe se 15 MB.');
      },
    }),
    async (c) => {
      const form = await c.req.formData().catch(() => {
        throw new ApiFailure(400, 'bad_form', 'Kërkesa nuk u lexua dot.');
      });
      const file = form.get('file');
      if (!(file instanceof File)) throw invalid({ file: 'Zgjidhni një foto.' });
      const details = mediaUpdateSchema.safeParse({ alt: form.get('alt'), illustrative: form.get('illustrative') === 'true' });
      if (!details.success) throw invalid(fieldErrors(details.error));

      const photo = await preparePhoto(c.env.IMAGES, await file.arrayBuffer());
      const id = newId(file.name);
      const keys = photo.files.map(({ name }) => `${id}/${name}`);
      try {
        await Promise.all(
          photo.files.map(({ name, type, data }) => c.env.MEDIA.put(`${id}/${name}`, data, { httpMetadata: { contentType: type } })),
        );
        await transact(c.env.DB, [
          c.env.DB.prepare(
            'INSERT INTO media (id, file_name, mime_type, width, height, size_bytes, widths, alt, illustrative, transparent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ).bind(
            id, file.name.slice(0, 200), photo.mimeType, photo.width, photo.height, file.size,
            JSON.stringify(photo.widths), details.data.alt, Number(details.data.illustrative), Number(photo.transparent),
          ),
          audit(c, 'create', 'media', id, { fileName: file.name.slice(0, 200) }),
        ]);
      } catch (error) {
        await c.env.MEDIA.delete(keys);
        throw error;
      }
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
    return c.redirect(`/api/media/${c.req.param('id')}/${widths[0]}.webp`);
  })
  .get('/:id/:file{(?:\\d+\\.webp|og\\.jpg)}', async (c) => {
    const object = await c.env.MEDIA.get(`${c.req.param('id')}/${c.req.param('file')}`);
    if (!object) throw notFound();
    return c.body(object.body, 200, {
      'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'private, max-age=31536000, immutable',
      ETag: object.httpEtag,
    });
  })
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
    const { fileName, widths } = (await loadMedia(c.env.DB, id)) as unknown as { fileName: string; widths: number[] };
    const uses = await usedIn(c.env.DB, id);
    if (uses.length) {
      throw new ApiFailure(409, 'in_use', `Fotoja përdoret te: ${uses.map((item) => item.title).join(', ')}. Hiqeni prej andej para se ta fshini.`);
    }
    await transact(c.env.DB, [
      c.env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id),
      audit(c, 'delete', 'media', id, { fileName }),
    ]);
    await c.env.MEDIA.delete([...widths.map((width) => `${id}/${width}.webp`), `${id}/og.jpg`]);
    return c.body(null, 204);
  });
