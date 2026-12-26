import { beforeAll, describe, expect, it } from 'vitest';
import { addUser, count, login, prepareDatabase, send } from './client.ts';

beforeAll(prepareDatabase);

const slugs = async () => (await send('GET', '/services')).data.map(({ slug }: { slug: string }) => slug);
const using = (slug: string) => count(`SELECT (SELECT count(*) FROM projects WHERE service_slug = '${slug}') + (SELECT count(*) FROM posts WHERE service_slug = '${slug}') AS n`);
const remove = (slug: string, moveTo: string | null) => send('DELETE', `/services/${slug}`, { body: { moveTo } });

describe('deleting a service', () => {
  it('needs a login', async () => {
    expect((await send('DELETE', '/services/smart-home', { body: { moveTo: null }, headers: { Cookie: null } })).status).toBe(401);
  });

  it('is only for administrators', async () => {
    await addUser('redaktor@example.com', 'editor');
    const { cookie } = await login('redaktor@example.com');
    const { status } = await send('DELETE', '/services/smart-home', { body: { moveTo: 'instalime-elektrike' }, headers: { Cookie: cookie } });
    expect(status).toBe(403);
    expect(await slugs()).toContain('smart-home');
    expect((await send('GET', '/services/smart-home', { headers: { Cookie: cookie } })).status).toBe(200);
  });

  it('lists what uses it', async () => {
    const { status, data } = await send('GET', '/services/smart-home/usage');
    expect(status).toBe(200);
    expect(data.usedBy).toHaveLength(await using('smart-home'));
    expect(data.usedBy.length).toBeGreaterThan(0);
    expect(data.linkedFrom.some(({ type, id }: { type: string; id: string }) => type === 'service' && id === 'smart-home')).toBe(false);
    expect((await send('GET', '/services/nope/usage')).status).toBe(404);
  });

  it('changes nothing without a valid service for its projects and articles', async () => {
    const before = await using('smart-home');
    for (const moveTo of [null, 'smart-home', 'nope']) {
      const { status, data } = await remove('smart-home', moveTo);
      expect(status).toBe(422);
      expect(Object.keys(data.error.fields)).toEqual(['moveTo']);
    }
    expect(await slugs()).toContain('smart-home');
    expect(await using('smart-home')).toBe(before);
  });

  it('moves them, keeps customer requests and records the change', async () => {
    await count("INSERT INTO quote_requests (name, email, service_slug, message) VALUES ('Klient', 'klient@example.com', 'smart-home', 'Tekst') RETURNING id AS n");
    const [moving, target] = [await using('smart-home'), await using('instalime-elektrike')];
    const project = await count("SELECT id AS n FROM projects WHERE service_slug = 'smart-home'");
    const { data: before } = await send('GET', `/projects/${project}`);

    expect((await remove('smart-home', 'instalime-elektrike')).status).toBe(204);
    expect(await slugs()).not.toContain('smart-home');
    expect((await send('GET', '/services/smart-home')).status).toBe(404);
    expect(await using('instalime-elektrike')).toBe(moving + target);
    const { data: after } = await send('GET', `/projects/${project}`);
    expect(after).toMatchObject({ serviceSlug: 'instalime-elektrike', status: before.status, version: before.version + 1 });
    expect(await count("SELECT count(*) AS n FROM quote_requests WHERE name = 'Klient' AND service_slug IS NULL")).toBe(1);
    expect(await count("SELECT count(*) AS n FROM audit_log WHERE action = 'delete' AND entity = 'services' AND entity_id = 'smart-home'")).toBe(1);
    expect((await remove('smart-home', null)).status).toBe(404);
  });

  it('moves the pages inside it, only to a main service', async () => {
    const inside = async (slug: string) => (await send('GET', '/services')).data.filter(({ parentSlug }: { parentSlug: string }) => parentSlug === slug).map(({ slug }: { slug: string }) => slug);
    expect(await inside('sisteme-te-sigurise')).toEqual(['sisteme-alarmi']);
    const { data } = await send('GET', '/services/sisteme-te-sigurise/usage');
    expect(data.usedBy).toContainEqual({ type: 'service', id: 'sisteme-alarmi', title: 'Sisteme alarmi' });
    for (const moveTo of [null, 'sisteme-alarmi', 'elektricist']) expect((await remove('sisteme-te-sigurise', moveTo)).status).toBe(422);
    expect((await remove('sisteme-te-sigurise', 'projektime-matje-elektrike')).status).toBe(204);
    expect(await inside('projektime-matje-elektrike')).toEqual(['matje-elektrike', 'sisteme-alarmi']);
  });

  it('finds links to the short address, and deletes a page inside a service', async () => {
    const { data } = await send('GET', '/services/elektricist/usage');
    expect(data.usedBy).toEqual([]);
    expect((await send('GET', '/services/riparime-elektrike/usage')).data.linkedFrom).toContainEqual({ type: 'service', id: 'elektricist', title: 'Elektricist' });
    expect((await remove('elektricist', null)).status).toBe(204);
    expect(await slugs()).toContain('instalime-elektrike');
  });

  it('keeps the last service', async () => {
    const [last, ...rest] = await slugs();
    for (const slug of rest) expect((await remove(slug, last)).status).toBe(204);
    const { status, data } = await remove(last, null);
    expect(status).toBe(409);
    expect(data.error.code).toBe('last_service');
    expect(await slugs()).toEqual([last]);
  });
});
