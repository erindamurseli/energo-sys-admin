import { beforeAll, describe, expect, it } from 'vitest';
import { prepareDatabase, send } from './client.ts';

beforeAll(prepareDatabase);

const as = (Cookie: string | null) => ({ headers: { Cookie } });

describe('session', () => {
  it('accepts a signed-in user', async () => {
    const { status, data } = await send('GET', '/auth/me');
    expect(status).toBe(200);
    expect(data.email).toBe('arton@example.com');
  });

  it.each([
    ['no cookie', null],
    ['garbage', '__Host-energo-session=abc'],
    ['unknown token', `__Host-energo-session=${'a'.repeat(64)}`],
    ['another cookie name', `energo-session=${'a'.repeat(64)}`],
    ['empty', '__Host-energo-session='],
  ])('refuses: %s', async (_name, cookie) => {
    expect((await send('GET', '/leads', as(cookie))).status).toBe(401);
  });

  it('protects every endpoint, even unknown ones', async () => {
    for (const path of ['/auth/me', '/dashboard', '/pages', '/projects', '/posts', '/categories', '/tags', '/services', '/leads', '/media', '/settings', '/users', '/media/kamera-sigurie/480.webp', '/nope']) {
      expect((await send('GET', path, as(null))).status, path).toBe(401);
    }
    expect((await send('POST', '/auth/password', { ...as(null), body: {} })).status).toBe(401);
  });
});

describe('requests', () => {
  it('refuses changes sent by another website', async () => {
    for (const Origin of ['https://evil.example', null]) {
      expect((await send('DELETE', '/projects/1', { headers: { Origin } })).status).toBe(403);
    }
    expect((await send('GET', '/projects/1')).data.deletedAt).toBeNull();
  });

  it('answers in Albanian and never caches private data', async () => {
    const missing = await send('GET', '/nope');
    expect(missing.status).toBe(404);
    expect(missing.data.error.message).toBe('Nuk u gjet.');
    expect(missing.headers.get('cache-control')).toBe('no-store');
    expect((await send('GET', '/leads')).headers.get('cache-control')).toBe('no-store');
  });

  it('refuses bodies that are too large, not JSON, or broken', async () => {
    expect((await send('POST', '/tags', { body: { name: 'x'.repeat(600_000), slug: 'x' } })).status).toBe(413);
    expect((await send('POST', '/tags', { body: {}, headers: { 'Content-Type': 'text/plain' } })).status).toBe(415);
    expect((await send('POST', '/tags', { body: { name: '', slug: 'Jo Mirë' } })).data.error.fields).toEqual({
      name: 'Kjo fushë është e detyrueshme.',
      slug: 'Përdorni vetëm shkronja të vogla pa theks, numra dhe viza.',
    });
  });
});
