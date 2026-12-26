import { beforeAll, describe, expect, it } from 'vitest';
import { count, env, prepareDatabase, send } from './client.ts';

beforeAll(prepareDatabase);

const editable = ({ id: _id, updatedAt: _updated, deletedAt: _deleted, ...fields }: Record<string, unknown>) => fields;
const draft = {
  slug: 'projekt-i-ri', status: 'draft', title: 'Projekt i ri', categoryId: null, serviceSlug: null, summary: '',
  client: '', location: null, year: null, coverId: null, overview: [], challenge: { text: [], photo: null },
  solution: { text: [], points: [], photo: null }, steps: [], specs: [], gallery: [], seoTitle: null, seoDescription: null,
};
const draftPost = {
  slug: 'artikull-i-ri', status: 'draft', title: 'Artikull i ri', categoryId: null, serviceSlug: null, summary: '', description: '',
  publishedOn: null, author: null, coverId: null, body: [], tagIds: [], seoTitle: null, seoDescription: null,
};

describe('existing content', () => {
  it.each(['projects', 'posts'])('every item in %s can be opened and saved without changes', async (table) => {
    const { data: list } = await send('GET', `/${table}`);
    expect(list.items).toHaveLength(6);
    for (const { id } of list.items) {
      const { data: before } = await send('GET', `/${table}/${id}`);
      const { status, data: after } = await send('PUT', `/${table}/${id}`, { body: editable(before) });
      expect(status, JSON.stringify(after)).toBe(200);
      expect({ ...after, version: 1, updatedAt: '' }).toEqual({ ...before, version: 1, updatedAt: '' });
    }
  });

  it('every service can be opened and saved without changes', async () => {
    const { data: list } = await send('GET', '/services');
    expect(list).toHaveLength(10);
    for (const { slug } of list) {
      const { data: before } = await send('GET', `/services/${slug}`);
      const { slug: _slug, parentSlug: _parent, updatedAt: _updated, ...body } = before;
      const { status, data: after } = await send('PUT', `/services/${slug}`, { body });
      expect(status, JSON.stringify(after)).toBe(200);
      expect({ ...after, version: 1, updatedAt: '' }).toEqual({ ...before, version: 1, updatedAt: '' });
      expect((await send('PUT', `/services/${slug}`, { body })).status).toBe(409);
    }
  });
});

describe('projects', () => {
  it('creates a draft, refuses an incomplete publish, then publishes', async () => {
    const created = await send('POST', '/projects', { body: draft });
    expect(created.status).toBe(201);
    expect(created.data.client).toBeNull();
    const path = `/projects/${created.data.id}`;

    const incomplete = await send('PUT', path, { body: { ...editable(created.data), status: 'published' } });
    expect(incomplete.status).toBe(422);
    expect(Object.keys(incomplete.data.error.fields).sort()).toEqual(['categoryId', 'coverId', 'overview', 'serviceSlug', 'summary']);

    const complete = {
      ...editable(created.data), status: 'published', categoryId: 1, serviceSlug: 'smart-home', summary: 'Përmbledhje', overview: ['Tekst'], coverId: 'kamera-sigurie',
    };
    const published = await send('PUT', path, { body: complete });
    expect(published.status).toBe(200);
    expect(published.data.version).toBe(2);
    expect((await send('GET', '/projects')).data.items[0].id).toBe(created.data.id);

    const moved = await send('PUT', path, { body: { ...editable(published.data), slug: 'adrese-tjeter' } });
    expect(Object.keys(moved.data.error.fields)).toEqual(['slug']);
  });

  it('refuses a second save from an old copy and changes nothing', async () => {
    const { data: opened } = await send('GET', '/posts/1');
    const { data: tag } = await send('POST', '/tags', { body: { slug: 'konflikt', name: 'Konflikt' } });
    expect((await send('PUT', '/posts/1', { body: { ...editable(opened), title: 'E para', tagIds: [tag.id] } })).status).toBe(200);
    const history = await count('SELECT count(*) AS n FROM audit_log');

    const late = await send('PUT', '/posts/1', { body: { ...editable(opened), title: 'E dyta', tagIds: [] } });
    expect(late.status).toBe(409);
    expect(late.data.error.code).toBe('conflict');
    const { data: now } = await send('GET', '/posts/1');
    expect([now.title, now.tagIds]).toEqual(['E para', [tag.id]]);
    expect(await count('SELECT count(*) AS n FROM audit_log')).toBe(history);
  });

  it('refuses duplicate addresses, unknown photos, and the wrong category type', async () => {
    const fields = async (changes: object) => {
      const { status, data } = await send('POST', '/projects', { body: { ...draft, slug: 'tjeter', ...changes } });
      expect(status).toBe(422);
      return Object.keys(data.error.fields);
    };
    expect(await fields({ slug: 'shtepi-inteligjente' })).toEqual(['slug']);
    expect(await fields({ gallery: ['kamera-sigurie', 'nuk-ekziston'] })).toEqual(['gallery.1']);
    const blog = (await send('GET', '/categories?type=blog')).data[0];
    expect(await fields({ categoryId: blog.id })).toEqual(['categoryId']);
    expect(await fields({ serviceSlug: 'nuk-ekziston' })).toEqual(['serviceSlug']);
    expect(await fields({ client: 'x'.repeat(121) })).toEqual(['client']);
  });

  it('moves to trash as a draft and restores as a draft', async () => {
    expect((await send('DELETE', '/projects/2')).status).toBe(204);
    expect((await send('GET', '/projects?status=trash')).data.items.map((item: { id: number }) => item.id)).toEqual([2]);
    expect((await send('GET', '/projects')).data.items.some((item: { id: number }) => item.id === 2)).toBe(false);
    const { data } = await send('GET', '/projects/2');
    expect((await send('PUT', '/projects/2', { body: editable(data) })).data.error.code).toBe('in_trash');
    expect((await send('POST', '/projects/2/restore')).status).toBe(204);
    const restored = (await send('GET', '/projects/2')).data;
    expect([restored.status, restored.deletedAt]).toEqual(['draft', null]);
  });

  it('reorders only with the complete list', async () => {
    const ids: number[] = (await send('GET', '/projects')).data.items.map((item: { id: number }) => item.id);
    const reversed = ids.toReversed();
    expect((await send('PUT', '/projects/order', { body: { ids: ids.slice(1) } })).status).toBe(409);
    expect((await send('PUT', '/projects/order', { body: { ids: reversed } })).status).toBe(204);
    expect((await send('GET', '/projects')).data.items.map((item: { id: number }) => item.id)).toEqual(reversed);
  });

  it('answers 404 for unknown items', async () => {
    for (const path of ['/projects/999', '/projects/abc', '/posts/999', '/leads/999', '/services/nope', '/media/nope']) {
      expect((await send('GET', path)).status, path).toBe(404);
    }
  });
});

describe('articles', () => {
  it('filters and counts, ignoring accents and capital letters', async () => {
    const { data } = await send('GET', '/posts?search=NDRICIMIN');
    expect(data.items.map((item: { title: string }) => item.title)).toEqual(['Si ta planifikoni ndriçimin e shtëpisë']);
    expect(data.counts).toMatchObject({ all: 1, published: 1, draft: 0, trash: 0 });
    expect((await send('GET', '/posts?search=%25')).data.total).toBe(0);
    expect((await send('GET', '/posts?status=live')).status).toBe(422);
  });

  it('sorts dated articles first and refuses impossible dates', async () => {
    const created = await send('POST', '/posts', { body: { ...draftPost, publishedOn: '2027-01-15' } });
    expect(created.status).toBe(201);
    expect((await send('GET', '/posts')).data.items[0].id).toBe(created.data.id);
    expect((await send('POST', '/posts', { body: { ...draftPost, slug: 'x', publishedOn: '2027-02-30' } })).status).toBe(422);
  });

  it('accepts only known blocks and stores text as plain text', async () => {
    const body = (block: object) => ({ body: { ...draftPost, slug: 'blloqe', body: [block] } });
    expect((await send('POST', '/posts', body({ type: 'html', text: '<script>' }))).status).toBe(422);
    expect((await send('POST', '/posts', body({ type: 'paragraph', text: 'a', onclick: 'x' }))).status).toBe(422);
    const { data } = await send('POST', '/posts', body({ type: 'paragraph', text: "<b>5 > 3</b> 'dhe' \"po\"" }));
    expect(data.body[0].text).toBe("<b>5 > 3</b> 'dhe' \"po\"");
  });
});

describe('categories, tags, settings', () => {
  it('deletes only unused categories and tags', async () => {
    const used = (await send('GET', '/categories?type=project')).data[0];
    expect((await send('DELETE', `/categories/${used.id}`)).data.error.code).toBe('in_use');
    const { data: fresh } = await send('POST', '/categories', { body: { type: 'blog', slug: 'smart-home-2', name: 'Provë', description: '' } });
    expect((await send('PUT', `/categories/${fresh.id}`, { body: { name: 'Provë 2', description: 'x' } })).data.name).toBe('Provë 2');
    expect((await send('DELETE', `/categories/${fresh.id}`)).status).toBe(204);
    const tag = (await send('POST', '/tags', { body: { slug: 'rcd', name: 'RCD' } })).data;
    expect((await send('DELETE', `/tags/${tag.id}`)).status).toBe(204);
  });

  it('saves only the changed settings and clears unconfirmed ones', async () => {
    const { data } = await send('PUT', '/settings', { body: { phone: ' +383 44 000 000 ' } });
    expect([data.phone, data.email, data.address]).toEqual(['+383 44 000 000', 'info@energo-sys.com', null]);
    expect((await send('PUT', '/settings', { body: { phone: '' } })).data.phone).toBeNull();
    for (const wrong of [{ email: 'jo' }, { facebook: 'javascript:alert(1)' }, { password: 'x' }, {}]) {
      expect((await send('PUT', '/settings', { body: wrong })).status).toBe(422);
    }
  });
});

describe('requests and dashboard', () => {
  it('lists, updates and deletes requests without copying personal data into the history', async () => {
    await env.DB.prepare("INSERT INTO quote_requests (name, email, service_slug, message) VALUES ('Klient Provë', 'klient@example.com', 'smart-home', 'Përshëndetje')").run();
    const { data: home } = await send('GET', '/dashboard');
    expect(home.counts).toMatchObject({ newLeads: 1 });
    expect(home.recentLeads[0]).toMatchObject({ name: 'Klient Provë', service: 'Smart Home' });
    const path = `/leads/${home.recentLeads[0].id}`;

    expect((await send('PATCH', path, { body: { status: 'in_progress' } })).data.status).toBe('in_progress');
    expect((await send('PATCH', path, { body: { note: 'U telefonua' } })).data).toMatchObject({ status: 'in_progress', note: 'U telefonua' });
    expect((await send('PATCH', path, { body: { email: 'x@y.z' } })).status).toBe(422);
    expect((await send('GET', '/leads?status=in_progress&search=pershendetje')).data.total).toBe(1);
    expect((await send('DELETE', path)).status).toBe(204);
    expect(await count("SELECT count(*) AS n FROM audit_log WHERE entity = 'leads' AND (details LIKE '%klient%' OR details LIKE '%telefonua%')")).toBe(0);
  });

  it('records who did what', async () => {
    const row = await env.DB.prepare("SELECT actor_email, action, details FROM audit_log WHERE entity = 'projects' AND action = 'trash'").first();
    expect(row).toMatchObject({ actor_email: 'arton@example.com', details: expect.stringContaining('wasStatus') });
    expect(await count("SELECT count(*) AS n FROM audit_log WHERE entity_id IS NULL OR entity_id = ''")).toBe(0);
  });
});
