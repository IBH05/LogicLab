import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { verify } from '@node-rs/argon2';
import { commonHashes } from './common-passwords.ts';
import { invalid } from '../middleware/http.ts';

const scryptParams = 'scrypt$32768$8$3';
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
    (error, key) => error ? reject(error) : resolve(key));
});
let dummy: Promise<string> | undefined;
const digest = (text: string) => createHash('sha256').update(text).digest('hex');

export function checkPasswordPolicy(password: string, email: string) {
  const lower = password.toLowerCase();
  if (lower === email || commonHashes.has(digest(lower))) invalid('Elige una contraseña distinta del correo y evita contraseñas comunes.');
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return [scryptParams, salt.toString('base64'), key.toString('base64')].join('$');
}
export function warmPasswordCheck() {
  dummy ??= hashPassword(randomBytes(32).toString('base64url'));
  return dummy;
}

export async function verifyPassword(stored: string | undefined, password: string) {
  if (stored?.startsWith('$argon2id$')) {
    try { return await verify(stored, password); }
    catch { await verifyPassword(undefined, password); return false; }
  }
  const [scheme, n, r, p, saltText, keyText, extra] = (stored ?? '').split('$');
  const salt = Buffer.from(saltText ?? '', 'base64');
  const key = Buffer.from(keyText ?? '', 'base64');
  if ([scheme, n, r, p].join('$') === scryptParams && salt.length === 16 && key.length === 64 && extra === undefined) {
    return timingSafeEqual(await derive(password, salt), key);
  }
  await verifyPassword(await warmPasswordCheck(), password);
  return false;
}
