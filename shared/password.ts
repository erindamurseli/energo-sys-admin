/**
 * Password hashing with Web Crypto, used by the API and by scripts/create-admin.ts.
 * Workers allow at most 100 000 PBKDF2 rounds, so long passwords matter: see PASSWORD_MIN.
 */
const ITERATIONS = 100_000;
const SCHEME = 'pbkdf2-sha256';

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  // The same letters can be typed as different characters (ë); NFKC makes them equal.
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return [SCHEME, ITERATIONS, toBase64(salt), toBase64(await derive(password, salt, ITERATIONS))].join('$');
}

/** Checked when the email is unknown, so the answer takes as long as for a real account. */
export const NO_PASSWORD = [SCHEME, ITERATIONS, toBase64(new Uint8Array(16)), toBase64(new Uint8Array(32))].join('$');

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split('$');
  if (scheme !== SCHEME || !salt || !hash) return false;
  const expected = fromBase64(hash);
  const actual = await derive(password, fromBase64(salt), Number(iterations));
  // Compares every byte, so the time taken says nothing about the hash.
  let difference = expected.length ^ actual.length;
  actual.forEach((byte, index) => (difference |= byte ^ (expected[index] ?? 0)));
  return difference === 0;
}
