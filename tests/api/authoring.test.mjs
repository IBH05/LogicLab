import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { circuitFromExpressions } from '../../src/logic/circuit.ts';
import { migrate } from '../../scripts/migrate.mjs';
import { closeDatabase, query } from '../../server/db/client.ts';
import { register, resetLimits, send, sendAttempt } from './helpers.mjs';

let teacher;
let colleague;
let student;
const created = [];
const draft = {
  title: 'AND para el laboratorio', statement: 'Conecta <script>texto plano</script> a la salida.',
  topic: 'Electrónica', level: 1, kind: 'circuit', vars: [{ name: 'A', desc: '' }, { name: 'B', desc: '' }],
  outputs: [{ name: 'F', expr: 'A*B' }], maxGates: 3, hints: ['Usa las dos entradas.'], explanation: 'F vale 1 cuando A y B valen 1.',
};
const create = async (cookie, data = draft) => {
  const reply = await send('/ejercicios', { method: 'POST', cookie, data });
  if (reply.status === 201) created.push(reply.body.id);
  return reply;
};
before(async () => {
  await migrate();
  await resetLimits();
  teacher = await register('docente');
  colleague = await register('docente');
  student = await register();
});
after(async () => {
  const ids = [teacher?.id, colleague?.id, student?.id].filter(Boolean);
  if (ids.length) await query('DELETE FROM usuarios WHERE id_usuario=ANY($1::uuid[])', [ids]);
  if (created.length) await query('DELETE FROM ejercicios WHERE id_ejercicio=ANY($1::uuid[])', [created]);
  await resetLimits();
  await closeDatabase();
});

test('la creación corresponde a docentes y los ejercicios son privados por defecto', async () => {
  assert.equal((await create(student.cookie)).status, 403);
  const { status, body } = await create(teacher.cookie);
  assert.equal(status, 201, JSON.stringify(body));
  assert.equal(body.visibilidad, 'privado');
  assert.equal(body.codigoCompartir, null);
  assert.deepEqual(body.ejercicio.advertencias, ['No se pudo comprobar que el ejercicio sea realizable']);
  assert.match(body.ejercicio.statement, /<script>texto plano<\/script>/);
  const path = '/ejercicios/' + body.id;
  assert.equal((await send(path)).status, 404);
  assert.equal((await send(path, { cookie: colleague.cookie })).status, 404);
  assert.equal((await send(path, { cookie: teacher.cookie })).status, 200);
  assert.equal((await send(path, { method: 'PUT', cookie: colleague.cookie, data: draft })).status, 404);
  assert.equal((await send(path, { method: 'DELETE', cookie: colleague.cookie })).status, 404);
  assert.equal((await send(path + '/codigo', { method: 'POST', cookie: colleague.cookie })).status, 404);
  assert.deepEqual((await send('/ejercicios?mios=1', { cookie: colleague.cookie })).body, []);
});

test('rechaza sintaxis, variables, solapes X y una solución NAND que supera el límite', async () => {
  const cases = [
    [{ ...draft, outputs: [{ name: 'F', expr: 'A+(' }] }, /expresi|paréntesis|fin|token/i],
    [{ ...draft, outputs: [{ name: 'F', expr: 'A*X' }] }, /variables declaradas/],
    [{ ...draft, kind: 'simplify', maxGates: undefined, dontCare: [3] }, /solapar/],
    [{ ...draft, allowedGates: ['NAND'], maxGates: 1 }, /NAND supera/],
  ];
  for (const [input, reason] of cases) {
    const result = await create(teacher.cookie, input);
    assert.equal(result.status, 400, JSON.stringify(result.body));
    assert.match(result.body.error.mensaje, reason);
  }
});

test('los códigos se regeneran y revocan, las ediciones versionan y el borrado conserva intentos', async () => {
  const { body: stored } = await create(teacher.cookie);
  const path = '/ejercicios/' + stored.id;
  const codePath = path + '/codigo';
  const codeMutation = { method: 'POST', cookie: teacher.cookie };
  const published = await send(codePath, codeMutation);
  assert.equal(published.status, 200);
  const firstCode = published.body.codigoCompartir;
  assert.match(firstCode, /^[2-9A-HJ-NP-Z]{10}$/);
  assert.equal((await send('/ejercicios/' + firstCode)).status, 200);
  assert.equal((await send(path)).status, 404);
  assert.ok((await send('/ejercicios')).body.every(item => item.id !== stored.id));
  assert.deepEqual((await send('/ejercicios?mios=1', { cookie: student.cookie })).body, []);

  const circuit = circuitFromExpressions('F=A*B');
  const first = await sendAttempt(firstCode, student.cookie, { circuito: circuit });
  assert.equal(first.body.correcto, true);
  const edited = await send(path, { method: 'PUT', cookie: teacher.cookie, data: { ...draft, title: 'AND revisado' } });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.version, 2);
  const second = await sendAttempt(firstCode, student.cookie, { circuito: circuit });
  assert.equal(second.body.correcto, true);
  const republished = await send(codePath, codeMutation);
  const newCode = republished.body.codigoCompartir;
  assert.notEqual(firstCode, newCode);
  assert.equal((await send('/ejercicios/' + firstCode)).status, 404);
  assert.equal((await send('/ejercicios/' + newCode)).status, 200);
  const revoked = await send(codePath, { method: 'DELETE', cookie: teacher.cookie });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.body.visibilidad, 'privado');
  assert.equal((await send('/ejercicios/' + newCode)).status, 404);
  assert.equal((await send(path, { method: 'DELETE', cookie: teacher.cookie })).status, 200);
  assert.equal((await send(path, { cookie: teacher.cookie })).status, 404);
  const { rows } = await query('SELECT version_ejercicio FROM intentos WHERE id_ejercicio=$1 ORDER BY version_ejercicio', [stored.id]);
  assert.deepEqual(rows.map(item => item.version_ejercicio), [1, 2]);
});
