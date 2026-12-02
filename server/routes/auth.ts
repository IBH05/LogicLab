import { Hono } from 'hono';
import { changePasswordSchema, emptySchema, loginSchema, registerSchema, type UserAccount } from '../../src/shared/schemas.ts';
import { query, withTransaction } from '../db/client.ts';
import { ApiError, jsonBody, sqlCode } from '../middleware/http.ts';
import { clientKey, refund, reserve, usageHash } from '../middleware/limits.ts';
import { clearSession, requireSession, startSession, writeSession } from '../middleware/session.ts';
import { checkPasswordPolicy, hashPassword, verifyPassword, warmPasswordCheck } from '../security/password.ts';

export const auth = new Hono();
const credentialsError = () => new ApiError(401, 'credenciales_invalidas', 'Correo o contraseña incorrectos');

auth.post('/registro', async c => {
  const data = await jsonBody(c, registerSchema);
  await reserve(c, 'registro:ip:' + clientKey(c), 60, 5);
  checkPasswordPolicy(data.password, data.correo);
  const hash = await hashPassword(data.password);
  try {
    const { user, session } = await withTransaction(async execute => {
      const { rows: [user] } = await execute<UserAccount>(`INSERT INTO usuarios (nombre,correo,password_hash,rol,acepto_privacidad_en)
        VALUES ($1,$2,$3,$4,now()) RETURNING id_usuario AS id, nombre, correo, rol, guardar_historial AS "guardarHistorial"`,
      [data.nombre, data.correo, hash, data.rol]);
      await execute('INSERT INTO progreso (id_usuario) VALUES ($1)', [user.id]);
      await execute('DELETE FROM sesiones WHERE id_usuario=$1 AND expira_en <= now()', [user.id]);
      const session = await startSession(execute, user.id, c.req.header('User-Agent'));
      return { user, session };
    });
    writeSession(c, session.token, session.expires);
    return c.json(user, 201);
  } catch (error) {
    if (sqlCode(error, '23505')) throw new ApiError(409, 'correo_registrado', 'Ya existe una cuenta con ese correo.');
    throw error;
  }
});

auth.post('/login', async c => {
  const { correo, password } = await jsonBody(c, loginSchema);
  await warmPasswordCheck();
  const ip = await reserve(c, 'login:ip:' + clientKey(c), 15, 30);
  const key = usageHash(correo);
  const result = await withTransaction(async execute => {
    await execute('INSERT INTO login_bloqueos (clave) VALUES ($1) ON CONFLICT (clave) DO UPDATE SET clave=EXCLUDED.clave', [key]);
    const { rows: [limit] } = await execute<{ fallos: number; segundos: number }>(`
      SELECT fallos, GREATEST(0, CEIL(EXTRACT(EPOCH FROM
        (CASE WHEN vence_en > clock_timestamp() THEN vence_en - clock_timestamp() ELSE interval '0' END))))::int AS segundos
      FROM login_bloqueos WHERE clave=$1 FOR UPDATE`, [key]);
    if (limit.fallos === 8 && limit.segundos > 0) return { retryAfter: limit.segundos } as const;

    const { rows: [row] } = await execute<UserAccount & { password_hash: string }>(`SELECT id_usuario AS id, nombre, correo, rol,
      guardar_historial AS "guardarHistorial", password_hash FROM usuarios WHERE correo=$1`, [correo]);
    if (!(await verifyPassword(row?.password_hash, password)) || !row) {
      const failures = limit.segundos > 0 ? limit.fallos + 1 : 1;
      await execute(`UPDATE login_bloqueos SET fallos=$2,
        vence_en=CASE WHEN $2::smallint IN (1,8) THEN clock_timestamp() + interval '15 minutes' ELSE vence_en END WHERE clave=$1`,
      [key, failures]);
      return { invalid: true } as const;
    }

    const { password_hash, ...user } = row;
    const { rowCount } = await execute('SELECT 1 FROM usuarios WHERE id_usuario=$1 AND password_hash=$2 FOR UPDATE', [user.id, password_hash]);
    if (!rowCount) throw credentialsError();
    if (password_hash.startsWith('$argon2id$')) {
      await execute('UPDATE usuarios SET password_hash=$2 WHERE id_usuario=$1', [user.id, await hashPassword(password)]);
    }
    await execute('DELETE FROM login_bloqueos WHERE clave=$1', [key]);
    await execute(`DELETE FROM sesiones WHERE expira_en <= now() AND (id_usuario=$1 OR expira_en < now() - interval '1 day')`, [user.id]);
    await execute("DELETE FROM limites_uso WHERE ventana < now() - interval '2 hours'");
    await execute(`DELETE FROM login_bloqueos WHERE clave IN
      (SELECT clave FROM login_bloqueos WHERE vence_en < now() ORDER BY vence_en LIMIT 100 FOR UPDATE SKIP LOCKED)`);
    const session = await startSession(execute, user.id, c.req.header('User-Agent'));
    return { user, session } as const;
  });
  if (result.retryAfter !== undefined) {
    c.header('Retry-After', String(result.retryAfter));
    throw new ApiError(429, 'limite_de_uso', 'Demasiadas solicitudes. Inténtalo más tarde.');
  }
  if (result.invalid) throw credentialsError();
  await refund(ip);
  writeSession(c, result.session.token, result.session.expires);
  return c.json(result.user);
});

auth.post('/logout', async c => {
  await jsonBody(c, emptySchema);
  const { sessionId } = await requireSession(c);
  await query('DELETE FROM sesiones WHERE id_sesion=$1', [sessionId]);
  clearSession(c);
  return c.json({ ok: true });
});

auth.get('/yo', async c => c.json((await requireSession(c)).user));

auth.post('/cambiar-password', async c => {
  const { actual, nueva } = await jsonBody(c, changePasswordSchema);
  const { user, sessionId } = await requireSession(c);
  checkPasswordPolicy(nueva, user.correo);
  await withTransaction(async execute => {
    const { rows: [row] } = await execute<{ password_hash: string }>('SELECT password_hash FROM usuarios WHERE id_usuario=$1 FOR UPDATE', [user.id]);
    if (!(await verifyPassword(row?.password_hash, actual))) {
      const message = 'La contraseña actual no es correcta.';
      throw new ApiError(401, 'password_actual_incorrecta', message, [{ campo: 'actual', motivo: message }]);
    }
    await execute('UPDATE usuarios SET password_hash=$2, actualizado_en=now() WHERE id_usuario=$1', [user.id, await hashPassword(nueva)]);
    await execute('DELETE FROM sesiones WHERE id_usuario=$1 AND id_sesion<>$2', [user.id, sessionId]);
  });
  return c.json({ ok: true });
});
