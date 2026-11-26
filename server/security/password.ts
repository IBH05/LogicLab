import { randomBytes, createHash } from 'node:crypto';
import { Algorithm, hash, verify } from '@node-rs/argon2';
import { commonHashes } from './common-passwords.ts';
import { invalid } from '../middleware/http.ts';

const options = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
let dummy: Promise<string> | undefined;
const digest = (text: string) => createHash('sha256').update(text).digest('hex');

export function checkPasswordPolicy(password: string, email: string) {
  const lower = password.toLowerCase();
  if (lower === email || commonHashes.has(digest(lower))) invalid('Elige una contraseña distinta del correo y evita contraseñas comunes.');
}

export const hashPassword = (password: string) => hash(password, options);
export function warmPasswordCheck() {
  dummy ??= hashPassword(randomBytes(32).toString('base64url'));
  return dummy;
}

export async function verifyPassword(stored: string | undefined, password: string) {
  const supported = stored?.startsWith('$argon2id$');
  const candidate = supported ? stored! : await warmPasswordCheck();
  try {
    return (await verify(candidate, password)) && supported === true;
  } catch {
    if (supported) await verify(await warmPasswordCheck(), password);
    return false;
  }
}
