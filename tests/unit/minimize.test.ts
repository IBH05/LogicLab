import { expect, it } from 'vitest';
import { evaluateAst } from '../../src/logic/boolean';
import { parseExpression } from '../../src/logic/circuit';
import { checkExpressionAnswer, EXERCISES } from '../../src/logic/exercises';
import { minimize, truthBitset, verifyCoverage, type FunctionSpec } from '../../src/logic/minimize';
import { createMinimizeHandler, type WorkerReply } from '../../src/workers/minimizeProtocol';

let seed = 83741;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const vars = (n: number) => Array.from({ length: n }, (_, i) => 'V' + i);
const bitCount = (n: number) => n.toString(2).replaceAll('0', '').length;
const score = (spec: FunctionSpec, result = minimize(spec)) => [result.terms.length, result.terms.reduce((sum, cube) => sum + spec.vars.length - bitCount(cube.mask), 0)];

function brute(spec: FunctionSpec) {
  const n = spec.vars.length;
  const allowed = new Set([...spec.on, ...spec.dc]);
  const cubes: { coverage: number; literals: number }[] = [];
  for (let mask = 0; mask < 2 ** n; mask++) for (let value = 0; value < 2 ** n; value++) {
    if (value & mask) continue;
    let valid = true;
    for (let row = 0; row < 2 ** n; row++) if ((row & ~mask) === value && !allowed.has(row)) valid = false;
    if (!valid) continue;
    const coverage = spec.on.reduce((bits, row, i) => (row & ~mask) === value ? bits | (1 << i) : bits, 0);
    if (coverage) cubes.push({ coverage, literals: n - bitCount(mask) });
  }
  const full = (1 << spec.on.length) - 1;
  const table = new Float64Array(full + 1).fill(Infinity);
  table[0] = 0;
  for (let state = 0; state < full; state++) {
    if (table[state] === Infinity) continue;
    for (const cube of cubes) {
      const next = state | cube.coverage;
      table[next] = Math.min(table[next], table[state] + 100 + cube.literals);
    }
  }
  return [Math.floor(table[full] / 100), table[full] % 100];
}

it('iguala por fuerza bruta el mínimo de términos y el desempate por literales', () => {
  for (let n = 1; n <= 4; n++) {
    for (let i = 0; i < 24; i++) {
      const spec = { vars: vars(n), on: [] as number[], dc: [] as number[] };
      for (let row = 0; row < 2 ** n; row++) {
        const sample = random();
        if (sample < 0.45) spec.on.push(row);
        else if (sample < 0.7) spec.dc.push(row);
      }
      const result = minimize(spec);
      expect(result.exact).toBe(true);
      expect(score(spec, result)).toEqual(brute(spec));
    }
  }
});

it('verifica 200 funciones reproducibles con y sin condiciones X', () => {
  for (let i = 0; i < 200; i++) {
    const n = 3 + i % 6;
    const spec = { vars: vars(n), on: [] as number[], dc: [] as number[] };
    for (let row = 0; row < 2 ** n; row++) {
      const sample = random();
      if (sample < 0.35) spec.on.push(row);
      else if (i % 2 && sample < 0.55) spec.dc.push(row);
    }
    expect(verifyCoverage(spec, minimize(spec, { method: i % 2 ? 'heuristico' : 'exacto', maxNodes: 500 }).terms)).toBe(true);
  }
});

it('el segmento BCD se resuelve con cuatro productos y seis literales', () => {
  const spec = { vars: ['A', 'B', 'C', 'D'], on: [0, 2, 3, 5, 6, 7, 8, 9], dc: [10, 11, 12, 13, 14, 15] };
  expect(score(spec)).toEqual([4, 6]);
  expect(score(spec)).toEqual(brute(spec));
  const exercise = EXERCISES.find(item => item.id === 'siete-seg-a')!;
  expect(checkExpressionAnswer(exercise, "A + C + B*D + B'*D'").status).toBe('ok');
  expect(checkExpressionAnswer(exercise, '1').status).toBe('wrong');
});

it('un presupuesto de búsqueda agotado conserva la cobertura y quita la marca de exactitud', () => {
  const spec = { vars: vars(4), on: [1, 3, 4, 5, 7, 8, 9], dc: [14] };
  const result = minimize(spec, { maxNodes: 0, timeoutMs: 0 });
  expect(result).toMatchObject({ exact: false, timedOut: true, method: 'heuristico' });
  expect(verifyCoverage(spec, result.terms)).toBe(true);
});

it('truthBitset coincide con evaluateAst en 100 expresiones', () => {
  for (let i = 0; i < 100; i++) {
    const names = vars(1 + i % 10);
    const expr = Array.from({ length: 10 }, () => names[Math.floor(random() * names.length)] + (random() < 0.5 ? "'" : ''))
      .reduce((left, item) => '(' + left + ['*', '+', '^'][Math.floor(random() * 3)] + item + ')');
    const ast = parseExpression(expr);
    const bits = truthBitset(ast, names);
    for (let row = 0; row < 2 ** names.length; row++) {
      const env = Object.fromEntries(names.map((name, j) => [name, (row >>> (names.length - j - 1)) & 1]));
      if (((bits[row >>> 5] >>> (row & 31)) & 1) !== evaluateAst(ast, env)) throw new Error('Diferencia en ' + expr);
    }
  }
});

it('el protocolo entrega progreso, resultado y cancelación cooperativa', async () => {
  const messages: WorkerReply[] = [];
  const handle = createMinimizeHandler(reply => messages.push(reply));
  const spec = { vars: vars(3), on: [0, 3, 4], dc: [7] };
  await handle({ type: 'run', id: 1, spec });
  expect(messages.map(message => message.type)).toContain('progress');
  expect(messages.at(-1)).toMatchObject({ type: 'result', id: 1 });
  const pending = handle({ type: 'run', id: 2, spec });
  await handle({ type: 'cancel', id: 2 });
  await pending;
  expect(messages.at(-1)).toEqual({ type: 'cancelled', id: 2 });
});
