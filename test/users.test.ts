import { beforeAll, describe, expect, it } from 'vitest';
import { verifyPassword } from '../shared/password.ts';
import { addUser, count, env, login, PASSWORD, prepareDatabase, send } from './client.ts';

beforeAll(prepareDatabase);

const as = (Cookie: string) => ({ headers: { Cookie } });
const me = async (cookie: string) => (await send('GET', '/auth/me', as(cookie))).status;
const newUser = { name: 'Alban Prova', email: 'Alban@Example.com ', role: 'editor', password: 'fjalekalim i gjate' };

describe('login', () => {
  it('sets a cookie that scripts cannot read and stores only its hash', async () => {
    const { status, data, headers, cookie } = await login(' ARTON@example.com ');
    expect(status).toBe(200);
    expect(Object.keys(data).sort()).toEqual(['email', 'id', 'name', 'role', 'siteUrl']);
    const setCookie = headers.get('set-cookie')!;
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=604800']) expect(setCookie).toContain(part);
    expect(await me(cookie)).toBe(200);
    expect(await count(`SELECT count(*) AS n FROM sessions WHERE token_hash = '${cookie.split('=')[1]}'`)).toBe(0);
  });

  it('says the same for a wrong password and an unknown email', async () => {
    const wrong = await login('arton@example.com', 'gabim');
    const unknown = await login('askush@example.com', 'gabim');
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.data).toEqual(unknown.data);
    expect([wrong.cookie, unknown.cookie]).toEqual(['', '']);
  });

  it('refuses a disabled account, and tells only someone who knows the password', async () => {
    await addUser('pushuar@example.com', 'admin', false);
    expect((await login('pushuar@example.com')).data.error.code).toBe('disabled');
    expect((await login('pushuar@example.com', 'gabim')).data.error.code).toBe('wrong_login');
  });

  it('refuses expired sessions and clears them at the next login', async () => {
    const { cookie } = await login('arton@example.com');
    await env.DB.prepare("UPDATE sessions SET expires_at = '2020-01-01T00:00:00Z' WHERE rowid = (SELECT max(rowid) FROM sessions)").run();
    expect(await me(cookie)).toBe(401);
    await login('arton@example.com');
    expect(await count("SELECT count(*) AS n FROM sessions WHERE expires_at < '2021'")).toBe(0);
  });

  it('logs out for good', async () => {
    const { cookie } = await login('arton@example.com');
    const { status, headers } = await send('POST', '/auth/logout', as(cookie));
    expect(status).toBe(204);
    expect(headers.get('set-cookie')).toContain('Max-Age=0');
    expect(await me(cookie)).toBe(401);
    expect((await send('POST', '/auth/logout', { headers: { Cookie: null } })).status).toBe(204);
  });

  it('refuses a login sent by another website', async () => {
    const body = { email: 'arton@example.com', password: PASSWORD };
    expect((await send('POST', '/auth/login', { body, headers: { Origin: 'https://evil.example' } })).status).toBe(403);
  });

  it('stops one visitor after five attempts, and one account after twenty', async () => {
    const attempt = (email: string, ip: string, password = 'gabim') =>
      send('POST', '/auth/login', { body: { email, password }, headers: { Cookie: null, 'CF-Connecting-IP': ip } }).then(({ status }) => status);
    await addUser('sulmuar@example.com', 'editor');
    const oneVisitor = [];
    for (let i = 0; i < 6; i++) oneVisitor.push(await attempt(`e${i}@example.com`, '198.51.100.1'));
    expect(oneVisitor).toEqual([401, 401, 401, 401, 401, 429]);
    for (let i = 0; i < 20; i++) expect(await attempt('sulmuar@example.com', `198.51.100.${10 + i}`)).toBe(401);
    // Even the right password has to wait.
    expect(await attempt('sulmuar@example.com', '198.51.100.99', PASSWORD)).toBe(429);
  });
});

describe('own password', () => {
  it('needs the current one, then signs out the other devices', async () => {
    await addUser('vet@example.com', 'editor');
    const [here, elsewhere] = [await login('vet@example.com'), await login('vet@example.com')];
    const change = (current: string, password: string) => send('POST', '/auth/password', { ...as(here.cookie), body: { current, password } });
    expect((await change('gabim', 'fjalekalimi i ri')).data.error.fields).toHaveProperty('current');
    expect((await change(PASSWORD, 'shkurt')).data.error.fields).toHaveProperty('password');
    expect((await change(PASSWORD, 'fjalekalimi i ri')).status).toBe(204);
    expect([await me(here.cookie), await me(elsewhere.cookie)]).toEqual([200, 401]);
    expect((await login('vet@example.com')).status).toBe(401);
    expect((await login('vet@example.com', 'fjalekalimi i ri')).status).toBe(200);
  });
});

describe('users', () => {
  it('lets an editor work on content but not on users or settings', async () => {
    const id = await addUser('redaktor@example.com', 'editor');
    const { cookie } = await login('redaktor@example.com');
    expect((await send('GET', '/projects', as(cookie))).status).toBe(200);
    for (const [method, path, body] of [
      ['GET', '/users', undefined],
      ['POST', '/users', newUser],
      ['PUT', `/users/${id}`, { name: 'Unë', email: 'redaktor@example.com', role: 'admin', isActive: true }],
      ['DELETE', '/users/1', undefined],
      ['GET', '/settings', undefined],
      ['PUT', '/settings', { phone: '+383 44 000 000' }],
    ] as const) {
      expect((await send(method, path, { ...as(cookie), body })).status, method).toBe(403);
    }
    expect(await count("SELECT count(*) AS n FROM users WHERE id = 1 AND role = 'admin'")).toBe(1);
  });

  it('creates, edits, disables and deletes a user', async () => {
    const created = await send('POST', '/users', { body: newUser });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    expect(created.data).toMatchObject({ email: 'alban@example.com', role: 'editor', isActive: true });
    const { id, name, email } = created.data;
    expect((await send('GET', '/users')).data.map((user: { email: string }) => user.email)).toContain(email);

    const { cookie } = await login(email, newUser.password);
    expect(await me(cookie)).toBe(200);
    // A new role counts at once, without a new login.
    await send('PUT', `/users/${id}`, { body: { name, email, role: 'admin', isActive: true } });
    expect((await send('GET', '/users', as(cookie))).status).toBe(200);
    // Disabling ends the session.
    await send('PUT', `/users/${id}`, { body: { name, email, role: 'editor', isActive: false } });
    expect(await me(cookie)).toBe(401);
    await send('PUT', `/users/${id}`, { body: { name, email, role: 'editor', isActive: true } });
    expect(await me(cookie)).toBe(401);

    const again = await login(email, newUser.password);
    expect((await send('DELETE', `/users/${id}`)).status).toBe(204);
    expect(await me(again.cookie)).toBe(401);
    expect((await login(email, newUser.password)).status).toBe(401);
    expect(await count(`SELECT count(*) AS n FROM sessions WHERE user_id = ${id}`)).toBe(0);
  });

  it('replaces a forgotten password and signs the person out', async () => {
    const id = await addUser('harroi@example.com', 'editor');
    const { cookie } = await login('harroi@example.com');
    const body = { name: 'Harroi', email: 'harroi@example.com', role: 'editor', isActive: true, password: 'krejt tjeter gje' };
    expect((await send('PUT', `/users/${id}`, { body })).status).toBe(200);
    expect(await me(cookie)).toBe(401);
    expect((await login('harroi@example.com', body.password)).status).toBe(200);
  });

  it('refuses a used email, a short password and an unknown role', async () => {
    const fields = async (changes: object) => Object.keys((await send('POST', '/users', { body: { ...newUser, ...changes } })).data.error.fields);
    expect(await fields({ email: 'arton@example.com' })).toEqual(['email']);
    expect(await fields({ email: 'jo-email' })).toEqual(['email']);
    expect(await fields({ password: 'shkurt' })).toEqual(['password']);
    expect(await fields({ role: 'pronar' })).toEqual(['role']);
  });

  it('never lets admins lock themselves out', async () => {
    const { data: self } = await send('GET', '/auth/me');
    const body = { name: self.name, email: self.email, role: 'admin', isActive: true };
    expect((await send('DELETE', `/users/${self.id}`)).status).toBe(409);
    expect((await send('PUT', `/users/${self.id}`, { body: { ...body, role: 'editor' } })).status).toBe(409);
    expect((await send('PUT', `/users/${self.id}`, { body: { ...body, isActive: false } })).status).toBe(409);
    expect((await send('PUT', `/users/${self.id}`, { body: { ...body, password: 'pa e ditur te vjetrin' } })).status).toBe(409);
    expect((await send('PUT', `/users/${self.id}`, { body: { ...body, name: 'Arton A.' } })).status).toBe(200);
  });

  it('never stores or returns a password', async () => {
    const stored = (await env.DB.prepare('SELECT password_hash FROM users WHERE id = 1').first<string>('password_hash'))!;
    expect(stored).toMatch(/^pbkdf2-sha256\$100000\$/);
    expect([await verifyPassword(PASSWORD, stored), await verifyPassword(`${PASSWORD} `, stored)]).toEqual([true, false]);
    expect(JSON.stringify((await send('GET', '/users')).data)).not.toMatch(/hash|pbkdf2/i);
    const history = (await env.DB.prepare("SELECT group_concat(details) AS d FROM audit_log WHERE entity = 'users'").first<string>('d'))!;
    expect(history).not.toMatch(/pbkdf2|fjalekalim|krejt tjeter/);
  });
});
