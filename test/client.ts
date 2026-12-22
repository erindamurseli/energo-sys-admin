import { applyD1Migrations, createExecutionContext, type D1Migration } from 'cloudflare:test';
import { env as bindings } from 'cloudflare:workers';
import { hashPassword } from '../shared/password.ts';
import type { Role } from '../shared/users.ts';
import app from '../worker/index.ts';

const testBindings = bindings as Env & { TEST_MIGRATIONS: D1Migration[]; TEST_SEED: string[]; TEST_PHOTO: string; TEST_CUTOUT: string };
export const ORIGIN = 'https://admin.example';
export const env = bindings as unknown as Env;
const decode = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
export const photoBytes = decode(testBindings.TEST_PHOTO);
export const cutoutBytes = decode(testBindings.TEST_CUTOUT);


export const PASSWORD = 'nje fjalekalim prove';
/** One hash for every test account: hashing is slow on purpose. */
const passwordHash = await hashPassword(PASSWORD);
const COOKIE = '__Host-energo-session';

/** Adds an account and returns its id. */
export async function addUser(email: string, role: Role, isActive = true): Promise<number> {
  const row = await env.DB.prepare('INSERT INTO users (name, email, role, is_active, password_hash) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .bind(email.split('@')[0]!, email, role, Number(isActive), passwordHash)
    .first<{ id: number }>();
  return row!.id;
}

let visitor = 0;
/** Signs in through the API and returns the Cookie header. Each call is a new visitor for the limit. */
export async function login(email: string, password = PASSWORD) {
  const result = await send('POST', '/auth/login', {
    body: { email, password },
    headers: { Cookie: null, 'CF-Connecting-IP': `192.0.2.${++visitor}` },
  });
  return { ...result, cookie: result.headers.get('set-cookie')?.match(new RegExp(`${COOKIE}=[0-9a-f]{64}`))?.[0] ?? '' };
}

let adminCookie = '';
export async function prepareDatabase() {
  await applyD1Migrations(env.DB, testBindings.TEST_MIGRATIONS);
  await env.DB.batch(testBindings.TEST_SEED.map((sql) => env.DB.prepare(sql)));
  await addUser('arton@example.com', 'admin');
  adminCookie = (await login('arton@example.com')).cookie;
}

/** Sends as the signed-in admin unless another Cookie, or null, is given. */
export async function send(method: string, path: string, options: { body?: unknown; headers?: Record<string, string | null>; env?: Env } = {}) {
  const headers = new Headers({ Origin: ORIGIN, Cookie: adminCookie });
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
