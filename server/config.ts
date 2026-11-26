import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DB_DRIVER: z.enum(['pg', 'neon']),
  APP_ORIGIN: z.string().transform(value => value.split(',').map(origin => origin.trim())).pipe(
    z.array(z.url({ protocol: /^https?$/ }).refine(value => new URL(value).origin === value)).min(1),
  ),
  SESSION_DAYS: z.coerce.number().int().min(1).max(30),
  NODE_ENV: z.enum(['development', 'test', 'production']),
});

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw new Error('Variables de entorno ausentes o inválidas: ' + parsed.error.issues.map(issue => issue.path.join('.')).join(', '));
  }
  return parsed.data;
}

export const config = readConfig();
