import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistoryEntry } from '../shared/schemas';
import { api, errorMessage } from './client';
import { useAccount } from './useAccount';

type RecordItem = HistoryEntry & { id: string; registradoEn: string };

export function useCalculatorHistory() {
  const { user } = useAccount();
  const owner = user?.guardarHistorial ? user.id : null;
  const [current, setCurrent] = useState<{ owner: string; rows: RecordItem[]; phase: 'loading' | 'ready' | 'error'; error?: string }>();
  const latestOwner = useRef(owner);
  latestOwner.current = owner;
  const queue = useRef<{ owner: string | null; entries: HistoryEntry[]; busy: boolean }>({ owner, entries: [], busy: false });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  if (queue.current.owner !== owner) {
    clearTimeout(timer.current);
    queue.current = { owner, entries: [], busy: false };
  }

  const load = useCallback(async (id: string, signal?: AbortSignal) => {
    try {
      const rows = await api<RecordItem[]>('/historial?limite=10', { signal });
      if (latestOwner.current === id && !signal?.aborted) setCurrent({ owner: id, rows, phase: 'ready' });
    } catch (failure) {
      if (latestOwner.current === id && !signal?.aborted) setCurrent({ owner: id, rows: [], phase: 'error', error: errorMessage(failure) });
    }
  }, []);

  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    setCurrent({ owner, rows: [], phase: 'loading' });
    void load(owner, controller.signal);
    return () => { controller.abort(); clearTimeout(timer.current); };
  }, [load, owner]);

  const record = useCallback((entrada: string, salida: string, expectedOwner = latestOwner.current) => {
    const id = latestOwner.current;
    if (id !== expectedOwner) return;
    if (!id || !entrada.trim() || !salida.trim()) return;
    const batch = queue.current;
    if (batch.owner !== id) return;
    batch.entries.push({ expresionEntrada: entrada.slice(0, 2000), expresionResultado: salida.slice(0, 2000), operacion: 'simplificacion' });
    if (batch.entries.length > 100) batch.entries.shift();
    const flush = async () => {
      if (batch.busy || latestOwner.current !== id || !batch.entries.length) return;
      batch.busy = true;
      const operations = batch.entries.splice(0, 20);
      try {
        await api('/historial', { method: 'POST', data: { operaciones: operations } });
        if (latestOwner.current !== id) return;
        void load(id);
      } catch (failure) {
        if (latestOwner.current === id) setCurrent({ owner: id, rows: [], phase: 'error', error: errorMessage(failure) });
      } finally {
        batch.busy = false;
        if (batch.entries.length && latestOwner.current === id) timer.current = setTimeout(() => void flush(), 500);
      }
    };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 750);
  }, [load]);

  return { owner, enabled: !!owner, data: current?.owner === owner ? current : undefined, record };
}
