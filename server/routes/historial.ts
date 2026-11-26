import { Hono } from 'hono';
import { historyQuery, historySchema } from '../../src/shared/schemas.ts';
import { query } from '../db/client.ts';
import { ApiError, jsonBody, validated } from '../middleware/http.ts';
import { requireSession } from '../middleware/session.ts';

export const historial = new Hono();
const disabled = () => new ApiError(403, 'historial_desactivado', 'Activa el historial en tu cuenta para usarlo.');
historial.get('/', async c => {
  const { user } = await requireSession(c);
  if (!user.guardarHistorial) throw disabled();
  const { limite } = validated(historyQuery, c.req.query());
  const { rows } = await query(`SELECT h.id_historial AS id,h.expresion_entrada AS "expresionEntrada",
    h.expresion_resultado AS "expresionResultado",h.operacion,h.registrado_en AS "registradoEn"
    FROM historial h JOIN usuarios u USING (id_usuario)
    WHERE h.id_usuario=$1 AND u.guardar_historial ORDER BY h.registrado_en DESC LIMIT $2`, [user.id, limite ?? 50]);
  return c.json(rows);
});

historial.post('/', async c => {
  const { user } = await requireSession(c);
  if (!user.guardarHistorial) throw disabled();
  const { operaciones } = await jsonBody(c, historySchema);
  const { rowCount } = await query(`INSERT INTO historial (id_usuario,expresion_entrada,expresion_resultado,operacion)
    SELECT u.id_usuario,x."expresionEntrada",x."expresionResultado",x.operacion FROM usuarios u
    CROSS JOIN jsonb_to_recordset($2::jsonb) AS x("expresionEntrada" text,"expresionResultado" text,operacion text)
    WHERE u.id_usuario=$1 AND u.guardar_historial`, [user.id, JSON.stringify(operaciones)]);
  if (!rowCount) throw disabled();
  return c.json({ guardados: rowCount }, 201);
});
