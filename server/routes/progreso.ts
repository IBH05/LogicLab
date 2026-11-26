import { Hono } from 'hono';
import { importSchema } from '../../src/shared/schemas.ts';
import { query } from '../db/client.ts';
import { jsonBody } from '../middleware/http.ts';
import { requireSession } from '../middleware/session.ts';

export const progreso = new Hono();
progreso.get('/', async c => {
  const { user } = await requireSession(c);
  const { rows: [data] } = await query(`SELECT COALESCE(p.intentos_total,0) AS "intentosTotal",
    COALESCE(p.intentos_correctos,0) AS "intentosCorrectos", p.actualizado_en AS "ultimaActividad",
    ARRAY(SELECT e.clave FROM resueltos r JOIN ejercicios e USING (id_ejercicio)
      WHERE r.id_usuario=$1 AND e.origen='sistema' AND e.activo AND e.clave IS NOT NULL ORDER BY e.clave) AS resueltos
    FROM usuarios u LEFT JOIN progreso p USING (id_usuario) WHERE u.id_usuario=$1`, [user.id]);
  return c.json(data);
});

progreso.post('/importar', async c => {
  const { user } = await requireSession(c);
  const { claves } = await jsonBody(c, importSchema);
  const { rowCount } = await query(`INSERT INTO resueltos (id_usuario,id_ejercicio)
    SELECT $1,id_ejercicio FROM ejercicios WHERE origen='sistema' AND activo AND clave=ANY($2::text[])
    ON CONFLICT DO NOTHING`, [user.id, claves]);
  return c.json({ importados: rowCount });
});
