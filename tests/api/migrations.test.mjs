import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFile, cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDatabase, withTransaction } from '../../server/db/client.ts';
import { config } from '../../server/config.ts';
import { app } from '../../server/app.ts';
import { migrate } from '../../scripts/migrate.mjs';

assert.equal(new URL(config.DATABASE_URL).pathname, '/logiclab_test');
after(closeDatabase);
const migrations = new URL('../../server/db/migrations/', import.meta.url);
const base = '0001_t2_base.sql';
const tables = ['usuarios', 'ejercicios', 'intentos', 'historial', 'progreso'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('la migración base conserva los bytes del esquema académico', async () => {
  const original = new URL('../../T2 Actividad - 3 Diseño del Modelo de Datos/LogicLab_Esquema_PostgreSQL.sql', import.meta.url);
  assert.equal(sha(await readFile(new URL(base, migrations))), sha(await readFile(original)));
});

test('la base T2 contiene las cinco tablas y las 15 restricciones documentadas', async () => {
  await migrate();
  await withTransaction(async execute => {
    await execute('CREATE SCHEMA prueba_fundaciones');
    await execute('SET LOCAL search_path TO prueba_fundaciones');
    const sql = await readFile(new URL(base, migrations), 'utf8');
    await execute(sql.replace(/^BEGIN;\s*|^COMMIT;\s*$/gmi, ''));
    const result = await execute(`SELECT c.relname AS tabla, count(p.oid)::int AS restricciones
    FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid JOIN pg_constraint p ON p.conrelid = c.oid
    WHERE n.nspname = 'prueba_fundaciones' AND c.relname = ANY($1::text[]) AND p.contype IN ('p','u','f','c')
    GROUP BY c.relname ORDER BY c.relname`, [tables]);
    assert.deepEqual(result.rows.map(row => row.tabla).sort(), tables.toSorted());
    assert.equal(result.rows.reduce((total, row) => total + row.restricciones, 0), 15);
    await execute('DROP SCHEMA prueba_fundaciones CASCADE');
  });
});

test('el ejecutor rechaza ediciones a una migración ya aplicada', async () => {
  await migrate();
  const temp = await mkdtemp(join(tmpdir(), 'logiclab-migrations-'));
  try {
    await cp(fileURLToPath(migrations), temp, { recursive: true });
    await appendFile(join(temp, base), '\n-- cambio de prueba\n');
    await assert.rejects(() => migrate(temp), /Migración aplicada modificada o ausente/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('Hono responde sin abrir un puerto', async () => {
  const response = await app.request('/api/salud');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { estado: 'ok' });
});
