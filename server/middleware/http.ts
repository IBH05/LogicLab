import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { z } from 'zod';

export class ApiError extends Error {
  status: ContentfulStatusCode;
  code: string;
  details: unknown;

  constructor(status: ContentfulStatusCode, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function validated<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new ApiError(400, 'datos_invalidos', 'Revisa los datos enviados.',
    result.error.issues.map(issue => ({ campo: issue.path.join('.'), motivo: issue.code })));
}

export async function jsonBody<T>(context: Context, schema: z.ZodType<T>) {
  let value: unknown;
  try { value = await context.req.json(); }
  catch { throw new ApiError(400, 'json_invalido', 'Envía un cuerpo JSON válido.'); }
  return validated(schema, value);
}

export function sqlCode(error: unknown, code: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

export function missing(message = 'Recurso no encontrado.'): never {
  throw new ApiError(404, 'no_encontrado', message);
}

export function invalid(message: string): never {
  throw new ApiError(400, 'datos_invalidos', message);
}
