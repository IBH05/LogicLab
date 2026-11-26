import { Hono } from 'hono';
import { emptySchema, idSchema, savedCircuitSchema } from '../../src/shared/schemas.ts';
import { canConnect, isValidLabel, type Circuit } from '../../src/logic/circuit.ts';
import { query, withTransaction } from '../db/client.ts';
import { ApiError, invalid, jsonBody, missing, validated } from '../middleware/http.ts';
import { requireSession } from '../middleware/session.ts';

export function validateCircuit(circuit: Circuit) {
  const nodeIds = new Set(circuit.nodes.map(node => node.id));
  const wireIds = new Set(circuit.wires.map(wire => wire.id));
  const io = circuit.nodes.filter(node => node.type === 'INPUT' || node.type === 'OUTPUT');
  const labels = new Set(io.map(node => node.type + ':' + node.label));
  if (nodeIds.size !== circuit.nodes.length || wireIds.size !== circuit.wires.length ||
      labels.size !== io.length || io.some(node => !isValidLabel(node.label))) invalid('El circuito contiene identificadores o nombres duplicados o inválidos.');
  if (circuit.nodes.filter(node => node.type === 'INPUT').length > 20) invalid('El circuito admite hasta 20 variables de entrada.');
  const checked: Circuit = { nodes: circuit.nodes, wires: [] };
  const occupied = new Set<string>();
  for (const wire of circuit.wires) {
    const destination = wire.to + ':' + wire.pin;
    if (occupied.has(destination) || !canConnect(checked, wire.from, wire.to, wire.pin)) invalid('El circuito contiene una conexión inválida o un ciclo.');
    occupied.add(destination);
    checked.wires.push(wire);
  }
}

function definition(circuit: Circuit) {
  validateCircuit(circuit);
  const json = JSON.stringify(circuit);
  if (Buffer.byteLength(json) > 200 * 1024) throw new ApiError(413, 'circuito_demasiado_grande', 'El circuito admite hasta 200 KB.');
  return json;
}

export const circuitos = new Hono();
circuitos.get('/', async c => {
  const { user } = await requireSession(c);
  const { rows } = await query(`SELECT id_circuito AS id,nombre,definicion,actualizado_en AS "actualizadoEn"
    FROM circuitos_guardados WHERE id_usuario=$1 ORDER BY actualizado_en DESC`, [user.id]);
  return c.json(rows);
});

circuitos.post('/', async c => {
  const { user } = await requireSession(c);
  const input = await jsonBody(c, savedCircuitSchema);
  const json = definition(input.definicion);
  const result = await withTransaction(async execute => {
    await execute('SELECT id_usuario FROM usuarios WHERE id_usuario=$1 FOR UPDATE', [user.id]);
    const { rows: [quota] } = await execute<{ total: number }>('SELECT count(*)::int AS total FROM circuitos_guardados WHERE id_usuario=$1', [user.id]);
    if (quota.total >= 50) throw new ApiError(409, 'limite_circuitos', 'Puedes guardar hasta 50 circuitos.');
    return execute(`INSERT INTO circuitos_guardados (id_usuario,nombre,definicion) VALUES ($1,$2,$3)
      RETURNING id_circuito AS id,nombre,definicion,actualizado_en AS "actualizadoEn"`, [user.id, input.nombre, json]);
  });
  return c.json(result.rows[0], 201);
});

circuitos.put('/:id', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  const input = await jsonBody(c, savedCircuitSchema);
  const { rows: [row] } = await query(`UPDATE circuitos_guardados SET nombre=$3,definicion=$4,actualizado_en=now()
    WHERE id_circuito=$1 AND id_usuario=$2 RETURNING id_circuito AS id,nombre,definicion,actualizado_en AS "actualizadoEn"`,
  [id, user.id, input.nombre, definition(input.definicion)]);
  if (!row) return missing();
  return c.json(row);
});

circuitos.delete('/:id', async c => {
  const { user } = await requireSession(c);
  const id = validated(idSchema, c.req.param('id'));
  await jsonBody(c, emptySchema);
  const { rowCount } = await query('DELETE FROM circuitos_guardados WHERE id_circuito=$1 AND id_usuario=$2', [id, user.id]);
  if (!rowCount) return missing();
  return c.json({ ok: true });
});
