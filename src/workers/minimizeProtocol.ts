import type { Ast } from '../logic/boolean';
import { functionTable, minimizeSteps, specificationFromAst, type FunctionSpec, type MinimizeOptions, type MinimizeProgress, type MinimizeResult } from '../logic/minimize';

export type MinimizeInput = { spec: FunctionSpec } | { ast: Ast; vars: string[]; includeComplement?: boolean };
export type JobResult = { spec: FunctionSpec; table: Uint8Array<ArrayBufferLike>; result: MinimizeResult; complement?: MinimizeResult };
export type WorkerRequest = ({ type: 'run'; id: number; options?: MinimizeOptions } & MinimizeInput) | { type: 'cancel'; id: number };
export type WorkerReply =
  | ({ type: 'progress'; id: number } & MinimizeProgress)
  | ({ type: 'result'; id: number } & JobResult)
  | { type: 'cancelled'; id: number }
  | { type: 'error'; id: number; message: string };

export function createMinimizeHandler(send: (reply: WorkerReply) => void) {
  const active = new Map<number, { cancelled: boolean }>();
  return async (request: WorkerRequest) => {
    const { id } = request;
    if (request.type === 'cancel') {
      const job = active.get(id);
      if (job) job.cancelled = true;
      else send({ type: 'cancelled', id });
      return;
    }
    const job = { cancelled: false };
    active.set(id, job);
    let sentPct = -1;
    let lastYield = -Infinity;
    const solve = async (input: FunctionSpec, start: number, width: number) => {
      const iterator = minimizeSteps(input, request.options);
      for (let step = iterator.next(); !job.cancelled; step = iterator.next()) {
        if (step.done) return step.value;
        const pct = Math.max(sentPct, Math.floor(start + width * step.value.pct / 100));
        if (pct > sentPct) {
          sentPct = pct;
          send({ type: 'progress', id, stage: start ? 'Complemento · ' + step.value.stage : step.value.stage, pct });
        }
        if (performance.now() - lastYield >= 15) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          lastYield = performance.now();
          if (job.cancelled) break;
        }
      }
    };
    try {
      const spec = 'spec' in request ? request.spec : specificationFromAst(request.ast, request.vars);
      const both = 'includeComplement' in request && request.includeComplement;
      const result = await solve(spec, 0, both ? 50 : 100);
      if (result && !job.cancelled) {
        const table = functionTable(spec);
        let complement: MinimizeResult | undefined;
        if (both) {
          const off: number[] = [];
          for (let row = 0; row < table.length; row++) if (table[row] === 0) off.push(row);
          complement = await solve({ ...spec, on: off }, 50, 50);
        }
        if (!job.cancelled) { send({ type: 'result', id, spec, table, result, complement }); return; }
      }
      send({ type: 'cancelled', id });
    } catch (error) {
      send({ type: 'error', id, message: error instanceof Error ? error.message : 'No se pudo minimizar la función.' });
    } finally {
      active.delete(id);
    }
  };
}
