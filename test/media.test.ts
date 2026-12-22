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

it('refuses uploads and deletes while there is no photo storage', async () => {
  const form = new FormData();
  form.set('file', new File(['foto'], 'foto.jpg', { type: 'image/jpeg' }));
  form.set('alt', 'Kamera në hyrje');
  for (const refused of [await send('POST', '/media', { body: form }), await send('DELETE', '/media/kamera-sigurie')]) {
    expect([refused.status, refused.data.error.code]).toEqual([503, 'media_read_only']);
  }
  expect(await count('SELECT count(*) AS n FROM media')).toBe(17);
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
