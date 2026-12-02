import { api, ApiFailure, errorMessage } from '../account/client';
import { loadProgress, saveProgress, PROGRESS_CHANGED, type CloudProgress } from '../account/progress';
import { useAccount } from '../account/useAccount';
import { readSharedLinks } from '../account/links';
import type { Answer } from '../shared/schemas';
import type { AuthoredExercise } from '../shared/exercise-definition';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Cloud, CheckCircle2, ChevronDown, Circle, Dices, Lightbulb, PartyPopper } from 'lucide-react';
import type { Bit } from '../logic/boolean';
import { checkCircuit, circuitIssues, type Circuit, type CNode } from '../logic/circuit';
import {
  EXERCISES, KIND_LABEL, checkExpressionAnswer, checkTruthAnswer, generateRandomExercise, truthRows,
  type Exercise, type Verdict,
} from '../logic/exercises';
import { CircuitEditor } from './CircuitEditor';
import { KarnaughView } from './KarnaughView';
import { PATH_ORDER, UNITS, nextAfter, nextRecommended, unitOf, unitProgress, unitStatus } from '../logic/path';
import { confirmAction } from './ConfirmDialog';
import { Badge, Button, buttonClass } from './ui';

export type ExerciseAttempt = { respuesta: Answer; duracionMs: number; pistasUsadas: number; vioSolucion: boolean };
type OnVerdict = (verdict: Verdict, answer?: Answer) => void;
const LEVELS = ['', 'Básico', 'Intermedio', 'Avanzado'];

/** Circuito inicial de un ejercicio: entradas a la izquierda y salidas a la derecha. */
const startingCircuit = (ex: Exercise): Circuit => {
  const nodes: CNode[] = [];
  ex.vars.forEach((v, i) => nodes.push({ id: `in-${v.name}`, type: 'INPUT', x: 30, y: 30 + i * 70, label: v.name, pins: 0 }));
  ex.outputs.forEach((o, i) => nodes.push({ id: `out-${o.name}`, type: 'OUTPUT', x: 720, y: 60 + i * 80, label: o.name, pins: 1 }));
  return { nodes, wires: [] };
};

const VerdictBox = ({ v }: { v: Verdict | null }) => !v ? null : (
  <p role="status" className={`mt-3 p-3 rounded-lg border text-sm ${v.status === 'ok' ? 'bg-success-bg border-success-line text-success-strong' : v.status === 'partial' ? 'bg-warn-bg border-warn-line text-warn-strong' : 'bg-danger-bg border-danger-line text-danger-strong'}`}>
    {v.message}
  </p>
);

function TruthExercise({ ex, onVerdict }: { ex: Exercise; onVerdict: OnVerdict }) {
  const { vars, rows } = useMemo(() => truthRows(ex), [ex]);
  const [answers, setAnswers] = useState<(Bit | null)[]>(() => rows.map(() => null));
  const cycle = (i: number) => setAnswers(a => a.map((x, j) => (j === i ? (x === null ? 1 : x === 1 ? 0 : 1) : x)));
  return (
    <div>
      <p className="text-xs text-muted mb-2">Haz clic en la celda de salida para alternar entre 1 y 0.</p>
      <table className="text-sm font-mono text-center border border-line">
        <thead className="bg-layer"><tr>{vars.map(v => <th scope="col" key={v} className="px-4 py-1">{v}</th>)}<th scope="col" className="px-4 py-1 bg-brand-50 text-brand-800">{ex.outputs[0].name}</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className="border-t border-layer">
            {vars.map(v => <td key={v}>{r.env[v]}</td>)}
            <td>
              <button onClick={() => cycle(i)} aria-label={`Salida de la fila ${i}: ${answers[i] ?? 'sin responder'}`}
                className={`w-12 py-1 font-bold rounded ${answers[i] === null ? 'bg-layer text-muted' : answers[i] ? 'bg-success-soft text-success-ink' : 'bg-line text-ink-soft'}`}>
                {answers[i] ?? '?'}
              </button>
            </td>
          </tr>
        ))}</tbody>
      </table>
      <button onClick={() => onVerdict(checkTruthAnswer(ex, answers), answers.every((value): value is Bit => value !== null) ? { salidas: answers } : undefined)} className={buttonClass('primary', 'md', 'mt-3')}>Comprobar</button>
    </div>
  );
}

function ExpressionExercise({ ex, onVerdict }: { ex: Exercise; onVerdict: OnVerdict }) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const insert = (s: string) => { setText(t => t + s); ref.current?.focus(); };
  const tokens = [...ex.vars.map(v => v.name), "'", '*', '+', '^', '(', ')'];
  const [showMap, setShowMap] = useState(false);
  const { vars, rows } = useMemo(() => truthRows(ex), [ex]);
  const minterms = useMemo(() => rows.flatMap((r, i) => (r.expected ? [i] : [])), [rows]);
  return (
    <div>
      {ex.start && <p className="mb-3">Expresión dada: <code className="px-2 py-1 bg-layer rounded font-mono break-words">F = {ex.start}</code></p>}
      <label htmlFor={inputId} className="block text-sm font-medium text-ink-soft mb-1">Tu respuesta</label>
      <div className="flex flex-wrap gap-2">
        <input id={inputId} ref={ref} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && onVerdict(checkExpressionAnswer(ex, text), text.trim() ? { texto: text } : undefined)}
          placeholder="Z = B + T'*S*(P+M)" className="flex-1 min-w-52 px-3 py-2 border border-line-strong rounded-lg font-mono bg-canvas" />
        <button onClick={() => onVerdict(checkExpressionAnswer(ex, text), text.trim() ? { texto: text } : undefined)} className={buttonClass('primary')}>Comprobar</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1" aria-label="Teclado de símbolos">
        {tokens.map(t => <button key={t} onClick={() => insert(t)} aria-label={`Insertar ${t}`} className="min-w-9 h-9 px-2 rounded border border-line-strong bg-surface hover:bg-layer font-mono">{t}</button>)}
        <button onClick={() => setText(t => t.slice(0, -1))} className="px-2 h-9 rounded border border-line-strong bg-layer hover:bg-line">⌫</button>
      </div>
      {(ex.kind === 'simplify' || vars.length <= 4) && (
        <div className="mt-4">
          <button onClick={() => setShowMap(s => !s)} aria-expanded={showMap} className="text-sm text-brand-700 underline">{showMap ? 'Ocultar' : 'Mostrar'} mapa de Karnaugh (sin grupos)</button>
          {showMap && <div className="mt-2"><KarnaughView vars={vars} minterms={minterms} dc={ex.dontCare} /></div>}
        </div>
      )}
    </div>
  );
}

function CircuitExercise({ ex, onVerdict, preview }: { ex: Exercise; onVerdict: OnVerdict; preview: boolean }) {
  const latest = useRef<Circuit>(startingCircuit(ex));
  const initial = useMemo(() => startingCircuit(ex), [ex]);
  const onChange = useCallback((c: Circuit) => { latest.current = c; }, []);
  const check = () => {
    const c = latest.current;
    const open = circuitIssues(c).filter(i => i.level === 'error');
    const r = checkCircuit(c, ex.outputs, { allowed: ex.allowedGates, maxGates: ex.maxGates });
    if (r.ok) { onVerdict({ status: 'ok', message: `¡Correcto! Tu circuito cumple la función con ${r.gates} compuerta${r.gates === 1 ? '' : 's'}.` }, { circuito: c }); return; }
    const m = r.mismatches[0];
    const parts = [...r.messages];
    if (m) parts.push(`La salida ${m.output} falla con ${Object.entries(m.env).map(([k, v]) => `${k}=${v}`).join(', ')}: da ${m.got ?? 'sin valor (cable sin conectar)'} y debería dar ${m.expected}.`);
    if (!parts.length && open.length) parts.push(open[0].text);
    onVerdict({ status: 'wrong', message: parts.join(' ') }, { circuito: c });
  };
  return (
    <div>
      <CircuitEditor key={ex.id} initial={initial} storageKey={preview ? null : `logiclab.ex.${ex.id}`} lockIO allowedGates={ex.allowedGates} showBuilder={false} showAnalysis={false} height={360} onChange={onChange} />
      <button onClick={check} className={buttonClass('primary', 'md', 'mt-3')}>Comprobar circuito</button>
    </div>
  );
}

const STATUS_LABEL = { done: 'Completada', current: 'En curso', upcoming: 'Pendiente' } as const;

export function ExercisesView() {
  const [custom, setCustom] = useState<Exercise[]>([]);
  const all = useMemo(() => [...EXERCISES, ...custom], [custom]);
  const [localSolved, setLocalSolved] = useState(() => loadProgress());
  const [currentId, setCurrentId] = useState<string>(() => nextRecommended(loadProgress()) ?? EXERCISES[0].id);
  const [open, setOpen] = useState<Set<string>>(() => new Set([unitOf(nextRecommended(loadProgress()) ?? '')?.id ?? UNITS[0].id]));
  const [revision, setRevision] = useState(0);
  const [randVars, setRandVars] = useState(3);
  const { user, status, refresh } = useAccount();
  const owner = user?.id;
  const [remote, setRemote] = useState<{ owner: string; keys: string[]; status: 'ready' | 'offline' }>();
  const [syncMessage, setSyncMessage] = useState('');
  const serial = useRef(0);
  const practice = useRef<HTMLDivElement>(null);
  const solved = owner ? remote?.owner === owner ? remote.keys : loadProgress(owner) : localSolved;
  const shared = user ? readSharedLinks(user.id) : [];

  const ex = all.find(e => e.id === currentId) ?? all[0];
  const exUnit = unitOf(ex.id);

  const select = (id: string) => {
    setCurrentId(id); setRevision(value => value + 1);
    const u = unitOf(id);
    if (u) setOpen(o => new Set(o).add(u.id));
    // En pantallas angostas el ejercicio queda debajo de la ruta: se lleva a la vista.
    if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => practice.current?.scrollIntoView());
  };
  const toggleUnit = (id: string) => setOpen(o => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const onSolved = () => {
    if (!owner && !localSolved.includes(ex.id)) {
      const next = [...localSolved, ex.id];
      setLocalSolved(next);
      saveProgress(next);
    }
  };
  const refreshProgress = useCallback(async (id: string, signal?: AbortSignal) => {
    const request = ++serial.current;
    try {
      const data = await api<CloudProgress>('/progreso', { signal });
      if (signal?.aborted || request !== serial.current) return;
      saveProgress(data.resueltos, id);
      setRemote({ owner: id, keys: data.resueltos, status: 'ready' });
      setSyncMessage('');
    } catch (failure) {
      if (signal?.aborted || request !== serial.current) return;
      setRemote({ owner: id, keys: loadProgress(id), status: 'offline' });
      setSyncMessage('No se pudo consultar el progreso de la cuenta. Se muestra el progreso de este navegador.');
      if (failure instanceof ApiFailure && failure.status === 401) void refresh();
    }
  }, [refresh]);
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    const reload = () => { void refreshProgress(owner, controller.signal); };
    reload();
    window.addEventListener(PROGRESS_CHANGED, reload);
    return () => { controller.abort(); window.removeEventListener(PROGRESS_CHANGED, reload); };
  }, [owner, refreshProgress]);
  const onAnswer = async (attempt: ExerciseAttempt, verdict: Verdict) => {
    if (!owner || !exUnit) return;
    try {
      await api('/ejercicios/' + ex.id + '/intentos', { method: 'POST', data: attempt });
      await refreshProgress(owner);
    } catch (failure) {
      if (!(failure instanceof ApiFailure) || failure.status === 0 || failure.status >= 500) {
        const keys = loadProgress(owner);
        if (verdict.status === 'ok' && !attempt.vioSolucion && !keys.includes(ex.id)) keys.push(ex.id);
        saveProgress(keys, owner);
        setRemote({ owner, keys, status: 'offline' });
        setSyncMessage('El intento quedó en este navegador. El servicio de cuentas no está disponible.');
      } else {
        setSyncMessage(errorMessage(failure));
        if (failure.status === 401) void refresh();
      }
    }
  };
  const generate = () => { const e = generateRandomExercise(Date.now(), randVars); setCustom(c => [...c.slice(-4), e]); select(e.id); };

  const done = PATH_ORDER.filter(id => solved.includes(id)).length;
  const recommended = nextRecommended(solved);
  const recommendedEx = recommended ? EXERCISES.find(e => e.id === recommended) : undefined;
  const upNext = nextAfter(ex.id, solved);
  const upNextEx = upNext ? EXERCISES.find(e => e.id === upNext) : undefined;
  const unitDone = exUnit ? unitProgress(exUnit, solved).done === exUnit.exercises.length : false;

  return (
    <div className="grid lg:grid-cols-[19rem_1fr] gap-6 items-start">
      <aside aria-label="Ruta de aprendizaje" className="bg-surface rounded-xl border border-line p-4 lg:sticky lg:top-20">
        <h2 className="font-semibold mb-1">Ruta de aprendizaje</h2>
        <p className="text-xs text-muted mb-2">{done} de {PATH_ORDER.length} resueltos · {owner && remote?.owner === owner && remote.status === 'ready' ? 'se guarda en tu cuenta' : 'se guarda en este navegador'}</p>
        <div className="h-1.5 bg-line rounded mb-3" role="progressbar" aria-label="Progreso total" aria-valuemin={0} aria-valuemax={PATH_ORDER.length} aria-valuenow={done}>
          <div className="h-full bg-success-solid rounded" style={{ width: `${(done / PATH_ORDER.length) * 100}%` }} />
        </div>
        {recommendedEx
          ? <Button className="w-full mb-3" onClick={() => select(recommendedEx.id)}>{done ? 'Continuar' : 'Empezar'}: {recommendedEx.title}</Button>
          : <p role="status" className="mb-3 p-2 rounded-lg bg-success-bg border border-success-line text-sm text-success-strong">¡Completaste toda la ruta! Practica sin límite con los ejercicios aleatorios.</p>}

        {!owner && status !== 'loading' && (
          <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50 p-3">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Cloud className="h-4 w-4" /></span>
              <p className="min-w-0 text-sm leading-snug text-ink">
                <strong className="block">Tu progreso solo está en este navegador</strong>
                <span className="text-ink-soft">Inicia sesión para no perderlo y verlo en otros equipos.</span>
              </p>
            </div>
            <a href="#/acceso" className={buttonClass('secondary', 'md', 'mt-3 w-full border-brand-300! text-brand-700!')}>Iniciar sesión</a>
          </div>
        )}
        {owner && syncMessage && <p role="status" className="mb-3 text-sm text-warn-ink">{syncMessage}</p>}
        <ol className="space-y-2 list-none p-0 max-h-[26rem] overflow-auto pr-1">
          {UNITS.map((u, ui) => {
            const p = unitProgress(u, solved);
            const status = unitStatus(u, solved);
            const expanded = open.has(u.id);
            return (
              <li key={u.id} className={`rounded-lg border ${status === 'current' ? 'border-brand-300 bg-brand-50/50' : 'border-line'}`}>
                <button onClick={() => toggleUnit(u.id)} aria-expanded={expanded} aria-controls={`unit-${u.id}`}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left">
                  <span className={`shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${status === 'done' ? 'bg-success-solid text-white' : 'bg-line text-ink'}`} aria-hidden="true">{status === 'done' ? '✓' : ui + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-ink leading-tight">{u.title}</span>
                    <span className="block text-xs text-muted">{p.done}/{p.total} · {STATUS_LABEL[status]}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {expanded && (
                  <div id={`unit-${u.id}`} className="px-3 pb-3">
                    <p className="text-xs text-ink-soft mb-2">{u.summary}</p>
                    <ul className="space-y-1 list-none p-0">
                      {u.exercises.map(id => {
                        const e = EXERCISES.find(x => x.id === id)!;
                        return (
                          <li key={id}>
                            <button onClick={() => select(id)} aria-current={id === ex.id} className={`w-full text-left px-2 py-1.5 rounded-lg flex items-start gap-2 text-sm ${id === ex.id ? 'bg-brand-50 border border-brand-300' : 'hover:bg-canvas border border-transparent'}`}>
                              {solved.includes(id) ? <CheckCircle2 className="w-4 h-4 text-success-solid mt-0.5 shrink-0" aria-label="Resuelto" /> : <Circle className="w-4 h-4 text-muted mt-0.5 shrink-0" aria-label="Pendiente" />}
                              <span><span className="font-medium">{e.title}</span><br /><span className="text-xs text-muted">{LEVELS[e.level]} · {e.topic}</span></span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-xs text-ink-soft mt-2">{u.tip.text} <a href={u.tip.href} className="underline text-brand-700">{u.tip.label}</a></p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {shared.length > 0 && <section className="mt-4 space-y-2" aria-label="Compartidos conmigo">
          <h3 className="text-sm font-semibold">Compartidos conmigo</h3>
          <ul className="space-y-1">{shared.map(item => <li key={item.code}><a className="text-brand-700 underline" href={'#/e/' + item.code}>{item.title}</a></li>)}</ul>
        </section>}
        {custom.length > 0 && (
          <div className="mt-3">
            <h3 className="text-xs font-semibold uppercase text-muted mb-1">Práctica libre</h3>
            <ul className="space-y-1 list-none p-0">
              {custom.map(e => (
                <li key={e.id}><button onClick={() => select(e.id)} aria-current={e.id === ex.id} className={`w-full text-left px-2 py-1.5 rounded-lg text-sm ${e.id === ex.id ? 'bg-brand-50 border border-brand-300' : 'hover:bg-canvas border border-transparent'}`}>{e.title}<span className="block text-xs text-muted">{LEVELS[e.level]}</span></button></li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-line">
          <label className="text-xs font-semibold uppercase text-muted block mb-1" htmlFor="rand-vars">Ejercicio aleatorio</label>
          <div className="flex gap-2">
            <select id="rand-vars" value={randVars} onChange={e => setRandVars(Number(e.target.value))} className="border border-line-strong rounded px-2 py-1 bg-surface text-sm">
              {[3, 4, 5].map(n => <option key={n} value={n}>{n} variables</option>)}
            </select>
            <button onClick={generate} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-brand-300 bg-brand-50 text-brand-800 hover:bg-brand-100 text-sm"><Dices className="w-4 h-4" /> Generar</button>
          </div>
        </div>
      </aside>


      <div ref={practice} className="min-w-0 scroll-mt-20">
      <ExercisePractice key={ex.id + ':' + revision} exercise={ex} onSolved={onSolved} onAnswer={onAnswer} afterSolved={solved.includes(ex.id) && (
        <section className="mt-3 p-3 rounded-lg bg-brand-50 border border-brand-200 text-sm" aria-label="Siguiente paso">
          {unitDone && exUnit && <p className="mb-2 flex items-center gap-2 font-semibold text-brand-900"><PartyPopper className="h-4 w-4" aria-hidden="true" />¡Unidad completada: {exUnit.title}!</p>}
          {upNextEx
            ? <Button onClick={() => select(upNextEx.id)}>Siguiente: {upNextEx.title} →</Button>
            : <p className="text-brand-900">{done === PATH_ORDER.length ? '¡Terminaste toda la ruta!' : 'No quedan más ejercicios por resolver en la ruta.'}</p>}
        </section>
      )} />
      </div>
    </div>
  );
}

export function ExercisePractice({ exercise: ex, preview = false, onSolved, onAnswer, afterSolved }: {
  exercise: AuthoredExercise; preview?: boolean; onSolved?: () => void;
  onAnswer?: (attempt: ExerciseAttempt, verdict: Verdict) => void | Promise<void>; afterSolved?: ReactNode;
}) {
  const titleId = useId();
  const exUnit = unitOf(ex.id);
  const exIndex = exUnit ? UNITS.indexOf(exUnit) + 1 : 0;
  const [hints, setHints] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [started] = useState(() => performance.now());
  const onVerdict: OnVerdict = (value, answer) => {
    setVerdict(value);
    if (value.status === 'ok' && !revealed) onSolved?.();
    if (answer && value.status !== 'error') {
      void onAnswer?.({ respuesta: answer, duracionMs: Math.round(performance.now() - started), pistasUsadas: hints, vioSolucion: revealed }, value);
    }
  };
  return (
      <article className="bg-surface rounded-xl border border-line p-5 min-w-0" aria-labelledby={titleId}>
        <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
          {exUnit && <Badge tone="neutral">Unidad {exIndex} · {exUnit.title}</Badge>}
          <span className="px-2 py-0.5 rounded bg-brand-100 text-brand-800 font-medium">{KIND_LABEL[ex.kind]}</span>
          <span className="px-2 py-0.5 rounded bg-layer text-ink-soft">{LEVELS[ex.level]}</span>
          <span className="px-2 py-0.5 rounded bg-layer text-ink-soft">{ex.topic}</span>
        </div>
        <h2 id={titleId} className="text-xl font-bold mb-2">{ex.title}</h2>
        <p className="text-ink mb-3">{ex.statement}</p>
        {ex.advertencias?.map(warning => <p key={warning} className="mb-3 text-sm text-muted">{warning}</p>)}
        {ex.vars.some(v => v.desc) && (
          <table className="text-sm mb-4"><caption className="sr-only">Variables del problema</caption>
            <tbody>{ex.vars.map(v => <tr key={v.name}><th scope="row" className="pr-3 font-mono text-left">{v.name}</th><td className="text-ink-soft">{v.desc}</td></tr>)}</tbody></table>
        )}
        {(ex.allowedGates || ex.maxGates) && (
          <p className="text-sm mb-3 p-2 rounded bg-warn-bg border border-warn-line">Restricciones:{ex.allowedGates ? ` solo ${ex.allowedGates.join(', ')}.` : ''}{ex.maxGates ? ` Máximo ${ex.maxGates} compuertas.` : ''}</p>
        )}

        {ex.kind === 'truth' ? <TruthExercise key={ex.id} ex={ex} onVerdict={onVerdict} />
          : ex.kind === 'circuit' ? <CircuitExercise key={ex.id} ex={ex} onVerdict={onVerdict} preview={preview} />
          : <ExpressionExercise key={ex.id} ex={ex} onVerdict={onVerdict} />}

        <VerdictBox v={verdict} />

        {!revealed && verdict?.status === 'ok' && afterSolved}

        <div className="mt-5 flex flex-wrap gap-2">
          <button disabled={hints >= ex.hints.length} onClick={() => setHints(h => h + 1)} className={buttonClass('secondary')}>
            <Lightbulb className="w-4 h-4" /> Pista ({hints}/{ex.hints.length})
          </button>
          <button onClick={async () => { if (revealed || await confirmAction({ title: '¿Ver la solución?', message: 'Si ves la solución, este ejercicio ya no contará como resuelto.', confirmLabel: 'Ver solución' })) setRevealed(true); }} className={buttonClass('secondary')}>Ver solución</button>
        </div>
        {hints > 0 && <ol className="mt-3 list-decimal pl-5 space-y-1 text-sm text-ink">{ex.hints.slice(0, hints).map((h, i) => <li key={i}>{h}</li>)}</ol>}
        {revealed && (
          <div className="mt-4 p-3 rounded-lg bg-canvas border border-line text-sm">
            <p className="font-semibold mb-1">Solución</p>
            {ex.outputs.map(o => <p key={o.name} className="font-mono">{o.name} = {o.expr}</p>)}
            <p className="mt-2 text-ink-soft">{ex.explanation}</p>
          </div>
        )}
      </article>
  );
}
