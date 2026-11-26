import { Hono } from 'hono';
import { attemptSchema, exerciseRefSchema, idSchema, ownExercisesQuery, type Answer } from '../../src/shared/schemas.ts';
import { checkCircuit } from '../../src/logic/circuit.ts';
import { checkExpressionAnswer, checkTruthAnswer, type Exercise } from '../../src/logic/exercises.ts';
import { query, withTransaction, type Query } from '../db/client.ts';
import { invalid, jsonBody, missing, validated } from '../middleware/http.ts';
import { reserve } from '../middleware/limits.ts';
import { optionalSession, requireSession } from '../middleware/session.ts';
import { validateCircuit } from './circuitos.ts';

export type ExerciseRow = {
  id: string; clave: string | null; version: number; ejercicio: Exercise;
  visibilidad: 'privado' | 'enlace'; codigoCompartir: string | null;
};
const selectExercise = `SELECT id_ejercicio AS id, clave, version, definicion AS ejercicio,
  visibilidad, codigo_compartir AS "codigoCompartir" FROM ejercicios`;

async function findExercise(execute: Query, reference: string, userId: string | null, lock = false) {
  const uuid = idSchema.safeParse(reference);
  const sql = selectExercise + ` WHERE activo AND (
    (origen='sistema' AND clave IS NOT NULL AND (id_ejercicio=$1 OR clave=$2))
    OR (origen='usuario' AND id_autor=$3 AND id_ejercicio=$1)
    OR (origen='usuario' AND visibilidad='enlace' AND codigo_compartir=$2)
  )` + (lock ? ' FOR SHARE' : '');
  return (await execute<ExerciseRow>(sql, [uuid.success ? uuid.data : null, reference, userId])).rows[0];
}

function grade(exercise: Exercise, answer: Answer) {
  if ((exercise.kind === 'expression' || exercise.kind === 'simplify') && 'texto' in answer) {
    return checkExpressionAnswer(exercise, answer.texto);
  }
  if (exercise.kind === 'truth' && 'salidas' in answer) {
    if (answer.salidas.length !== 2 ** exercise.vars.length) invalid('Completa todas las filas de la tabla.');
    return checkTruthAnswer(exercise, answer.salidas);
  }
  if (exercise.kind === 'circuit' && 'circuito' in answer) {
    validateCircuit(answer.circuito);
    const vars = new Set(exercise.vars.map(variable => variable.name));
    const inputs = answer.circuito.nodes.filter(node => node.type === 'INPUT');
    if (inputs.length !== vars.size || inputs.some(node => !vars.has(node.label))) {
      return { status: 'wrong', message: 'Usa las entradas indicadas en el ejercicio.' };
    }
    const verdict = checkCircuit(answer.circuito, exercise.outputs, { allowed: exercise.allowedGates, maxGates: exercise.maxGates });
    return { ...verdict, status: verdict.ok ? 'ok' : 'wrong', message: verdict.ok ? '¡Correcto! El circuito es equivalente.' : verdict.messages[0] ?? 'Hay una salida que difiere de la esperada.' };
  }
  return invalid('La respuesta no corresponde al tipo de ejercicio.');
}

export const ejercicios = new Hono();
ejercicios.get('/', async c => {
  const { mios } = validated(ownExercisesQuery, c.req.query());
  if (mios) {
    const { user } = await requireSession(c);
    const { rows } = await query<ExerciseRow>(selectExercise + " WHERE origen='usuario' AND id_autor=$1 AND activo ORDER BY actualizado_en DESC", [user.id]);
    return c.json(rows);
  }
  const { rows } = await query<ExerciseRow>(selectExercise + " WHERE origen='sistema' AND clave IS NOT NULL AND activo ORDER BY orden", []);
  return c.json(rows);
});

ejercicios.get('/:ref', async c => {
  const reference = validated(exerciseRefSchema, c.req.param('ref'));
  const session = await optionalSession(c);
  const exercise = await findExercise(query, reference, session?.user.id ?? null);
  if (!exercise) return missing('El ejercicio no está disponible.');
  return c.json(exercise);
});

ejercicios.post('/:id/intentos', async c => {
  const reference = validated(exerciseRefSchema, c.req.param('id'));
  const { user } = await requireSession(c);
  const attempt = await jsonBody(c, attemptSchema);
  await reserve(c, 'intento:' + user.id, 10, 60);
  const result = await withTransaction(async execute => {
    const { rowCount } = await execute('SELECT 1 FROM usuarios WHERE id_usuario=$1 FOR UPDATE', [user.id]);
    if (!rowCount) return missing();
    const row = await findExercise(execute, reference, user.id, true);
    if (!row) return missing('El ejercicio no está disponible.');
    const verdict = grade(row.ejercicio, attempt.respuesta);
    const correct = verdict.status === 'ok';
    const json = JSON.stringify(attempt.respuesta);
    await execute(`INSERT INTO intentos (id_usuario,id_ejercicio,respuesta_usuario,es_correcto,duracion_ms,respuesta_json,
      pistas_usadas,vio_solucion,version_ejercicio) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [user.id, row.id, 'texto' in attempt.respuesta ? attempt.respuesta.texto : json, correct,
      attempt.duracionMs, json, attempt.pistasUsadas, attempt.vioSolucion, row.version]);
    await execute(`INSERT INTO progreso (id_usuario,intentos_total,intentos_correctos) VALUES ($1,1,$2)
      ON CONFLICT (id_usuario) DO UPDATE SET intentos_total=progreso.intentos_total+1,
      intentos_correctos=progreso.intentos_correctos+EXCLUDED.intentos_correctos, actualizado_en=now()`,
    [user.id, correct ? 1 : 0]);
    if (correct && !attempt.vioSolucion) {
      await execute('INSERT INTO resueltos (id_usuario,id_ejercicio) VALUES ($1,$2) ON CONFLICT DO NOTHING', [user.id, row.id]);
    }
    return { correcto: correct, resuelto: correct && !attempt.vioSolucion, veredicto: verdict };
  });
  return c.json(result, 201);
});
