import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Copy, FolderOpen, History, Link2, Target, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../account/client';
import type { CloudProgress } from '../account/progress';
import type { Circuit } from '../logic/circuit';
import { EXERCISES } from '../logic/exercises';
import { UNITS, unitProgress } from '../logic/path';
import type { HistoryEntry, UserAccount } from '../shared/schemas';
import { confirmAction } from './ConfirmDialog';
import { Button, LinkButton } from './ui';

export type SavedCircuit = { id: string; nombre: string; definicion: Circuit; actualizadoEn: string };
type HistoryRow = HistoryEntry & { id: string; registradoEn: string };
type OwnExercise = { id: string; version: number; visibilidad: 'privado' | 'enlace'; codigoCompartir: string | null; ejercicio: { title: string; kind: string; level: number } };

export function useLoad<T>(path: string, enabled = true) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: enabled });
  const load = useCallback(async (signal?: AbortSignal) => {
    setState(previous => ({ ...previous, loading: true, error: undefined }));
    try {
      const data = await api<T>(path, { signal });
      if (!signal?.aborted) setState({ data, loading: false });
    }
    catch (error) { if (!signal?.aborted) setState({ error: errorMessage(error), loading: false }); }
  }, [path]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [enabled, load]);
  return { ...state, reload: () => load(), setData: (update: (previous: T | undefined) => T | undefined) => setState(previous => ({ ...previous, data: update(previous.data) })) };
}

export const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Marco común de cada bloque de «Guardado»: título, contador y estados de carga o error. */
function Section({ icon, title, count, hint, state, children }: {
  icon: ReactNode; title: string; count?: number; hint?: string; state?: { loading: boolean; error?: string; reload: () => void }; children: ReactNode;
}) {
  return <section className="rounded-card border border-line bg-surface shadow-card" aria-label={title}>
    <header className="flex items-center gap-3 border-b border-line px-5 py-4">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700">{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className="font-bold text-ink">{title}{count !== undefined && <> <span className="ml-2 rounded-full bg-layer px-2 py-0.5 text-xs font-semibold text-ink-soft">{count}</span></>}</h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
    </header>
    <div className="p-5">
      {state?.loading ? <div role="status" className="space-y-2" aria-label="Cargando"><div className="h-12 animate-pulse rounded-lg bg-layer" /><div className="h-12 animate-pulse rounded-lg bg-layer" /></div>
        : state?.error ? <p role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger-ink">{state.error}<Button variant="secondary" onClick={state.reload}>Reintentar</Button></p>
        : children}
    </div>
  </section>;
}

const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) =>
  <div className="rounded-lg border border-dashed border-line-strong bg-canvas px-4 py-6 text-center text-sm text-muted"><p>{children}</p>{action && <div className="mt-3 flex justify-center">{action}</div>}</div>;

/** Miniatura del circuito dibujada con sus posiciones reales. */
function Thumbnail({ circuit }: { circuit: Circuit }) {
  const xs = circuit.nodes.map(node => node.x), ys = circuit.nodes.map(node => node.y);
  if (!xs.length) return <span aria-hidden="true" className="h-16 w-24 rounded-lg bg-layer" />;
  const minX = Math.min(...xs) - 10, minY = Math.min(...ys) - 10;
  const width = Math.max(...xs) - minX + 70, height = Math.max(...ys) - minY + 50;
  const byId = new Map(circuit.nodes.map(node => [node.id, node]));
  const color = (type: string) => type === 'INPUT' ? 'var(--color-brand-600)' : type === 'OUTPUT' ? 'var(--color-success-solid)' : 'var(--color-ink-soft)';
  return <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} className="h-16 w-24 shrink-0 rounded-lg border border-line bg-canvas p-1">
    {circuit.wires.map(wire => {
      const from = byId.get(wire.from), to = byId.get(wire.to);
      return from && to ? <path key={wire.id} d={`M${from.x - minX + 50} ${from.y - minY + 18} C${to.x - minX - 20} ${from.y - minY + 18} ${from.x - minX + 80} ${to.y - minY + 18} ${to.x - minX} ${to.y - minY + 18}`} fill="none" stroke="var(--color-line-strong)" strokeWidth="5" /> : null;
    })}
    {circuit.nodes.map(node => <rect key={node.id} x={node.x - minX} y={node.y - minY} width="50" height="36" rx="8" fill={color(node.type)} opacity={node.type === 'INPUT' || node.type === 'OUTPUT' ? 1 : 0.85} />)}
  </svg>;
}

const countOf = (circuit: Circuit, kind: 'INPUT' | 'OUTPUT' | 'GATE') =>
  circuit.nodes.filter(node => kind === 'GATE' ? node.type !== 'INPUT' && node.type !== 'OUTPUT' : node.type === kind).length;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Circuits({ onOpen, list }: { onOpen: (circuit: Circuit) => void; list: ReturnType<typeof useLoad<SavedCircuit[]>> }) {
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const items = list.data ?? [];
  const remove = async (item: SavedCircuit) => {
    if (!(await confirmAction({ title: '¿Borrar este circuito?', message: '«' + item.nombre + '» se eliminará de tu cuenta y no se puede recuperar.', confirmLabel: 'Borrar', danger: true }))) return;
    try {
      await api('/circuitos/' + item.id, { method: 'DELETE' });
      list.setData(previous => previous?.filter(row => row.id !== item.id));
      setMessage({ text: 'Circuito borrado.' });
    } catch (error) { setMessage({ text: errorMessage(error), error: true }); }
  };
  return <Section icon={<FolderOpen className="h-5 w-5" />} title="Circuitos guardados" count={list.data?.length} hint="Se guardan desde el editor con «Guardar en mi cuenta»." state={list}>
    {items.length ? <ul className="grid gap-3 sm:grid-cols-2">
      {items.map(item => <li key={item.id} className="flex gap-3 rounded-xl border border-line bg-surface p-3 transition hover:border-brand-300 hover:shadow-card">
        <Thumbnail circuit={item.definicion} />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate font-semibold text-ink" title={item.nombre}>{item.nombre}</p>
          <p className="text-xs text-muted">{plural(countOf(item.definicion, 'INPUT'), 'entrada', 'entradas')} · {plural(countOf(item.definicion, 'GATE'), 'compuerta', 'compuertas')} · {plural(countOf(item.definicion, 'OUTPUT'), 'salida', 'salidas')}</p>
          <p className="text-xs text-muted">Guardado el {formatDate(item.actualizadoEn)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button className="min-h-9! px-3! py-1!" onClick={() => onOpen(item.definicion)} aria-label={'Abrir ' + item.nombre + ' en el editor'}>Abrir</Button>
            <Button variant="secondary" className="min-h-9! px-3! py-1! text-danger-ink!" onClick={() => void remove(item)} aria-label={'Borrar ' + item.nombre}><Trash2 aria-hidden="true" className="h-4 w-4" />Borrar</Button>
          </div>
        </div>
      </li>)}
    </ul> : <Empty action={<LinkButton href="#/editor">Ir al editor</LinkButton>}>Todavía no guardas ningún circuito. Arma uno en el editor y pulsa «Guardar en mi cuenta».</Empty>}
    {message && <p role={message.error ? 'alert' : 'status'} className={`mt-3 text-sm font-medium ${message.error ? 'text-danger-ink' : 'text-success-strong'}`}>{message.text}</p>}
  </Section>;
}

function Progress({ progress }: { progress: ReturnType<typeof useLoad<CloudProgress>> }) {
  const solved = progress.data?.resueltos ?? [];
  const total = UNITS.reduce((sum, unit) => sum + unit.exercises.length, 0);
  const titleOf = (id: string) => EXERCISES.find(exercise => exercise.id === id)?.title ?? id;
  return <Section icon={<Target className="h-5 w-5" />} title="Progreso en ejercicios" hint={`${solved.length} de ${total} ejercicios de la ruta resueltos`} state={progress}>
    <div className="mb-4 h-2 overflow-hidden rounded-full bg-layer" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={solved.length} aria-label="Ejercicios resueltos">
      <div className="h-full rounded-full bg-success-solid transition-all" style={{ width: `${total ? (solved.length / total) * 100 : 0}%` }} />
    </div>
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {UNITS.map((unit, index) => {
        const { done, total: size } = unitProgress(unit, solved);
        return <li key={unit.id} className="min-w-0 rounded-xl border border-line p-3">
          <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink"><span className="min-w-0 truncate">Unidad {index + 1} · {unit.title}</span><span className={done === size ? 'text-success-solid' : 'text-muted'}>{done}/{size}</span></p>
          <ul className="mt-2 space-y-1">
            {unit.exercises.map(id => <li key={id} className="flex items-center gap-2 text-xs">
              {solved.includes(id) ? <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-success-solid" /> : <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-line-strong" />}
              <span className={solved.includes(id) ? 'text-ink' : 'text-muted'}>{titleOf(id)}</span>
              <span className="sr-only">{solved.includes(id) ? 'Resuelto' : 'Pendiente'}</span>
            </li>)}
          </ul>
        </li>;
      })}
    </ul>
    <div className="mt-4"><LinkButton href="#/ejercicios" variant="secondary">Ir a Ejercicios</LinkButton></div>
  </Section>;
}

function HistorySection({ user, goProfile }: { user: UserAccount; goProfile: () => void }) {
  const list = useLoad<HistoryRow[]>('/historial?limite=20', user.guardarHistorial);
  const [copied, setCopied] = useState('');
  const copy = async (row: HistoryRow) => {
    try { await navigator.clipboard.writeText(row.expresionEntrada); setCopied(row.id); setTimeout(() => setCopied(''), 1500); } catch { /* Portapapeles no disponible. */ }
  };
  return <Section icon={<History className="h-5 w-5" />} title="Historial de la calculadora" count={user.guardarHistorial ? list.data?.length : undefined}
    hint="Las últimas operaciones que simplificaste." state={user.guardarHistorial ? list : undefined}>
    {!user.guardarHistorial ? <Empty action={<Button variant="secondary" onClick={goProfile}>Activarlo en Perfil</Button>}>El historial está desactivado. Actívalo para guardar tus operaciones en la cuenta.</Empty>
      : list.data?.length ? <ul className="divide-y divide-line">
        {list.data.map(row => <li key={row.id} className="flex items-center gap-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="break-all font-mono text-sm text-ink">{row.expresionEntrada} <span className="text-muted">→</span> {row.expresionResultado}</p>
            <time className="text-xs text-muted" dateTime={row.registradoEn}>{new Date(row.registradoEn).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</time>
          </div>
          <Button variant="ghost" className="min-h-9! shrink-0 px-2!" onClick={() => void copy(row)} aria-label={'Copiar ' + row.expresionEntrada}><Copy aria-hidden="true" className="h-4 w-4" />{copied === row.id ? 'Copiado' : 'Copiar'}</Button>
        </li>)}
      </ul> : <Empty action={<LinkButton href="#/calculadora" variant="secondary">Ir a la calculadora</LinkButton>}>Aún no hay operaciones. Simplifica una expresión en la calculadora y aparecerá aquí.</Empty>}
  </Section>;
}

function OwnExercises() {
  const list = useLoad<OwnExercise[]>('/ejercicios?mios=1');
  const [copied, setCopied] = useState('');
  const link = (code: string) => `${location.origin}/#/e/${code}`;
  const copy = async (record: OwnExercise) => {
    try { await navigator.clipboard.writeText(link(record.codigoCompartir!)); setCopied(record.id); setTimeout(() => setCopied(''), 1500); } catch { /* Portapapeles no disponible. */ }
  };
  return <Section icon={<Link2 className="h-5 w-5" />} title="Ejercicios que creaste" count={list.data?.length} hint="Los puedes compartir con un enlace." state={list}>
    {list.data?.length ? <ul className="divide-y divide-line">
      {list.data.map(record => <li key={record.id} className="flex flex-wrap items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{record.ejercicio.title}</p>
          <p className="text-xs text-muted">{record.codigoCompartir ? 'Compartido por enlace' : 'Privado'} · Versión {record.version}</p>
        </div>
        {record.codigoCompartir && <Button variant="secondary" className="min-h-9! px-3! py-1!" onClick={() => void copy(record)}><Copy aria-hidden="true" className="h-4 w-4" />{copied === record.id ? 'Enlace copiado' : 'Copiar enlace'}</Button>}
      </li>)}
    </ul> : <Empty>Todavía no creas ejercicios.</Empty>}
    <div className="mt-4"><LinkButton href="#/mis-ejercicios" variant="secondary">Administrar mis ejercicios</LinkButton></div>
  </Section>;
}

export function SavedTab({ user, circuits, onOpenCircuit, goProfile, progress }: {
  user: UserAccount; circuits: ReturnType<typeof useLoad<SavedCircuit[]>>; onOpenCircuit: (circuit: Circuit) => void;
  goProfile: () => void; progress: ReturnType<typeof useLoad<CloudProgress>>;
}) {
  return <div className="space-y-5">
    <Circuits onOpen={onOpenCircuit} list={circuits} />
    <Progress progress={progress} />
    <HistorySection user={user} goProfile={goProfile} />
    {user.rol === 'docente' && <OwnExercises />}
  </div>;
}
