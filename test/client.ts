import { applyD1Migrations, createExecutionContext, type D1Migration } from 'cloudflare:test';
import { env as bindings } from 'cloudflare:workers';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { vi } from 'vitest';
import app from '../worker/index.ts';

const testBindings = bindings as Env & { TEST_MIGRATIONS: D1Migration[]; TEST_SEED: string[]; TEST_PHOTO: string; TEST_CUTOUT: string };
export const ORIGIN = 'https://admin.example';
const TEAM = 'https://team.cloudflareaccess.com';
const AUDIENCE = 'test-audience';
export const env = { ...bindings, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUDIENCE } as Env;
const decode = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
export const photoBytes = decode(testBindings.TEST_PHOTO);
export const cutoutBytes = decode(testBindings.TEST_CUTOUT);

const keys = await generateKeyPair('RS256');
const strangerKeys = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'test', alg: 'RS256' };
vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url === `${TEAM}/cdn-cgi/access/certs`) return Response.json({ keys: [jwk] });
  throw new Error(`Unexpected request to ${url}`);
});

export function token(changes: { audience?: string; issuer?: string; expires?: string; email?: string | null; forged?: boolean } = {}) {
  const { audience = AUDIENCE, issuer = TEAM, expires = '5m', email = 'arton@example.com', forged = false } = changes;
  return new SignJWT(email === null ? {} : { email })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime(expires)
    .sign(forged ? strangerKeys.privateKey : keys.privateKey);
}
const validToken = await token();

export async function prepareDatabase() {
  await applyD1Migrations(env.DB, testBindings.TEST_MIGRATIONS);
  await env.DB.batch(testBindings.TEST_SEED.map((sql) => env.DB.prepare(sql)));
}

export async function send(method: string, path: string, options: { body?: unknown; headers?: Record<string, string | null>; env?: Env } = {}) {
  const headers = new Headers({ Origin: ORIGIN, 'Cf-Access-Jwt-Assertion': validToken });
  const isForm = options.body instanceof FormData;
  if (options.body !== undefined && !isForm) headers.set('Content-Type', 'application/json');
  for (const [name, value] of Object.entries(options.headers ?? {})) value === null ? headers.delete(name) : headers.set(name, value);
  const body = options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body);
  const request = new Request(`${ORIGIN}/api${path}`, { method, headers, body });
  const response = await app.fetch(request, options.env ?? env, createExecutionContext());
  const isJson = response.headers.get('content-type')?.includes('json');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, headers: response.headers, data: (isJson ? await response.json() : await response.arrayBuffer()) as any };
}

export const count = async (sql: string) => (await env.DB.prepare(sql).first<number>('n'))!;
