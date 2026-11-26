import { Hono } from 'hono';
import { accountSchema, deleteAccountSchema, type UserAccount } from '../../src/shared/schemas.ts';
import { query, withTransaction } from '../db/client.ts';
import { ApiError, jsonBody } from '../middleware/http.ts';
import { usageHash } from '../middleware/limits.ts';
import { clearSession, requireSession } from '../middleware/session.ts';
import { verifyPassword } from '../security/password.ts';

export const cuenta = new Hono();
cuenta.patch('/', async c => {
  const { user } = await requireSession(c);
  const patch = await jsonBody(c, accountSchema);
  const { rows: [updated] } = await query<UserAccount>(`UPDATE usuarios
    SET nombre=COALESCE($2,nombre), guardar_historial=COALESCE($3,guardar_historial), actualizado_en=now()
    WHERE id_usuario=$1 RETURNING id_usuario AS id,nombre,correo,rol,guardar_historial AS "guardarHistorial"`,
  [user.id, patch.nombre ?? null, patch.guardarHistorial ?? null]);
  if (!updated) throw new ApiError(401, 'sesion_requerida', 'Inicia sesión para continuar.');
  return c.json(updated);
});

cuenta.get('/exportar', async c => {
  const { user } = await requireSession(c);
  const { rows: [data] } = await query(`SELECT
    (SELECT to_jsonb(u)-'password_hash' FROM usuarios u WHERE id_usuario=$1) AS usuario,
    (SELECT to_jsonb(p) FROM progreso p WHERE id_usuario=$1) AS progreso,
    (SELECT COALESCE(jsonb_agg(r), '[]') FROM resueltos r WHERE id_usuario=$1) AS resueltos,
    (SELECT COALESCE(jsonb_agg(i), '[]') FROM intentos i WHERE id_usuario=$1) AS intentos,
    (SELECT COALESCE(jsonb_agg(h), '[]') FROM historial h WHERE id_usuario=$1) AS historial,
    (SELECT COALESCE(jsonb_agg(cc), '[]') FROM circuitos_guardados cc WHERE id_usuario=$1) AS circuitos,
    (SELECT COALESCE(jsonb_agg(e), '[]') FROM ejercicios e WHERE id_autor=$1) AS ejercicios,
    (SELECT COALESCE(jsonb_agg(to_jsonb(s)-'token_hash'), '[]') FROM sesiones s WHERE id_usuario=$1) AS sesiones`, [user.id]);
  return c.json(data);
});

cuenta.delete('/', async c => {
  const { user } = await requireSession(c);
  const { password } = await jsonBody(c, deleteAccountSchema);
  await withTransaction(async execute => {
    const { rows: [row] } = await execute<{ password_hash: string }>('SELECT password_hash FROM usuarios WHERE id_usuario=$1 FOR UPDATE', [user.id]);
    if (!(await verifyPassword(row?.password_hash, password))) throw new ApiError(401, 'credenciales_invalidas', 'La contraseña es incorrecta.');
    await execute("UPDATE ejercicios SET activo=false, id_autor=NULL, codigo_compartir=NULL, visibilidad='privado' WHERE id_autor=$1", [user.id]);
    await execute('DELETE FROM limites_uso WHERE clave=$1 OR clave=$2', ['intento:' + user.id, 'login:correo:' + usageHash(user.correo)]);
    // Las claves foráneas de T2 y de sus extensiones eliminan los datos del usuario.
    await execute('DELETE FROM usuarios WHERE id_usuario=$1', [user.id]);
  });
  clearSession(c);
  return c.json({ ok: true });
});
