import { createRequire } from 'node:module';
import { Pool as NeonPool } from '@neondatabase/serverless';
import { config } from '../config.ts';

export type Row = Record<string, unknown>;
export type Query = <T extends Row = Row>(text: string, params?: readonly unknown[]) =>
  Promise<{ rows: T[]; rowCount: number | null }>;
type Client = { query: Query; release(error?: Error): void };
type Pool = { query: Query; connect(): Promise<Client>; end(): Promise<void>; on(event: 'error', callback: () => void): void };

const require = createRequire(import.meta.url);
const PgPool = require('pg').Pool as new (options: { connectionString: string }) => Pool;
const Driver = config.DB_DRIVER === 'neon' ? NeonPool as unknown as typeof PgPool : PgPool;
const pool = new Driver({ connectionString: config.DATABASE_URL });
pool.on('error', () => console.error(JSON.stringify({ evento: 'conexion_inactiva_interrumpida' })));

export const closeDatabase = () => pool.end();
export const query: Query = (text, params) => pool.query(text, params);

export async function withClient<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    const result = await fn(client.query.bind(client));
    client.release();
    return result;
  } catch (error) {
    client.release(error instanceof Error ? error : new Error('Error de base de datos'));
    throw error;
  }
}

export function withTransaction<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  return withClient(async execute => {
    await execute('BEGIN');
    try {
      const result = await fn(execute);
      await execute('COMMIT');
      return result;
    } catch (error) {
      await execute('ROLLBACK');
      throw error;
    }
  });
}
