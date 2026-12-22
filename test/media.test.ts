import { beforeAll, expect, it } from 'vitest';
import { count, cutoutBytes, env, photoBytes, prepareDatabase, send } from './client.ts';

beforeAll(prepareDatabase);

function form(content: BlobPart, name: string, alt = 'Kamera në hyrje') {
  const data = new FormData();
  data.set('file', new File([content], name, { type: 'image/jpeg' }));
  data.set('alt', alt);
  data.set('illustrative', 'true');
  return data;
}

it('resizes, stores, serves, edits and deletes a photo', async () => {
  const { status, data } = await send('POST', '/media', { body: form(photoBytes, 'Kamera në Hyrje!.JPG') });
  expect(status, JSON.stringify(data)).toBe(201);
  expect(data.id).toMatch(/^kamera-ne-hyrje-[0-9a-f]{8}$/);
  expect(data).toMatchObject({ mimeType: 'image/webp', width: 2000, widths: [480, 850, 1400, 2000], illustrative: true, transparent: false });

  for (const width of data.widths) {
    const file = await send('GET', `/media/${data.id}/${width}.webp`);
    expect(file.headers.get('content-type')).toBe('image/webp');
    const info = await env.IMAGES.info(new Blob([file.data]).stream());
    expect('width' in info && info.width).toBe(width);
  }
  const preview = await env.IMAGES.info(new Blob([(await send('GET', `/media/${data.id}/og.jpg`)).data]).stream());
  expect(preview).toMatchObject({ format: 'image/jpeg', width: 1200, height: 630 });

  expect((await send('PATCH', `/media/${data.id}`, { body: { alt: 'Tekst i ri', illustrative: false } })).data).toMatchObject({ alt: 'Tekst i ri', illustrative: false });
  expect((await send('GET', '/media?search=tekst')).data.total).toBe(1);
  expect((await send('DELETE', `/media/${data.id}`)).status).toBe(204);
  expect((await env.MEDIA.list()).objects).toHaveLength(0);
});

it('refuses files that are not photos, whatever their name', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
  for (const content of [svg, 'tekst', '']) {
    expect((await send('POST', '/media', { body: form(content, 'foto.jpg') })).status).toBe(422);
  }
  expect((await send('POST', '/media', { body: form(photoBytes, 'foto.jpg', ' ') })).data.error.fields).toHaveProperty('alt');
  expect((await send('POST', '/media', { body: form(new Uint8Array(16 * 1024 * 1024), 'foto.jpg') })).status).toBe(413);
  expect((await env.MEDIA.list()).objects).toHaveLength(0);
  expect(await count('SELECT count(*) AS n FROM media')).toBe(17);
});

it('never deletes a photo that is used anywhere', async () => {
  const { data } = await send('GET', '/media');
  expect(data.total).toBe(17);
  for (const { id } of data.items) {
    const { data: details } = await send('GET', `/media/${id}`);
    expect(details.usedIn.length, id).toBeGreaterThan(0);
    const refused = await send('DELETE', `/media/${id}`);
    expect(refused.data.error.code).toBe('in_use');
  }
  // Used only inside an article body, not as a cover.
  const { data: tagless } = await send('GET', '/posts/1');
  expect(tagless.body.some((block: { type: string }) => block.type === 'photos')).toBe(true);
});

it('recognises a cut-out without a background', async () => {
  const { status, data } = await send('POST', '/media', { body: form(cutoutBytes, 'figura.webp') });
  expect(status, JSON.stringify(data)).toBe(201);
  expect(data.transparent).toBe(true);
});
