import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { closeDatabase, withClient } from '../server/db/client.ts';

const defaultDirectory = fileURLToPath(new URL('../server/db/migrations/', import.meta.url));

export async function migrate(directory = defaultDirectory) {
  const migrations = [];
  for (const name of (await readdir(directory)).filter(name => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort()) {
    const bytes = await readFile(new URL(name, pathToFileURL(directory + '/')));
    migrations.push({ name, sql: bytes.toString('utf8'), checksum: createHash('sha256').update(bytes).digest('hex') });
  }

  await withClient(async execute => {
    await execute('SELECT pg_advisory_lock($1)', [749342103]);
    try {
      await execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY, checksum TEXT NOT NULL, aplicado_en TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      const { rows } = await execute('SELECT version, checksum FROM schema_migrations');
      const checksums = new Map(rows.map(row => [row.version, row.checksum]));
      for (const [name, checksum] of checksums) {
        if (migrations.find(file => file.name === name)?.checksum !== checksum) {
          throw new Error('Migración aplicada modificada o ausente: ' + name);
        }
      }
      for (const { name, sql, checksum } of migrations) {
        if (checksums.has(name)) continue;
        if (!/^\s*(?:--[^\n]*\n\s*)*BEGIN;/i.test(sql) || !/COMMIT;\s*$/i.test(sql)) {
          throw new Error('La migración debe declarar BEGIN y COMMIT: ' + name);
        }
        try {
          await execute(sql.replace(/COMMIT;\s*$/i, ''));
          await execute('INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)', [name, checksum]);
          await execute('COMMIT');
          console.log('Migración aplicada: ' + name);
        } catch (error) {
          await execute('ROLLBACK');
          throw error;
        }
      }
    } finally {
      await execute('SELECT pg_advisory_unlock($1)', [749342103]);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await migrate(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await closeDatabase(); }
}
