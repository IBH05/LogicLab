import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { config } from '../server/config.ts';

const url = new URL(config.DATABASE_URL);
if (config.DB_DRIVER !== 'pg' || config.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.pathname !== '/logiclab_dev') {
  throw new Error('Solo se puede reiniciar logiclab_dev en PostgreSQL local de desarrollo.');
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
const confirmation = await rl.question('Escribe logiclab_dev para borrar y recrear la base local: ');
rl.close();
if (confirmation !== 'logiclab_dev') {
  console.log('Operación cancelada.');
  process.exit(1);
}
url.pathname = '/postgres';
const { Client } = createRequire(import.meta.url)('pg');
const client = new Client({ connectionString: url.href });
try {
  await client.connect();
  await client.query('DROP DATABASE IF EXISTS logiclab_dev WITH (FORCE)');
  await client.query('CREATE DATABASE logiclab_dev');
} finally {
  await client.end();
}
