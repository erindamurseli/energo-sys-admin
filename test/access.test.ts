import { beforeAll, describe, expect, it } from 'vitest';
import { env, prepareDatabase, send, token } from './client.ts';

beforeAll(prepareDatabase);

const as = (jwt: string | null) => ({ headers: { 'Cf-Access-Jwt-Assertion': jwt } });

describe('login', () => {
  it('accepts a token signed by Access', async () => {
    const { status, data } = await send('GET', '/me');
    expect(status).toBe(200);
    expect(data.email).toBe('arton@example.com');
  });

  it.each([
    ['no token', async () => null],
    ['garbage', async () => 'abc.def.ghi'],
    ['forged signature', () => token({ forged: true })],
    ['another application', () => token({ audience: 'other' })],
    ['another team', () => token({ issuer: 'https://evil.cloudflareaccess.com' })],
    ['expired', () => token({ expires: '-1m' })],
    ['no email', () => token({ email: null })],
  ])('refuses: %s', async (_name, make) => {
    expect((await send('GET', '/leads', as(await make()))).status).toBe(401);
  });

  it('stays closed while Access is not configured', async () => {
    for (const missing of [{ ACCESS_AUD: '' }, { ACCESS_TEAM_DOMAIN: '' }]) {
      expect((await send('GET', '/me', { env: { ...env, ...missing } as Env })).status).toBe(401);
    }
  });

  it('ignores the local user outside localhost', async () => {
    const local = { ...env, DEV_USER_EMAIL: 'lokal@energo-sys.test' } as Env;
    expect((await send('GET', '/me', { ...as(null), env: local })).status).toBe(401);
  });

  it('protects every endpoint, even unknown ones', async () => {
    for (const path of ['/me', '/dashboard', '/projects', '/posts', '/categories', '/tags', '/services', '/leads', '/media', '/settings', '/media/kamera-sigurie/480.webp', '/nope']) {
      expect((await send('GET', path, as(null))).status, path).toBe(401);
    }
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
