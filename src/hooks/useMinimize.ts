import { useEffect, useRef, useState } from 'react';
import type { MinimizeOptions, MinimizeProgress } from '../logic/minimize';
import type { JobResult, MinimizeInput, WorkerReply, WorkerRequest } from '../workers/minimizeProtocol';

type Job = { id: number; resolve: (result: JobResult | null) => void };
type Status = 'idle' | 'running' | 'cancelling' | 'cancelled' | 'done' | 'error';

export function useMinimize() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef<Job | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sequence = useRef(0);
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState<MinimizeProgress>({ stage: 'Preparando función', pct: 0 });
  const [result, setResult] = useState<JobResult | null>(null);
  const [error, setError] = useState('');
  const settle = (value: JobResult | null) => {
    clearTimeout(timer.current);
    timer.current = undefined;
    pending.current?.resolve(value);
    pending.current = null;
  };
  const resetWorker = () => {
    worker.current?.terminate();
    worker.current = null;
  };
  useEffect(() => () => { resetWorker(); settle(null); }, []);

  function run(input: MinimizeInput, options?: MinimizeOptions): Promise<JobResult | null> {
    if (pending.current) { resetWorker(); settle(null); }
    setStatus('running');
    setProgress({ stage: 'Preparando función', pct: 0 });
    setResult(null);
    setError('');
    return new Promise(resolve => {
      const fail = (message: string) => {
        setError(message);
        setStatus('error');
        resetWorker();
        settle(null);
        resolve(null);
      };
      try {
        if (!worker.current) {
          worker.current = new Worker(new URL('../workers/minimize.worker.ts', import.meta.url), { type: 'module' });
          worker.current.onerror = () => fail('No se pudo iniciar el cálculo en segundo plano.');
          worker.current.onmessage = (event: MessageEvent<WorkerReply>) => {
            const reply = event.data;
            if (pending.current?.id !== reply.id) return;
            if (reply.type === 'progress') setProgress({ stage: reply.stage, pct: reply.pct });
            else if (reply.type === 'error') fail(reply.message);
            else if (reply.type === 'cancelled' || timer.current !== undefined) {
              timer.current = undefined;
              setStatus('cancelled');
              settle(null);
            } else {
              const value = { spec: reply.spec, table: reply.table, result: reply.result, complement: reply.complement };
              setResult(value);
              setStatus('done');
              settle(value);
            }
          };
        }
        const id = ++sequence.current;
        pending.current = { id, resolve };
        const message: WorkerRequest = { ...input, type: 'run', id, options };
        worker.current.postMessage(message);
      } catch {
        fail('Este navegador no pudo iniciar el cálculo en segundo plano.');
      }
    });
  }

  function cancel() {
    if (!pending.current || !worker.current || timer.current !== undefined) return;
    setStatus('cancelling');
    const message: WorkerRequest = { type: 'cancel', id: pending.current.id };
    worker.current.postMessage(message);
    timer.current = setTimeout(() => {
      resetWorker();
      settle(null);
      setStatus('cancelled');
    }, 1000);
  }

  return { run, cancel, status, progress, result, error };
}
