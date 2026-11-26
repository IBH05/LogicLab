import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { Context } from 'hono';
import { query } from '../db/client.ts';
import { ApiError } from './http.ts';

export const usageHash = (value: string) => createHash('sha256').update(value).digest('hex');
export function clientKey(c: Context) {
  const ip = process.env.VERCEL === '1' ? c.req.header('x-vercel-forwarded-for')?.trim() : '127.0.0.1';
  return usageHash(ip && isIP(ip) ? ip : 'desconocida');
}

export async function reserve(c: Context, key: string, minutes: number, max: number) {
  const seconds = minutes * 60;
  const now = Math.floor(Date.now() / 1000);
  const window = new Date(Math.floor(now / seconds) * seconds * 1000);
  const { rowCount } = await query(`INSERT INTO limites_uso (clave, ventana, contador) VALUES ($1,$2,1)
    ON CONFLICT (clave, ventana) DO UPDATE SET contador=limites_uso.contador+1
    WHERE limites_uso.contador < $3`, [key, window, max]);
  if (!rowCount) {
    c.header('Retry-After', String(seconds - now % seconds));
    throw new ApiError(429, 'limite_de_uso', 'Demasiadas solicitudes. Inténtalo más tarde.');
  }
  return { key, window };
}

export function refund(ticket: Awaited<ReturnType<typeof reserve>>) {
  return query('UPDATE limites_uso SET contador=GREATEST(contador-1,0) WHERE clave=$1 AND ventana=$2', [ticket.key, ticket.window]);
}
