import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { config } from '../config.ts';
import { ApiError } from './http.ts';

export const security = createMiddleware(async (c, next) => {
  c.header('Cache-Control', 'no-store');
  c.header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (config.NODE_ENV === 'production') c.header('Strict-Transport-Security', 'max-age=31536000');
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('Origin');
    const mediaType = c.req.header('Content-Type')?.split(';')[0].trim().toLowerCase();
    if (!origin || !config.APP_ORIGIN.includes(origin) || mediaType !== 'application/json') {
      throw new ApiError(403, 'solicitud_no_permitida', 'El origen o el tipo de contenido de la solicitud no está permitido.');
    }
  }
  await next();
});

export const limitBody = bodyLimit({
  maxSize: 256 * 1024,
  onError: () => { throw new ApiError(413, 'cuerpo_demasiado_grande', 'El límite por solicitud es de 256 KB.'); },
});
