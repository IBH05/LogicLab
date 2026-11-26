import { pathToFileURL } from 'node:url';
import { EXERCISES } from '../src/logic/exercises.ts';
import { PATH_ORDER, unitOf } from '../src/logic/path.ts';
import { closeDatabase, withTransaction } from '../server/db/client.ts';

export async function seed() {
  await withTransaction(async execute => {
    for (const exercise of EXERCISES) {
      await execute(`INSERT INTO ejercicios (clave,titulo,enunciado,expresion_objetivo,respuesta_esperada,dificultad,tipo,unidad,orden,definicion)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (clave) DO UPDATE SET titulo=EXCLUDED.titulo,enunciado=EXCLUDED.enunciado,
          expresion_objetivo=EXCLUDED.expresion_objetivo,respuesta_esperada=EXCLUDED.respuesta_esperada,
          dificultad=EXCLUDED.dificultad,tipo=EXCLUDED.tipo,unidad=EXCLUDED.unidad,orden=EXCLUDED.orden,activo=true,
          version=ejercicios.version + (ejercicios.definicion IS DISTINCT FROM EXCLUDED.definicion)::int,
          definicion=EXCLUDED.definicion,actualizado_en=now() WHERE ejercicios.origen='sistema'`,
      [exercise.id, exercise.title, exercise.statement, exercise.start ?? exercise.outputs[0].expr,
        exercise.outputs.map(item => item.expr).join('; '), ['basico','intermedio','avanzado'][exercise.level - 1],
        exercise.kind, unitOf(exercise.id)?.id ?? null, PATH_ORDER.indexOf(exercise.id), JSON.stringify(exercise)]);
    }
  });
  console.log('Ejercicios del sistema sembrados: ' + EXERCISES.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await seed(); }
  catch { console.error('No se pudo sembrar el banco de ejercicios.'); process.exitCode = 1; }
  finally { await closeDatabase(); }
}
