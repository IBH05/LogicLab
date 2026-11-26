import { randomUUID, randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { exerciseDraftSchema, exerciseFromDraft, type ExerciseDraft, type ExerciseRecord } from '../../src/shared/exercise-definition.ts';
import { emptySchema, idSchema } from '../../src/shared/schemas.ts';
import { query, withTransaction } from '../db/client.ts';
import { ApiError, invalid, jsonBody, missing, sqlCode, validated } from '../middleware/http.ts';
import { requireSession } from '../middleware/session.ts';

const selectFields = `id_ejercicio AS id, clave, version, definicion AS ejercicio, visibilidad, codigo_compartir AS "codigoCompartir"`;
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function definition(draft: ExerciseDraft, id: string) {
  let exercise;
  try { exercise = exerciseFromDraft(draft, id); }
  catch (error) { return invalid(error instanceof Error ? error.message : 'La definición del ejercicio es inválida.'); }
  const json = JSON.stringify(exercise);
  if (Buffer.byteLength(json) > 20 * 1024) throw new ApiError(413, 'ejercicio_demasiado_grande', 'La definición admite hasta 20 KB.');
  return json;
}

export const authoring = new Hono();
authoring.post('/', async c => {
  const { user } = await requireSession(c);
  if (user.rol !== 'docente') throw new ApiError(403, 'rol_requerido', 'Solo una cuenta de docente puede crear ejercicios.');
  const draft = await jsonBody(c, exerciseDraftSchema);
  const id = randomUUID();
  const json = definition(draft, id);
  const { rows: [row] } = await withTransaction(async execute => {
    const { rowCount } = await execute('SELECT 1 FROM usuarios WHERE id_usuario=$1 FOR UPDATE', [user.id]);
    if (!rowCount) return missing();
    const { rows: [quota] } = await execute<{ total: number }>("SELECT count(*)::int AS total FROM ejercicios WHERE id_autor=$1 AND origen='usuario' AND activo", [user.id]);
    if (quota.total >= 100) throw new ApiError(409, 'limite_ejercicios', 'Puedes conservar hasta 100 ejercicios activos.');
    return execute<ExerciseRecord>(`INSERT INTO ejercicios (
      id_ejercicio,id_autor,titulo,enunciado,expresion_objetivo,respuesta_esperada,dificultad,tipo,origen,definicion)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'usuario',$9) RETURNING ` + selectFields,
    [id, user.id, draft.title, draft.statement, draft.start ?? draft.outputs[0].expr, draft.outputs.map(row => row.expr).join('; '),
      ['basico','intermedio','avanzado'][draft.level - 1], draft.kind, json]);
  });
  return c.json(row, 201);
});

authoring.put('/:id', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  const draft = await jsonBody(c, exerciseDraftSchema);
  const { rows: [row] } = await query<ExerciseRecord>(`UPDATE ejercicios SET titulo=$3,enunciado=$4,expresion_objetivo=$5,
    respuesta_esperada=$6,dificultad=$7,tipo=$8,definicion=$9,version=version+1,actualizado_en=now()
    WHERE id_ejercicio=$1 AND id_autor=$2 AND origen='usuario' AND activo RETURNING ` + selectFields,
  [id, user.id, draft.title, draft.statement, draft.start ?? draft.outputs[0].expr, draft.outputs.map(output => output.expr).join('; '),
    ['basico','intermedio','avanzado'][draft.level - 1], draft.kind, definition(draft, id)]);
  if (!row) return missing('El ejercicio no está disponible.');
  return c.json(row);
});

authoring.delete('/:id', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  await jsonBody(c, emptySchema);
  const { rowCount } = await query(`UPDATE ejercicios SET activo=false,codigo_compartir=NULL,visibilidad='privado',actualizado_en=now()
    WHERE id_ejercicio=$1 AND id_autor=$2 AND origen='usuario' AND activo`, [id, user.id]);
  if (!rowCount) return missing('El ejercicio no está disponible.');
  return c.json({ ok: true });
});

authoring.post('/:id/codigo', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  await jsonBody(c, emptySchema);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = [...randomBytes(10)].map(byte => alphabet[byte & 31]).join('');
    try {
      const { rows: [row] } = await query<ExerciseRecord>(`UPDATE ejercicios SET codigo_compartir=$3,visibilidad='enlace',actualizado_en=now()
        WHERE id_ejercicio=$1 AND id_autor=$2 AND origen='usuario' AND activo
        AND codigo_compartir IS DISTINCT FROM $3 RETURNING ` + selectFields, [id, user.id, code]);
      if (row) return c.json(row);
      const { rowCount } = await query("SELECT 1 FROM ejercicios WHERE id_ejercicio=$1 AND id_autor=$2 AND origen='usuario' AND activo", [id, user.id]);
      if (!rowCount) return missing('El ejercicio no está disponible.');
    } catch (error) {
      if (!sqlCode(error, '23505')) throw error;
    }
  }
  throw new ApiError(409, 'codigo_no_disponible', 'Vuelve a intentar generar el enlace.');
});

authoring.delete('/:id/codigo', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  await jsonBody(c, emptySchema);
  const { rows: [row] } = await query<ExerciseRecord>(`UPDATE ejercicios SET codigo_compartir=NULL,visibilidad='privado',actualizado_en=now()
    WHERE id_ejercicio=$1 AND id_autor=$2 AND origen='usuario' AND activo RETURNING ` + selectFields, [id, user.id]);
  if (!row) return missing('El ejercicio no está disponible.');
  return c.json(row);
});
