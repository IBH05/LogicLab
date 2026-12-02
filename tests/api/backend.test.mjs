import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { hash as hashArgon2 } from '@node-rs/argon2';
import { EXERCISES, truthRows } from '../../src/logic/exercises.ts';
import { circuitFromExpressions } from '../../src/logic/circuit.ts';
import { seed } from '../../scripts/seed.mjs';
import { migrate } from '../../scripts/migrate.mjs';
import { closeDatabase, query, withTransaction } from '../../server/db/client.ts';
import { commonHashes } from '../../server/security/common-passwords.ts';
import { login, nextPassword, password, register, resetLimits, send, sendAttempt } from './helpers.mjs';

let ada;
let bruno;
let saved;
const emptyCircuit = { nodes: [], wires: [] };
const operations = { operaciones: [{ expresionEntrada: 'A+A', expresionResultado: 'A', operacion: 'simplificacion' }] };
before(async () => {
  await migrate();
  await seed();
  await resetLimits();
  ada = await register('docente');
  bruno = await register();
});
after(async () => {
  if (ada && bruno) await query('DELETE FROM usuarios WHERE id_usuario=ANY($1::uuid[])', [[ada.id, bruno.id]]);
  await resetLimits();
  await closeDatabase();
});

test('el esquema v2 conserva los datos académicos al extender una base T2 ocupada', async () => {
  const root = new URL('../../server/db/migrations/', import.meta.url);
  const files = ['0001_t2_base.sql', '0002_auth_sesiones.sql', '0003_ejercicios_v2.sql', '0004_intentos_progreso_v2.sql'];
  const statements = await Promise.all(files.map(file => readFile(new URL(file, root), 'utf8')));
  // La transacción desechable prueba la DDL y conserva el esquema público.
  await withTransaction(async execute => {
    await execute('CREATE SCHEMA prueba_t2');
    await execute('SET LOCAL search_path TO prueba_t2');
    const apply = sql => execute(sql.replace(/^BEGIN;\s*|^COMMIT;\s*$/gmi, ''));
    await apply(statements[0]);
    const fixture = await readFile(new URL('../../T2 Actividad - 3 Diseño del Modelo de Datos/evidencias_implementacion/pruebas/pruebas_funcionales.sql', import.meta.url), 'utf8');
    assert.ok(fixture.includes('logiclab.example'));
    await execute(`INSERT INTO usuarios(nombre,correo,password_hash) VALUES ('Ana','ANA@logiclab.example','ficticio'),('Luis','luis@logiclab.example','ficticio')`);
    await execute(`INSERT INTO ejercicios(titulo,enunciado,expresion_objetivo,respuesta_esperada,dificultad)
      SELECT 'T2 '||i,'Practica','A','A','basico' FROM generate_series(1,3) i`);
    await execute(`INSERT INTO progreso(id_usuario) SELECT id_usuario FROM usuarios`);
    await execute(`INSERT INTO intentos(id_usuario,id_ejercicio,respuesta_usuario,es_correcto)
      SELECT u.id_usuario,e.id_ejercicio,'A',true FROM usuarios u CROSS JOIN ejercicios e LIMIT 3`);
    await execute(`INSERT INTO historial(id_usuario,expresion_entrada,expresion_resultado,operacion)
      SELECT u.id_usuario,'A+A','A','simplificacion' FROM usuarios u CROSS JOIN generate_series(1,3) LIMIT 5`);
    for (const sql of statements.slice(1)) await apply(sql);
    const { rows: [row] } = await execute(`SELECT (SELECT array_agg(correo ORDER BY correo) FROM usuarios) AS correos,
      (SELECT count(*)::int FROM ejercicios) AS ejercicios,(SELECT count(*)::int FROM progreso) AS progreso,
      (SELECT count(*)::int FROM intentos) AS intentos,(SELECT count(*)::int FROM historial) AS historial`);
    assert.deepEqual(row, { correos: ['ana@logiclab.example', 'luis@logiclab.example'], ejercicios: 3, progreso: 2, intentos: 3, historial: 5 });
    await execute('DROP SCHEMA prueba_t2 CASCADE');
  });
});

test('la siembra es idempotente y la API devuelve el banco canónico', async () => {
  await seed();
  const result = await send('/ejercicios');
  assert.equal(result.status, 200);
  assert.equal(result.body.length, EXERCISES.length);
  assert.deepEqual(new Set(result.body.map(row => row.clave)), new Set(EXERCISES.map(item => item.id)));
  const { rows: [row] } = await query("SELECT count(*)::int AS total FROM ejercicios WHERE origen='sistema' AND clave IS NOT NULL");
  assert.equal(row.total, EXERCISES.length);
});

test('registro normalizado, cookies seguras, login y logout', async () => {
  assert.match(ada.headers.getSetCookie()[0], /HttpOnly/i);
  assert.match(ada.headers.getSetCookie()[0], /SameSite=Lax/i);
  assert.match(ada.headers.getSetCookie()[0], /Path=\//i);
  assert.match(ada.headers.getSetCookie()[0], /Secure/i);
  const { rows: [row] } = await query('SELECT password_hash, token_hash FROM usuarios JOIN sesiones USING(id_usuario) WHERE id_usuario=$1', [ada.id]);
  assert.match(row.password_hash, /^scrypt\$32768\$8\$3\$/);
  assert.deepEqual(row.token_hash, createHash('sha256').update(ada.cookie.slice('ll_session='.length)).digest());
  await query('UPDATE usuarios SET password_hash=$2 WHERE id_usuario=$1', [ada.id, await hashArgon2(password)]);
  const signed = await login(ada.correo, password.normalize('NFD'));
  assert.equal(signed.status, 200);
  const { rows: [updated] } = await query('SELECT password_hash FROM usuarios WHERE id_usuario=$1', [ada.id]);
  assert.match(updated.password_hash, /^scrypt\$/);
  assert.equal((await send('/auth/yo', { cookie: signed.cookie })).body.id, ada.id);
  const logout = await send('/auth/logout', { cookie: signed.cookie, method: 'POST' });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.getSetCookie().at(-1), /Max-Age=0/i);
  assert.equal((await send('/auth/yo', { cookie: signed.cookie })).status, 401);
  const duplicate = await send('/auth/registro', { method: 'POST', data: { nombre: 'Otra', correo: ada.correo, password, rol: 'docente', aceptoPrivacidad: true } });
  assert.equal(duplicate.status, 409);
  assert.ok(commonHashes.size >= 200);
  assert.equal((await send('/auth/registro', { method: 'POST', data: { nombre: 'Otra', correo: 'otra@logiclab.example', password: '1234567890', rol: 'docente', aceptoPrivacidad: true } })).status, 400);
});

test('la sesión vence y el cambio de contraseña revoca otras sesiones', async () => {
  const expired = await login(bruno.correo);
  assert.equal(expired.status, 200);
  await query("UPDATE sesiones SET expira_en=now() - interval '1 second' WHERE token_hash=$1",
    [createHash('sha256').update(expired.cookie.slice('ll_session='.length)).digest()]);
  assert.equal((await send('/auth/yo', { cookie: expired.cookie })).status, 401);
  const other = await login(bruno.correo);
  assert.equal(other.status, 200);
  assert.equal((await send('/auth/cambiar-password', { method: 'POST', cookie: bruno.cookie, data: { actual: password, nueva: nextPassword } })).status, 200);
  assert.equal((await send('/auth/yo', { cookie: other.cookie })).status, 401);
  assert.equal((await send('/auth/yo', { cookie: bruno.cookie })).status, 200);
  assert.equal((await login(bruno.correo)).status, 401);
  assert.equal((await login(bruno.correo, nextPassword)).status, 200);
});

test('CSRF, tamaño, campos extra, cabeceras y límites', async () => {
  const body = { nombre: 'Prueba' };
  const patch = { method: 'PATCH', data: body, cookie: ada.cookie };
  assert.equal((await send('/cuenta', { ...patch, headers: { Origin: 'https://otra.example' } })).status, 403);
  assert.equal((await send('/cuenta', { ...patch, headers: { 'Content-Type': 'text/plain' } })).status, 403);
  assert.equal((await send('/cuenta', { ...patch, raw: JSON.stringify({ nombre: 'a'.repeat(262145) }) })).status, 413);
  assert.equal((await send('/cuenta', { ...patch, data: { ...body, id_usuario: bruno.id } })).status, 400);
  const health = await send('/salud');
  assert.match(health.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(health.headers.get('X-Content-Type-Options'), 'nosniff');
  const invalid = 'Otra clave aleatoria ficticia!';
  const existing = await login(ada.correo, invalid);
  const start = performance.now();
  const unknown = randomUUID() + '@logiclab.example';
  const absent = await login(unknown, invalid);
  assert.equal(absent.status, existing.status);
  assert.deepEqual(absent.body, existing.body);
  assert.ok(performance.now() - start > 5, 'la cuenta ausente verifica un hash con scrypt');
  for (let i = 0; i < 7; i++) assert.equal((await login(unknown, invalid)).status, 401);
  const throttled = await login(unknown, invalid);
  assert.equal(throttled.status, 429);
  assert.ok(Number(throttled.headers.get('Retry-After')) >= 895);
  await query("UPDATE login_bloqueos SET vence_en=now() - interval '1 second' WHERE clave=$1",
    [createHash('sha256').update(unknown).digest('hex')]);
  assert.equal((await login(unknown, invalid)).status, 401);
});

test('progreso y circuitos aíslan usuarios; valores con comillas se guardan como texto', async () => {
  const created = await send('/circuitos', { method: 'POST', cookie: ada.cookie, data: { nombre: "Circuito de O'Neil", definicion: emptyCircuit } });
  assert.equal(created.status, 201);
  saved = created.body.id;
  assert.equal((await send('/circuitos', { cookie: ada.cookie })).body[0].nombre, "Circuito de O'Neil");
  assert.deepEqual((await send('/circuitos', { cookie: bruno.cookie })).body, []);
  assert.equal((await send('/circuitos/' + saved, { method: 'PUT', cookie: bruno.cookie, data: { nombre: 'Ajeno', definicion: emptyCircuit } })).status, 404);
  assert.equal((await send('/circuitos/' + saved, { method: 'DELETE', cookie: bruno.cookie })).status, 404);
  const request = { method: 'POST', cookie: ada.cookie, data: { claves: ['g-xor', 'no-existe'] } };
  assert.equal((await send('/progreso/importar', request)).body.importados, 1);
  assert.equal((await send('/progreso/importar', request)).body.importados, 0);
  assert.deepEqual((await send('/progreso', { cookie: ada.cookie })).body.resueltos, ['g-xor']);
  assert.deepEqual((await send('/progreso', { cookie: bruno.cookie })).body.resueltos, []);
});

test('el servidor corrige cuatro tipos, registra 20 simultáneos y conserva los invariantes', async () => {
  const circuit = circuitFromExpressions('S = A^B; C = A*B');
  const truth = EXERCISES.find(item => item.id === 'tabla-motor');
  const salidas = truthRows(truth).rows.map(row => row.expected);
  const cases = [
    ['comparador', { texto: "A*B'" }, { texto: '0' }],
    ['siete-seg-a', { texto: "A+C+B*D+B'*D'" }, { texto: '1' }],
    ['tabla-motor', { salidas }, { salidas: salidas.map(value => 1 - value) }],
    ['medio-sumador', { circuito: circuit }, { circuito: { ...circuit, wires: [] } }],
  ];
  for (const [ref, right, wrong] of cases) {
    const passed = await sendAttempt(ref, bruno.cookie, right);
    assert.equal(passed.status, 201, JSON.stringify(passed.body));
    assert.equal(passed.body.correcto, true, ref);
    const failed = await sendAttempt(ref, bruno.cookie, wrong);
    assert.equal(failed.status, 201, JSON.stringify(failed.body));
    assert.equal(failed.body.correcto, false, ref);
  }
  assert.equal((await sendAttempt('comparador', bruno.cookie, { texto: '0' }, { correcto: true })).status, 400);
  const concurrent = await Promise.all(Array.from({ length: 20 }, (_, i) =>
    sendAttempt('comparador', bruno.cookie, { texto: i % 2 ? "A*B'" : '0' })));
  assert.equal(concurrent.filter(item => item.status === 201 && item.body.correcto).length, 10);
  assert.ok(concurrent.every(item => item.status === 201));
  const shown = await sendAttempt('bcd-multiplo-3', bruno.cookie, { texto: "A*D + B'*C*D + B*C*D' + A'*B'*C'*D'" }, { vioSolucion: true });
  assert.equal(shown.body.correcto, true);
  assert.equal(shown.body.resuelto, false);
  const result = (await send('/progreso', { cookie: bruno.cookie })).body;
  assert.equal(result.intentosTotal, 29);
  assert.equal(result.intentosCorrectos, 15);
  assert.equal(result.resueltos.length, 4);
});

test('historial optativo, exportación y borrado eliminan todos los datos asociados', async () => {
  assert.equal((await send('/historial', { cookie: ada.cookie })).status, 403);
  assert.equal((await send('/historial', { cookie: ada.cookie, method: 'POST', data: operations })).status, 403);
  assert.equal((await send('/cuenta', { cookie: ada.cookie, method: 'PATCH', data: { guardarHistorial: true } })).status, 200);
  assert.equal((await send('/historial', { cookie: ada.cookie, method: 'POST', data: operations })).status, 201);
  assert.equal((await send('/historial', { cookie: ada.cookie })).body.length, 1);
  assert.equal((await sendAttempt('g-xor', ada.cookie, { salidas: [0, 1, 1, 0] })).status, 201);
  const authored = await query(`INSERT INTO ejercicios (titulo,enunciado,expresion_objetivo,respuesta_esperada,dificultad,origen,id_autor)
    VALUES ('Mío','Ejemplo','A','A','basico','usuario',$1) RETURNING id_ejercicio`, [ada.id]);
  const exported = await send('/cuenta/exportar', { cookie: ada.cookie });
  assert.equal(exported.status, 200);
  assert.equal(exported.body.usuario.id_usuario, ada.id);
  assert.equal(exported.body.circuitos[0].id_circuito, saved);
  assert.equal(exported.body.intentos.length, 1);
  assert.equal(exported.body.ejercicios.length, 1);
  assert.ok(!('password_hash' in exported.body.usuario));
  assert.ok(!('token_hash' in exported.body.sesiones[0]));
  const deletion = await send('/cuenta', { cookie: ada.cookie, method: 'DELETE', data: { password } });
  assert.equal(deletion.status, 200);
  assert.equal((await send('/auth/yo', { cookie: ada.cookie })).status, 401);
  const { rows: [remaining] } = await query(`SELECT (SELECT count(*)::int FROM usuarios WHERE id_usuario=$1) AS usuarios,
    (SELECT count(*)::int FROM sesiones WHERE id_usuario=$1) AS sesiones,(SELECT count(*)::int FROM progreso WHERE id_usuario=$1) AS progreso,
    (SELECT count(*)::int FROM resueltos WHERE id_usuario=$1) AS resueltos,(SELECT count(*)::int FROM historial WHERE id_usuario=$1) AS historial,
    (SELECT count(*)::int FROM intentos WHERE id_usuario=$1) AS intentos,(SELECT count(*)::int FROM circuitos_guardados WHERE id_usuario=$1) AS circuitos`, [ada.id]);
  assert.ok(Object.values(remaining).every(count => count === 0));
  const id = authored.rows[0].id_ejercicio;
  const { rows: [retired] } = await query('SELECT activo,id_autor FROM ejercicios WHERE id_ejercicio=$1', [id]);
  assert.deepEqual(retired, { activo: false, id_autor: null });
  await query('DELETE FROM ejercicios WHERE id_ejercicio=$1', [id]);
});

test('el operador puede restablecer una contraseña y revocar todas las sesiones', async () => {
  const run = promisify(execFile);
  const { stdout } = await run(process.execPath, ['scripts/admin-reset-password.mjs', bruno.correo]);
  const reset = /^Contraseña temporal: ([a-zA-Z0-9_-]{32})\s*$/.exec(stdout);
  assert.ok(reset);
  assert.equal((await send('/auth/yo', { cookie: bruno.cookie })).status, 401);
  assert.equal((await login(bruno.correo, nextPassword)).status, 401);
  assert.equal((await login(bruno.correo, reset[1])).status, 200);
});
