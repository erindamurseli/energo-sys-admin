import { beforeEach, expect, it } from 'vitest';
import { pageSchemas } from '../shared/pages.ts';
import { count, env, prepareDatabase, send } from './client.ts';

let isReady = false;
beforeEach(async () => {
  if (!isReady) await prepareDatabase();
  isReady = true;
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Page = Record<string, any>;
const open = async (slug: string): Promise<Page> => (await send('GET', `/pages/${slug}`)).data;
const save = ({ slug, path: _path, status: _status, updatedAt: _updated, ...fields }: Page, publish: boolean) =>
  send('PUT', `/pages/${slug}`, { body: { ...fields, publish } });
const live = async (slug: string, key: string) =>
  JSON.parse((await env.DB.prepare('SELECT content FROM page_sections WHERE page_slug = ? AND key = ?').bind(slug, key).first<string>('content'))!);

it('every seeded page can be saved and published without changes', async () => {
  const { data: list } = await send('GET', '/pages');
  expect(list.map((page: Page) => page.slug)).toEqual(Object.keys(pageSchemas));
  for (const { slug } of list) {
    const before = await open(slug);
    expect(before.status).toBe('published');
    const draft = await save(before, false);
    expect(draft.status, JSON.stringify(draft.data)).toBe(200);
    expect(draft.data.status).toBe('draft');
    const published = await save(draft.data, true);
    expect({ ...published.data, version: 1, updatedAt: '' }).toEqual({ ...before, version: 1, updatedAt: '' });
  }
});

it('keeps a draft away from visitors until it is published', async () => {
  const page = await open('kontakti');
  page.sections.form.title = 'Titull i ri';
  const draft = (await save(page, false)).data;
  expect((await live('kontakti', 'form')).title).toBe('Kërkoni ofertë');
  expect((await open('kontakti')).sections.form.title).toBe('Titull i ri');
  expect((await send('GET', '/pages')).data.find((item: Page) => item.slug === 'kontakti').status).toBe('draft');
  expect((await save(draft, true)).data.status).toBe('published');
  expect((await live('kontakti', 'form')).title).toBe('Titull i ri');
});

it('discards a draft and returns the live content', async () => {
  const page = await open('blog');
  const draft = (await save({ ...page, title: 'Provë' }, false)).data;
  expect((await send('POST', '/pages/blog/discard', { body: { version: page.version } })).status).toBe(409);
  const { data } = await send('POST', '/pages/blog/discard', { body: { version: draft.version } });
  expect([data.title, data.status]).toEqual(['Blog', 'published']);
});

it('refuses a second save from an old copy and changes nothing', async () => {
  const opened = await open('home');
  expect((await save({ ...opened, seoTitle: 'E para' }, true)).status).toBe(200);
  const history = await count('SELECT count(*) AS n FROM audit_log');
  const changed = structuredClone(opened);
  changed.sections.cta.title = 'E dyta';
  const late = await save(changed, true);
  expect([late.status, late.data.error.code]).toEqual([409, 'conflict']);
  expect((await live('home', 'cta')).title).toBe('Keni një projekt elektrik?');
  expect(await count('SELECT count(*) AS n FROM audit_log')).toBe(history);
});

it('refuses content the site cannot display', async () => {
  const problems = async (edit: (page: Page) => void) => {
    const page = await open('home');
    edit(page);
    const { status, data } = await save(page, false);
    expect(status).toBe(422);
    return Object.keys(data.error.fields);
  };
  expect(await problems((page) => (page.sections.hero.slides = []))).toEqual(['sections.hero.slides']);
  expect(await problems((page) => (page.sections.about.title = ' '))).toEqual(['sections.about.title']);
  expect(await problems((page) => (page.sections.hero.slides[1].photo = 'nuk-ekziston'))).toEqual(['sections.hero.slides.1.photo']);
  expect(await problems((page) => (page.sections.hero.primary.href = 'javascript:alert(1)'))).toEqual(['sections.hero.primary.href']);
  expect(await problems((page) => (page.sections.hero.primary.href = '//evil.example'))).toEqual(['sections.hero.primary.href']);
  expect(await problems((page) => (page.sections.features.items[0].icon = 'raketë'))).toEqual(['sections.features.items.0.icon']);
  expect(await problems((page) => (page.sections.reviews.items[0].rating = 6))).toEqual(['sections.reviews.items.0.rating']);
  expect(await problems((page) => delete page.sections.faq)).toEqual(['sections.faq']);
  expect((await send('GET', '/pages/nuk-ekziston')).status).toBe(404);
  expect((await send('GET', '/pages/constructor')).status).toBe(404);
});

it('adds the closing slash that the site needs', async () => {
  const hrefs = { '/kontakti': '/kontakti/', '/kontakti?sherbimi=smart-home': '/kontakti/?sherbimi=smart-home', '/': '/', '/blog/#x': '/blog/#x', '#blog': '#blog', 'https://a.b/c': 'https://a.b/c' };
  for (const [typed, stored] of Object.entries(hrefs)) {
    const page = await open('home');
    page.sections.hero.primary.href = typed;
    expect((await save(page, false)).data.sections.hero.primary.href).toBe(stored);
  }
});

it('finds a photo that only a draft uses', async () => {
  await env.DB.prepare(
    "INSERT INTO media (id, file_name, mime_type, width, height, size_bytes, widths, alt) VALUES ('vetem-draft', 'a.webp', 'image/webp', 480, 300, 1, '[480]', 'Provë')",
  ).run();
  await save({ ...(await open('projektet')), heroId: 'vetem-draft' }, false);
  expect((await send('GET', '/media/vetem-draft')).data.usedIn).toEqual([{ type: 'page', id: 'projektet', title: 'Projektet' }]);
});

it('edits the main services page, with an optional intro', async () => {
  const page = await open('sherbimet');
  expect(page.sections.intro).toEqual({ text: '' });
  page.title = 'Titull prove';
  page.sections.intro.text = 'Hyrje prove';
  const draft = (await save(page, false)).data;
  expect(await live('sherbimet', 'intro')).toEqual({ text: '' });
  expect((await save(draft, true)).data).toMatchObject({ title: 'Titull prove', status: 'published' });
  expect(await live('sherbimet', 'intro')).toEqual({ text: 'Hyrje prove' });
  const long = await open('sherbimet');
  long.sections.intro.text = 'a'.repeat(601);
  expect(Object.keys((await save(long, false)).data.error.fields)).toEqual(['sections.intro.text']);
});
