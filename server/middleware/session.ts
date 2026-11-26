import { createHash, randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { UserAccount } from '../../src/shared/schemas.ts';
import { config } from '../config.ts';
import { query, type Query } from '../db/client.ts';
import { ApiError } from './http.ts';

type Session = { sessionId: string; user: UserAccount };
const cookie = 'll_session';
const cookieOptions = { httpOnly: true, sameSite: 'Lax', path: '/', secure: config.NODE_ENV !== 'development' } as const;
const tokenHash = (token: string) => createHash('sha256').update(token).digest();

export function writeSession(c: Context, token: string, expires: Date) {
  setCookie(c, cookie, token, { ...cookieOptions, expires });
}

export function clearSession(c: Context) {
  setCookie(c, cookie, '', { ...cookieOptions, maxAge: 0 });
}

export async function startSession(execute: Query, id: string, userAgent?: string) {
  const token = randomBytes(32).toString('base64url');
  const { rows: [row] } = await execute<{ expira_en: Date }>(`INSERT INTO sesiones (id_usuario, token_hash, expira_en, user_agent)
    VALUES ($1, $2, now() + make_interval(days => $3), $4) RETURNING expira_en`,
  [id, tokenHash(token), config.SESSION_DAYS, userAgent?.slice(0, 200) ?? null]);
  return { token, expires: row.expira_en };
}

export async function optionalSession(c: Context): Promise<Session | null> {
  const token = getCookie(c, cookie);
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  const { rows: [row] } = await query<UserAccount & { sessionId: string; expires: Date }>(`UPDATE sesiones s
    SET ultimo_uso_en=now(), expira_en=LEAST(s.creado_en + interval '30 days', now() + make_interval(days => $2))
    FROM usuarios u WHERE s.token_hash=$1 AND s.expira_en > now() AND s.creado_en + interval '30 days' > now()
      AND u.id_usuario=s.id_usuario
    RETURNING s.id_sesion AS "sessionId", s.expira_en AS expires, u.id_usuario AS id, u.nombre, u.correo,
      u.rol, u.guardar_historial AS "guardarHistorial"`, [tokenHash(token), config.SESSION_DAYS]);
  if (!row) { clearSession(c); return null; }
  const { sessionId, expires, ...user } = row;
  writeSession(c, token, expires);
  return { sessionId, user };
}

export async function requireSession(c: Context) {
  const session = await optionalSession(c);
  if (!session) throw new ApiError(401, 'sesion_requerida', 'Inicia sesión para continuar.');
  return session;
}
