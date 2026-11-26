import { Hono } from 'hono';
import { ApiError, missing } from './middleware/http.ts';
import { limitBody, security } from './middleware/security.ts';
import { auth } from './routes/auth.ts';
import { cuenta } from './routes/cuenta.ts';
import { authoring } from './routes/autor.ts';
import { ejercicios } from './routes/ejercicios.ts';
import { progreso } from './routes/progreso.ts';
import { circuitos } from './routes/circuitos.ts';
import { historial } from './routes/historial.ts';

export const app = new Hono().basePath('/api');
app.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json({ error: { codigo: error.code, mensaje: error.message, detalles: error.details } }, error.status);
  }
  console.error(JSON.stringify({ evento: 'solicitud_fallida', metodo: c.req.method }));
  return c.json({ error: { codigo: 'interno', mensaje: 'No se pudo procesar la solicitud.' } }, 500);
});
app.notFound(() => missing());
app.use('*', security, limitBody);
app.get('/salud', c => c.json({ estado: 'ok' }));
app.route('/auth', auth);
app.route('/cuenta', cuenta);
app.route('/progreso', progreso);
app.route('/ejercicios', ejercicios);
app.route('/ejercicios', authoring);
app.route('/circuitos', circuitos);
app.route('/historial', historial);

export default app;
