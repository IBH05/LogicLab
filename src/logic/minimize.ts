import type { Ast, QmResult } from './boolean.ts';

export type FunctionSpec = { vars: string[]; on: number[]; dc: number[] };
export type Cube = { value: number; mask: number };
export type MinimizeResult = {
  terms: Cube[];
  exact: boolean;
  method: 'exacto' | 'heuristico';
  timedOut: boolean;
  stats: { primes?: number; iterations?: number; elapsedMs: number };
};
export type MinimizeOptions = { method?: 'exacto' | 'heuristico'; maxNodes?: number; timeoutMs?: number };
export type MinimizeProgress = { stage: string; pct: number };

const expired = Symbol('presupuesto');
const covers = (cube: Cube, value: number) => (value & ~cube.mask) === cube.value;
const popCount = (value: number) => {
  let count = 0;
  for (; value; value &= value - 1) count++;
  return count;
};
function* members({ value, mask }: Cube) {
  for (let bits = mask; ; bits = (bits - 1) & mask) {
    yield value | bits;
    if (!bits) return;
  }
}

export function functionTable({ vars, on, dc }: FunctionSpec) {
  if (!vars.length || vars.length > 20 || new Set(vars).size !== vars.length ||
      vars.some(v => !/^[a-z_][a-z_0-9]*$/i.test(v) || /^(AND|OR|XOR|NOT)$/i.test(v))) {
    throw new Error('Indica de 1 a 20 variables válidas y distintas.');
  }
  const table = new Uint8Array(2 ** vars.length);
  for (const [items, value] of [[on, 1], [dc, 2]] as const) {
    for (const item of items) {
      if (!Number.isInteger(item) || item < 0 || item >= table.length || table[item]) {
        throw new Error('Los minterms deben estar dentro de la tabla, sin duplicados ni solapamientos.');
      }
      table[item] = value;
    }
  }
  return table;
}

export function verifyCoverage(spec: FunctionSpec, terms: Cube[]) {
  const table = functionTable(spec);
  for (const cube of terms) {
    if (!Number.isInteger(cube.value) || !Number.isInteger(cube.mask) || cube.value < 0 || cube.mask < 0 ||
        cube.value >= table.length || cube.mask >= table.length || (cube.value & cube.mask)) return false;
    for (const row of members(cube)) {
      if (!table[row]) return false;
      if (table[row] === 1) table[row] = 3;
    }
  }
  return !table.includes(1);
}

export function truthBitset(ast: Ast, vars: string[]): Uint32Array {
  if (vars.length > 20 || new Set(vars).size !== vars.length) throw new Error('Se permiten hasta 20 variables distintas.');
  const rows = 2 ** vars.length;
  const words = Math.ceil(rows / 32);
  const columns = new Map<string, Uint32Array>();
  const evalBitset = (node: Ast): Uint32Array => {
    if (node.type === 'VAR') {
      const known = columns.get(node.name);
      if (known) return known;
      const column = new Uint32Array(words);
      if (node.name === '1') column.fill(0xffffffff);
      else if (node.name !== '0') {
        const index = vars.indexOf(node.name);
        if (index < 0) throw new Error('Falta la variable ' + node.name);
        const bit = vars.length - index - 1;
        if (bit < 5) column.fill([0xaaaaaaaa, 0xcccccccc, 0xf0f0f0f0, 0xff00ff00, 0xffff0000][bit]);
        else for (let i = 0; i < words; i++) column[i] = i & (1 << (bit - 5)) ? 0xffffffff : 0;
      }
      columns.set(node.name, column);
      return column;
    }
    if (node.type === 'NOT') return evalBitset(node.child).map(word => ~word);
    const left = evalBitset(node.left);
    const right = evalBitset(node.right);
    return left.map((word, i) => node.type === 'AND' ? word & right[i] : node.type === 'OR' ? word | right[i] : word ^ right[i]);
  };
  const result = evalBitset(ast).slice();
  if (rows % 32) result[words - 1] &= 2 ** (rows % 32) - 1;
  return result;
}

export function specificationFromAst(ast: Ast, vars: string[]): FunctionSpec {
  const bits = truthBitset(ast, vars);
  const on: number[] = [];
  for (let row = 0; row < 2 ** vars.length; row++) {
    if ((bits[row >>> 5] >>> (row & 31)) & 1) on.push(row);
  }
  return { vars, on, dc: [] };
}

export function cubesToQm(terms: Cube[], count: number): QmResult {
  if (!terms.length) return { terms: [], isZero: true };
  if (terms.some(cube => cube.mask === 2 ** count - 1)) return { terms: [[]], isOne: true };
  return { terms: terms.map(cube => Array.from({ length: count }, (_, varIdx) => {
    const bit = 1 << (count - 1 - varIdx);
    return cube.mask & bit ? [] : [{ varIdx, isNot: !(cube.value & bit) }];
  }).flat()) };
}

/** Convierte una cobertura verificada en un AST sin volver a parsear texto generado. */
export function cubesToAst(terms: Cube[], vars: string[]): Ast {
  const combine = (nodes: Ast[], type: 'AND' | 'OR', fallback: '0' | '1'): Ast => {
    if (!nodes.length) return { type: 'VAR', name: fallback };
    while (nodes.length > 1) {
      const next: Ast[] = [];
      for (let i = 0; i < nodes.length; i += 2) {
        next.push(i + 1 < nodes.length ? { type, left: nodes[i], right: nodes[i + 1] } : nodes[i]);
      }
      nodes = next;
    }
    return nodes[0];
  };
  const qm = cubesToQm(terms, vars.length);
  return combine(qm.terms.map(term => combine(term.map(literal => {
    const variable: Ast = { type: 'VAR', name: vars[literal.varIdx] };
    return literal.isNot ? { type: 'NOT', child: variable } : variable;
  }), 'AND', '1')), 'OR', '0');
}

type Checkpoint = (stage: string, pct: number) => Generator<MinimizeProgress, void>;
function* exactCover(spec: FunctionSpec, full: number, checkpoint: Checkpoint, nodeLimit: number) {
  const key = (value: number, mask: number) => value + (full + 1) * mask;
  let current = new Map([...spec.on, ...spec.dc].map(value => [value, { value, mask: 0 }]));
  const primes: Cube[] = [];
  while (current.size) {
    const next = new Map<number, Cube>();
    const merged = new Set<number>();
    for (const [id, cube] of current) {
      for (let bits = full & ~cube.mask & ~cube.value; bits; bits &= bits - 1) {
        const bit = bits & -bits;
        const neighbor = key(cube.value | bit, cube.mask);
        if (!current.has(neighbor)) continue;
        merged.add(id);
        merged.add(neighbor);
        const mask = cube.mask | bit;
        next.set(key(cube.value, mask), { value: cube.value, mask });
      }
      yield* checkpoint('Implicantes primos', 15);
    }
    for (const [id, cube] of current) if (!merged.has(id)) primes.push(cube);
    current = next;
  }

  const literalCounts = primes.map(cube => spec.vars.length - popCount(cube.mask));
  const chart: number[][] = [];
  for (const value of spec.on) {
    const row: number[] = [];
    for (let i = 0; i < primes.length; i++) {
      if (covers(primes[i], value)) row.push(i);
      yield* checkpoint('Tabla de cobertura', 35);
    }
    chart.push(row);
  }
  const essential = new Set(chart.filter(row => row.length === 1).map(row => row[0]));
  let remaining = chart.filter(row => !row.some(col => essential.has(col)));
  // Una fila con menos opciones obliga también a satisfacer sus superconjuntos.
  if (remaining.length <= 256) {
    remaining = remaining.filter((row, i) => !remaining.some((other, j) =>
      (other.length < row.length || (other.length === row.length && j < i)) &&
      other.every(col => row.includes(col))));
  }
  const active = [...new Set(remaining.flat())];
  if (active.length <= 256) {
    const cover = new Map(active.map(col => [col, remaining.flatMap((row, i) => row.includes(col) ? [i] : [])]));
    const dominated = new Set<number>();
    for (const col of active) {
      const rows = cover.get(col)!;
      if (active.some(other => other !== col &&
          (literalCounts[other] < literalCounts[col] ||
            (literalCounts[other] === literalCounts[col] && (cover.get(other)!.length > rows.length || other < col))) &&
          rows.every(row => cover.get(other)!.includes(row)))) dominated.add(col);
      yield* checkpoint('Dominancia de cobertura', 45);
    }
    remaining = remaining.map(row => row.filter(col => !dominated.has(col)));
  }

  let best: number[] | undefined;
  let bestLiterals = Infinity;
  let nodes = 0;
  const chosen: number[] = [];
  function* search(rows: number[][], literals: number): Generator<MinimizeProgress, void> {
    if (++nodes > nodeLimit) throw expired;
    yield* checkpoint('Cobertura exacta', 65);
    if (!rows.length) {
      if (!best || chosen.length < best.length || (chosen.length === best.length && literals < bestLiterals)) {
        best = chosen.slice();
        bestLiterals = literals;
      }
      return;
    }
    if (best && chosen.length >= best.length) return;
    const row = rows.reduce((shortest, item) => item.length < shortest.length ? item : shortest);
    for (const col of row) {
      chosen.push(col);
      yield* search(rows.filter(item => !item.includes(col)), literals + literalCounts[col]);
      chosen.pop();
    }
  }
  yield* search(remaining, 0);
  if (!best) throw new Error('La tabla de implicantes quedó sin cobertura.');
  return { terms: [...essential, ...best].map(col => primes[col]), primes: primes.length };
}

function* expand(cube: Cube, table: Uint8Array, n: number, order: number, checkpoint: Checkpoint) {
  for (let i = 0; i < n; i++) {
    const bit = 1 << ((i + order) % n);
    if (cube.mask & bit) continue;
    const side = { ...cube, value: cube.value ^ bit };
    let allowed = true;
    for (const row of members(side)) {
      if (!table[row]) { allowed = false; break; }
      yield* checkpoint('Expansión heurística', 55);
    }
    yield* checkpoint('Expansión heurística', 55);
    if (allowed) cube = { value: cube.value & ~bit, mask: cube.mask | bit };
  }
  return cube;
}

function* heuristic(spec: FunctionSpec, table: Uint8Array, checkpoint: Checkpoint) {
  const covered = new Uint8Array(table.length);
  let terms: Cube[] = [];
  let iterations = 0;
  let timedOut = false;
  try {
    for (const value of spec.on) {
      yield* checkpoint('Expansión heurística', 55);
      if (covered[value]) continue;
      const cube = yield* expand({ value, mask: 0 }, table, spec.vars.length, 0, checkpoint);
      for (const row of members(cube)) {
        covered[row] = 1;
        yield* checkpoint('Expansión heurística', 55);
      }
      terms.push(cube);
    }
    for (let order = 1; order <= spec.vars.length; order++) {
      iterations++;
      const hits = new Uint32Array(table.length);
      for (const cube of terms) for (const row of members(cube)) {
        if (table[row] === 1) hits[row]++;
        yield* checkpoint('Cobertura irredundante', 72);
      }
      const irredundant: Cube[] = [];
      for (const cube of terms) {
        let needed = false;
        for (const row of members(cube)) {
          if (hits[row] === 1) { needed = true; break; }
          yield* checkpoint('Cobertura irredundante', 72);
        }
        if (needed) irredundant.push(cube);
        else for (const row of members(cube)) {
          if (table[row] === 1) hits[row]--;
          yield* checkpoint('Cobertura irredundante', 72);
        }
      }
      // Calcula filas exclusivas después de retirar todos los cubos redundantes.
      const reduced: Cube[] = [];
      for (const cube of irredundant) {
        let all = 0;
        let common: number | undefined;
        for (const row of members(cube)) {
          if (hits[row] === 1) {
            common = common === undefined ? row : common & row;
            all |= row;
          }
          yield* checkpoint('Reducción heurística', 78);
        }
        if (common === undefined) throw new Error('Se encontró un cubo redundante después de la reducción.');
        reduced.push({ value: common, mask: all ^ common });
      }
      // Las filas compartidas también deben seguir cubiertas tras reducir.
      const reducedHits = new Uint8Array(table.length);
      for (const cube of reduced) for (const row of members(cube)) {
        reducedHits[row] = 1;
        yield* checkpoint('Reducción heurística', 78);
      }
      for (const row of spec.on) {
        if (!reducedHits[row]) reduced.push({ value: row, mask: 0 });
        yield* checkpoint('Reducción heurística', 78);
      }
      const expanded: Cube[] = [];
      for (const cube of reduced) expanded.push(yield* expand(cube, table, spec.vars.length, order, checkpoint));
      const cost = (items: Cube[]) => items.reduce((sum, cube) => sum + spec.vars.length - popCount(cube.mask), 0);
      terms = irredundant;
      if (expanded.length > terms.length || (expanded.length === terms.length && cost(expanded) >= cost(terms))) break;
      terms = expanded;
    }
  } catch (error) {
    if (error !== expired) throw error;
    timedOut = true;
    // Una interrupción durante el marcado aún debe conservar ese cubo en la cobertura.
    covered.fill(0);
    for (const cube of terms) for (const row of members(cube)) covered[row] = 1;
    for (const value of spec.on) if (!covered[value]) terms.push({ value, mask: 0 });
  }
  return { terms, iterations, timedOut };
}

export function* minimizeSteps(spec: FunctionSpec, options: MinimizeOptions = {}): Generator<MinimizeProgress, MinimizeResult> {
  const start = performance.now();
  const deadline = start + (options.timeoutMs ?? 10_000);
  const table = functionTable(spec);
  let ticks = 0;
  const checkpoint: Checkpoint = function* (stage, pct) {
    if ((++ticks & 2047) === 0) {
      yield { stage, pct };
      if (performance.now() >= deadline) throw expired;
    }
  };
  yield { stage: 'Preparando función', pct: 5 };
  const full = table.length - 1;
  let terms: Cube[] = [];
  let exact = false;
  let timedOut = false;
  let stats: MinimizeResult['stats'];
  if (!spec.on.length || !table.includes(0)) {
    terms = spec.on.length ? [{ value: 0, mask: full }] : [];
    exact = true;
    stats = { elapsedMs: 0, primes: terms.length };
  } else {
    stats = { elapsedMs: 0 };
    if ((options.method ?? (spec.vars.length <= 10 ? 'exacto' : 'heuristico')) === 'exacto') {
      try {
        const solved = yield* exactCover(spec, full, checkpoint, options.maxNodes ?? 200_000);
        terms = solved.terms;
        stats.primes = solved.primes;
        exact = true;
      } catch (error) {
        if (error !== expired) throw error;
        timedOut = true;
      }
    }
    if (!exact) {
      const solved = yield* heuristic(spec, table, checkpoint);
      terms = solved.terms;
      timedOut ||= solved.timedOut;
      stats.iterations = solved.iterations;
    }
  }
  yield { stage: 'Verificando cobertura', pct: 95 };
  const covered = new Uint8Array(table.length);
  for (const cube of terms) for (const row of members(cube)) {
    if (!table[row]) throw new Error('Cobertura inválida en el minterm apagado ' + row);
    covered[row] = 1;
    if ((++ticks & 8191) === 0) yield { stage: 'Verificando cobertura', pct: 95 };
  }
  const missing = spec.on.find(row => !covered[row]);
  if (missing !== undefined) throw new Error('Cobertura incompleta en el minterm ' + missing);
  stats.elapsedMs = performance.now() - start;
  return { terms, exact, method: exact ? 'exacto' : 'heuristico', timedOut, stats };
}

export function minimize(spec: FunctionSpec, options?: MinimizeOptions): MinimizeResult {
  const iterator = minimizeSteps(spec, options);
  for (let next = iterator.next(); ; next = iterator.next()) if (next.done) return next.value;
}
