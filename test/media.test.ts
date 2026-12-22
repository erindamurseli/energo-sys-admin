import { beforeAll, expect, it } from 'vitest';
import { count, env, photoFiles, prepareDatabase, send } from './client.ts';
import headers from '../public/_headers?raw';

beforeAll(prepareDatabase);

const listed = async () => (await send('GET', '/media')).data.items as { id: string; widths: number[] }[];

it('lists, searches and edits the existing photos', async () => {
  const { data } = await send('GET', '/media');
  expect(data.total).toBe(17);
  const { id } = data.items[0];
  const saved = await send('PATCH', `/media/${id}`, { body: { alt: 'Tekst i ri', illustrative: false } });
  expect(saved.data).toMatchObject({ alt: 'Tekst i ri', illustrative: false });
  expect((await send('GET', '/media?search=tekst')).data.total).toBe(1);
  expect((await send('PATCH', `/media/${id}`, { body: { alt: ' ', illustrative: false } })).data.error.fields).toHaveProperty('alt');
});

it('shows photos from the website, where every file exists', async () => {
  for (const { id, widths } of await listed()) {
    const thumb = await send('GET', `/media/${id}/thumb`);
    expect([thumb.status, thumb.headers.get('location')]).toEqual([302, `${env.SITE_URL}/media/${id}/${widths[0]}.webp`]);
    const files = [...widths.map((width) => `${width}.webp`), 'og.jpg'];
    expect(photoFiles).toEqual(expect.arrayContaining(files.map((file) => `${id}/${file}`)));
  }
  expect((await send('GET', '/media/kamera-sigurie/850.webp')).headers.get('location')).toBe(`${env.SITE_URL}/media/kamera-sigurie/850.webp`);
  expect((await send('GET', '/media/nope/thumb')).status).toBe(404);
});

const base64 = (start: string) => btoa(start.padEnd(48, '\0'));
const WEBP = base64('RIFF\0\0\0\0WEBPVP8 ');
const JPEG = base64('\xff\xd8\xff\xe0');
/** What the browser sends after resizing a photo of this width. */
const upload = (width = 2400, changes: object = {}) => ({
  fileName: 'Kamera në Hyrje!.JPG', width, height: 1600, transparent: false, alt: 'Kamera në hyrje', illustrative: false,
  files: [
    ...[480, 850, 1400].filter((step) => step < width).concat(width).slice(0, 3).map((step) => ({ name: `${step}.webp`, type: 'image/webp', data: WEBP })),
    { name: 'og.jpg', type: 'image/jpeg', data: JPEG },
  ],
  ...changes,
});

it('saves a photo from the computer, keeps it while it is used, then deletes it with its files', async () => {
  const { status, data } = await send('POST', '/media', { body: upload() });
  expect(status, JSON.stringify(data)).toBe(201);
  expect(data.id).toMatch(/^kamera-ne-hyrje-[0-9a-f]{8}$/);
  expect(data).toMatchObject({ width: 2400, widths: [480, 850, 1400], uploaded: true, illustrative: false });
  const files = `SELECT count(*) AS n FROM media_files WHERE media_id = '${data.id}'`;
  expect(await count(files)).toBe(4);
  expect((await send('GET', `/media/${data.id}/thumb`)).headers.get('location')).toBe(`${env.SITE_URL}/media/${data.id}/480.webp`);

  await env.DB.prepare('UPDATE projects SET cover_media_id = ? WHERE id = 1').bind(data.id).run();
  expect((await send('DELETE', `/media/${data.id}`)).data.error.code).toBe('in_use');
  await env.DB.prepare("UPDATE projects SET cover_media_id = 'kamera-sigurie' WHERE id = 1").run();
  expect((await send('DELETE', `/media/${data.id}`)).status).toBe(204);
  expect(await count(files)).toBe(0);
});

it('stores a small photo at its own width', async () => {
  const { data } = await send('POST', '/media', { body: upload(300) });
  expect(data.widths).toEqual([300]);
  expect((await send('DELETE', `/media/${data.id}`)).status).toBe(204);
});

it('refuses anything that is not a complete, real photo', async () => {
  const { files } = upload();
  const html = btoa('<html><script>alert(1)</script></html>');
  const wrong = [
    { files: files.slice(1) },
    { files: [{ ...files[0], data: html }, ...files.slice(1)] },
    { files: [{ ...files[0], type: 'image/svg+xml' }, ...files.slice(1)] },
    { files: [{ ...files[0], name: '../x.webp' }, ...files.slice(1)] },
    { files: [{ ...files[0], data: 'nuk është base64' }, ...files.slice(1)] },
    { alt: ' ' },
  ];
  for (const changes of wrong) expect((await send('POST', '/media', { body: upload(2400, changes) })).status, JSON.stringify(changes)).toBe(422);
  expect((await send('POST', '/media', { body: upload(2400, { fileName: 'a'.repeat(8_000_000) }) })).status).toBe(413);
  expect((await send('POST', '/media', { body: upload(), headers: { Cookie: null } })).status).toBe(401);
  expect(await count('SELECT count(*) AS n FROM media')).toBe(17);
});

it('never deletes a photo that belongs to the website', async () => {
  expect((await send('DELETE', '/media/kamera-sigurie')).data.error.code).toBe('built_in');
});

it('knows where every photo is used', async () => {
  for (const { id } of await listed()) {
    expect((await send('GET', `/media/${id}`)).data.usedIn.length, id).toBeGreaterThan(0);
  }
});

// The photos are redirected to the website, and the browser checks the address after the redirect too.
it('lets the browser load photos from the website', () => {
  const images = headers.match(/img-src ([^;]+)/)?.[1]?.split(' ');
  expect(images).toContain(new URL(env.SITE_URL).origin);
});
