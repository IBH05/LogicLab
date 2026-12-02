import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { app } from '../../server/app.ts';
import { config } from '../../server/config.ts';
import { query } from '../../server/db/client.ts';

export const origin = config.APP_ORIGIN[0];
export const password = 'Aprendo-lógica-2026-con-circuitos';
export const nextPassword = 'Practico-álgebra-en-LogicLab-7';
assert.equal(new URL(config.DATABASE_URL).pathname, '/logiclab_test');

export async function send(path, { method = 'GET', cookie, data, headers = {}, raw } = {}) {
  const mutations = method !== 'GET' && method !== 'HEAD';
  const response = await app.request('/api' + path, {
    method,
    headers: { ...(mutations ? { Origin: origin, 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: mutations ? raw ?? JSON.stringify(data ?? {}) : undefined,
  });
  return {
    status: response.status,
    body: await response.json(),
    headers: response.headers,
    cookie: response.headers.getSetCookie().at(-1)?.split(';')[0],
  };
}

export async function register(rol = 'estudiante') {
  const correo = randomUUID() + '@logiclab.example';
  const result = await send('/auth/registro', {
    method: 'POST', data: { nombre: '  Ada de Prueba ', correo: correo.toUpperCase(), password, rol, aceptoPrivacidad: true },
  });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.equal(result.body.correo, correo);
  assert.equal(result.body.nombre, 'Ada de Prueba');
  return { ...result.body, cookie: result.cookie, headers: result.headers };
}

export const login = (correo, value = password) => send('/auth/login', { method: 'POST', data: { correo, password: value } });
export async function resetLimits() {
  await query('DELETE FROM limites_uso');
  await query('DELETE FROM login_bloqueos');
}

export const sendAttempt = (ref, cookie, respuesta, extra = {}) => send('/ejercicios/' + ref + '/intentos', {
  method: 'POST', cookie, data: { respuesta, duracionMs: 58, pistasUsadas: 0, vioSolucion: false, ...extra },
});
