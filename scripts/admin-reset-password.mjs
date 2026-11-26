import { randomBytes } from 'node:crypto';
import { closeDatabase, withTransaction } from '../server/db/client.ts';
import { hashPassword } from '../server/security/password.ts';
import { mailSchema } from '../src/shared/schemas.ts';

try {
  const input = mailSchema.safeParse(process.argv[2]);
  if (!input.success || process.argv.length !== 3) throw new Error('Uso: node --env-file-if-exists=.env scripts/admin-reset-password.mjs <correo>');
  const password = randomBytes(24).toString('base64url');
  const hash = await hashPassword(password);
  const changed = await withTransaction(async execute => {
    const { rows: [row] } = await execute('UPDATE usuarios SET password_hash=$2,actualizado_en=now() WHERE correo=$1 RETURNING id_usuario', [input.data, hash]);
    if (!row) return false;
    await execute('DELETE FROM sesiones WHERE id_usuario=$1', [row.id_usuario]);
    return true;
  });
  if (!changed) throw new Error('No se encontró esa cuenta.');
  console.log('Contraseña temporal: ' + password);
} catch (error) {
  console.error(error instanceof Error && /^(Uso:|No se encontró)/.test(error.message) ? error.message : 'No se pudo restablecer la contraseña.');
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
