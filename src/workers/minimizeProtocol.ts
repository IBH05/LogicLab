import type { Ast } from '../logic/boolean';
import { functionTable, minimizeSteps, specificationFromAst, type FunctionSpec, type MinimizeOptions, type MinimizeProgress, type MinimizeResult } from '../logic/minimize';

export type MinimizeInput = { spec: FunctionSpec } | { ast: Ast; vars: string[] };
export type JobResult = { spec: FunctionSpec; table: Uint8Array<ArrayBufferLike>; result: MinimizeResult };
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
    try {
      const spec = 'spec' in request ? request.spec : specificationFromAst(request.ast, request.vars);
      const iterator = minimizeSteps(spec, request.options);
      let sentPct = -1;
      let lastYield = 0;
      for (let step = iterator.next(); !job.cancelled; step = iterator.next()) {
        if (step.done) { send({ type: 'result', id, spec, table: functionTable(spec), result: step.value }); return; }
        const pct = Math.max(sentPct, step.value.pct);
        if (pct > sentPct) {
          sentPct = pct;
          send({ type: 'progress', id, stage: step.value.stage, pct });
        }
        if (performance.now() - lastYield >= 15) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          lastYield = performance.now();
          if (job.cancelled) break;
        }
      }
      send({ type: 'cancelled', id });
    } catch (error) {
      send({ type: 'error', id, message: error instanceof Error ? error.message : 'No se pudo minimizar la función.' });
    } finally {
      active.delete(id);
    }
  };
}
