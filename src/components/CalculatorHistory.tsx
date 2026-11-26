import type { useCalculatorHistory } from '../account/useCalculatorHistory';

export function CalculatorHistory({ history }: { history: ReturnType<typeof useCalculatorHistory> }) {
  if (!history.enabled) return null;
  const { data } = history;
  return <details className="rounded-card border border-line bg-surface p-4">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-ink">Historial reciente</summary>
    {!data || data.phase === 'loading' ? <p role="status">Cargando historial…</p> :
      data.phase === 'error' ? <p role="status" className="text-danger-ink">{data.error}</p> :
      data.rows.length ? <ul className="divide-y divide-line">
        {data.rows.map(row => <li key={row.id} className="space-y-1 py-2">
          <time className="text-xs text-muted" dateTime={row.registradoEn}>{new Date(row.registradoEn).toLocaleString('es-MX')}</time>
          <p className="break-all font-mono text-sm">{row.expresionEntrada} → {row.expresionResultado}</p>
        </li>)}
      </ul> : <p className="text-sm text-muted">Todavía no hay operaciones en tu historial.</p>}
  </details>;
}
