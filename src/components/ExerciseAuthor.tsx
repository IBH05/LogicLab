import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EXERCISES, KIND_LABEL, type Exercise } from '../logic/exercises';
import { GATE_TYPES } from '../logic/circuit';
import { exerciseDraftSchema, exerciseFromDraft, type AuthoredExercise, type ExerciseDraft, type ExerciseRecord } from '../shared/exercise-definition';
import { api, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import { ExercisePractice } from './ExercisesView';
import { confirmAction } from './ConfirmDialog';
import { Button, Card, LinkButton, PageContainer, PageHeader } from './ui';

const control = 'mt-1 min-h-11 w-full rounded-control border border-line bg-surface px-3 py-2 text-ink';
const emptyDraft = (): ExerciseDraft => ({
  title: '', statement: '', topic: 'Electrónica digital', level: 1, kind: 'expression',
  vars: [{ name: 'A', desc: '' }, { name: 'B', desc: '' }], outputs: [{ name: 'F', expr: '' }],
  hints: [], explanation: '',
});
function toDraft(ex: Exercise): ExerciseDraft {
  const { title, statement, topic, level, kind, vars, outputs, start, dontCare, allowedGates, maxGates, hints, explanation } = ex;
  const draft = { title, statement, topic, level, kind, vars, outputs, start, dontCare,
    allowedGates: allowedGates?.filter((gate): gate is NonNullable<ExerciseDraft['allowedGates']>[number] => gate !== 'INPUT' && gate !== 'OUTPUT'),
    maxGates, hints, explanation };
  return structuredClone(draft);
}

function ExerciseForm({ record, initial, onSave, onClose }: {
  record?: ExerciseRecord; initial: ExerciseDraft; onSave: (record: ExerciseRecord) => void; onClose: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(initial);
  const [dcText, setDcText] = useState(initial.dontCare?.join(', ') ?? '');
  const [preview, setPreview] = useState<AuthoredExercise | null>(null);
  const [error, setError] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [busy, setBusy] = useState(false);
  const change = <K extends keyof ExerciseDraft>(key: K, value: ExerciseDraft[K]) => {
    setDraft(previous => ({ ...previous, [key]: value }));
    setPreview(null);
    setInvalidField('');
    setError('');
  };

  const build = () => {
    let dontCare: number[] | undefined;
    if (draft.kind === 'simplify' && dcText.trim()) {
      const items = dcText.split(',').map(item => item.trim());
      if (items.some(item => !/^\d+$/.test(item))) throw new Error('Escribe las condiciones X como números separados por comas.');
      dontCare = items.map(Number);
    }
    const input = { ...draft, dontCare, hints: draft.hints.filter(hint => hint.trim()) };
    const parsed = exerciseDraftSchema.safeParse(input);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const field = String(first.path[0] ?? '');
      setInvalidField(field);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[name="' + field + '"]')?.focus());
      const names: Record<string, string> = { title: 'Título', statement: 'Enunciado', topic: 'Tema', vars: 'Variables', outputs: 'Salidas', hints: 'Pistas', maxGates: 'Máximo de compuertas', explanation: 'Explicación' };
      throw new Error('Revisa el campo ' + (names[field] ?? field) + '. Completa los campos obligatorios y respeta los límites indicados.');
    }
    return { payload: parsed.data, exercise: exerciseFromDraft(parsed.data, 'vista-previa') };
  };
  const showPreview = () => {
    setError('');
    try { setPreview(build().exercise); }
    catch (failure) { setError(errorMessage(failure)); }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      const { payload } = build();
      setBusy(true);
      const saved = await api<ExerciseRecord>(record ? '/ejercicios/' + record.id : '/ejercicios',
        { method: record ? 'PUT' : 'POST', data: payload });
      onSave(saved);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };
  const fieldError = (name: string) => ({ 'aria-invalid': invalidField === name, 'aria-describedby': invalidField === name ? 'exercise-form-error' : undefined });

  return <Card>
    <h2 className="mb-4 text-xl font-semibold">{record ? 'Editar ejercicio' : 'Nuevo ejercicio'}</h2>
    <form ref={formRef} className="space-y-5" onSubmit={submit} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Título <input name="title" {...fieldError('title')} className={control} maxLength={160} required value={draft.title} onChange={e => change('title', e.target.value)} /></label>
        <label>Tipo de ejercicio <select className={control} value={draft.kind} onChange={e => {
          const kind = e.target.value as ExerciseDraft['kind'];
          setDraft(previous => ({ ...previous, kind, outputs: kind === 'circuit' ? previous.outputs : previous.outputs.slice(0, 1),
            start: kind === 'simplify' ? previous.start : undefined,
            allowedGates: kind === 'circuit' ? previous.allowedGates : undefined, maxGates: kind === 'circuit' ? previous.maxGates : undefined }));
          setPreview(null);
          setError('');
        }}>{Object.entries(KIND_LABEL).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <label>Tema <input name="topic" {...fieldError('topic')} className={control} maxLength={120} required value={draft.topic} onChange={e => change('topic', e.target.value)} /></label>
        <label>Nivel <select className={control} value={draft.level} onChange={e => change('level', Number(e.target.value) as ExerciseDraft['level'])}>
          <option value={1}>Básico</option><option value={2}>Intermedio</option><option value={3}>Avanzado</option>
        </select></label>
      </div>
      <label className="block">Enunciado <textarea name="statement" {...fieldError('statement')} className={control} maxLength={2000} required rows={3} value={draft.statement} onChange={e => change('statement', e.target.value)} /></label>
      <fieldset className="space-y-2">
        <legend className="font-semibold">Variables (hasta 8)</legend>
        {draft.vars.map((row, i) => <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <label>Variable {i + 1} <input className={control} aria-label={'Nombre de variable ' + (i + 1)} maxLength={24} required value={row.name} onChange={e => change('vars', draft.vars.map((item, index) => i === index ? { ...item, name: e.target.value } : item))} /></label>
          <label>Significado <input className={control} aria-label={'Significado de variable ' + (i + 1)} maxLength={400} value={row.desc} onChange={e => change('vars', draft.vars.map((item, index) => i === index ? { ...item, desc: e.target.value } : item))} /></label>
          <Button variant="secondary" aria-label={'Quitar variable ' + (i + 1)} onClick={() => change('vars', draft.vars.filter((_, index) => i !== index))}>Quitar</Button>
        </div>)}
        <Button variant="secondary" disabled={draft.vars.length >= 8} onClick={() => change('vars', [...draft.vars, { name: '', desc: '' }])}>Añadir variable</Button>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="font-semibold">Salidas de referencia</legend>
        {draft.outputs.map((row, i) => <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <label>Nombre <input className={control} aria-label={'Nombre de salida ' + (i + 1)} maxLength={24} required value={row.name} onChange={e => change('outputs', draft.outputs.map((item, index) => i === index ? { ...item, name: e.target.value } : item))} /></label>
          <label>Expresión <input className={control + ' font-mono'} aria-label={'Expresión de salida ' + (i + 1)} maxLength={2000} required value={row.expr} onChange={e => change('outputs', draft.outputs.map((item, index) => i === index ? { ...item, expr: e.target.value } : item))} /></label>
          {draft.outputs.length > 1 && <Button variant="secondary" aria-label={'Quitar salida ' + (i + 1)} onClick={() => change('outputs', draft.outputs.filter((_, index) => i !== index))}>Quitar</Button>}
        </div>)}
        {draft.kind === 'circuit' && <Button variant="secondary" disabled={draft.outputs.length >= 6} onClick={() => change('outputs', [...draft.outputs, { name: '', expr: '' }])}>Añadir salida</Button>}
      </fieldset>
      {draft.kind === 'simplify' && <div className="grid gap-3 sm:grid-cols-2">
        <label>Expresión de partida <input className={control} maxLength={2000} value={draft.start ?? ''} onChange={e => change('start', e.target.value || undefined)} /></label>
        <label>Condiciones X (separadas por comas) <input className={control} value={dcText} onChange={e => { setDcText(e.target.value); setPreview(null); setError(''); }} /></label>
      </div>}
      {draft.kind === 'circuit' && <fieldset className="space-y-2">
        <legend className="font-semibold">Restricciones del circuito</legend>
        <p className="text-sm text-muted">Deja las compuertas sin seleccionar para permitir todas.</p>
        <div className="flex flex-wrap gap-x-4">
          {GATE_TYPES.map(type => {
            if (type === 'INPUT' || type === 'OUTPUT') return null;
            const selected = draft.allowedGates ?? [];
            return <label key={type} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={selected.includes(type)} onChange={e => {
              const next = e.target.checked ? [...selected, type] : selected.filter(gate => gate !== type);
              change('allowedGates', next.length ? next : undefined);
            }} />{type}</label>;
          })}
        </div>
        <label className="block max-w-64">Máximo de compuertas (1–100) <input className={control} type="number" min={1} max={100} value={draft.maxGates ?? ''} onChange={e => change('maxGates', e.target.value ? Number(e.target.value) : undefined)} /></label>
      </fieldset>}
      <fieldset className="space-y-2">
        <legend className="font-semibold">Pistas (hasta 6)</legend>
        {draft.hints.map((hint, i) => <div key={i} className="flex items-end gap-2">
          <label className="flex-1">Pista {i + 1} <input className={control} maxLength={400} value={hint} onChange={e => change('hints', draft.hints.map((item, index) => i === index ? e.target.value : item))} /></label>
          <Button variant="secondary" aria-label={'Quitar pista ' + (i + 1)} onClick={() => change('hints', draft.hints.filter((_, index) => i !== index))}>Quitar</Button>
        </div>)}
        <Button variant="secondary" disabled={draft.hints.length >= 6} onClick={() => change('hints', [...draft.hints, ''])}>Añadir pista</Button>
      </fieldset>
      <label className="block">Explicación de la solución <textarea className={control} rows={3} maxLength={2000} value={draft.explanation} onChange={e => change('explanation', e.target.value)} /></label>
      {error && <p role="alert" id="exercise-form-error" className="font-medium text-ink">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={showPreview}>Así lo verá el alumno</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar ejercicio'}</Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>Cerrar formulario</Button>
      </div>
    </form>
    {preview && <section aria-label="Así lo verá el alumno" className="mt-6 space-y-3">
      <h3 className="text-lg font-semibold">Así lo verá el alumno</h3>
      <ExercisePractice key={JSON.stringify(preview)} exercise={preview} preview />
    </section>}
  </Card>;
}

export default function ExerciseAuthor() {
  const { user, status } = useAccount();
  const [records, setRecords] = useState<ExerciseRecord[]>([]);
  const [editor, setEditor] = useState<{ key: number; initial: ExerciseDraft; record?: ExerciseRecord } | null>(null);
  const [template, setTemplate] = useState(EXERCISES[0].id);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (user?.rol !== 'docente') return;
    const controller = new AbortController();
    setLoading(true);
    void api<ExerciseRecord[]>('/ejercicios?mios=1', { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) { setRecords(rows); setLoading(false); } })
      .catch(failure => { if (!controller.signal.aborted) { setError(errorMessage(failure)); setLoading(false); } });
    return () => controller.abort();
  }, [user?.id, user?.rol]);

  const save = (record: ExerciseRecord) => {
    setRecords(rows => [record, ...rows.filter(item => item.id !== record.id)]);
    setEditor(null);
    setNotice('Ejercicio guardado.');
  };
  const edit = (initial: ExerciseDraft, record?: ExerciseRecord) => {
    setEditor({ key: revision + 1, initial, record });
    setRevision(revision + 1);
    setError('');
    setNotice('');
  };
  const share = async (record: ExerciseRecord, enable: boolean) => {
    setPending(true);
    setError('');
    try {
      const updated = await api<ExerciseRecord>('/ejercicios/' + record.id + '/codigo', { method: enable ? 'POST' : 'DELETE' });
      setRecords(rows => rows.map(item => item.id === updated.id ? updated : item));
      setNotice(enable ? 'Enlace listo para compartir.' : 'Enlace revocado.');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setPending(false); }
  };
  const remove = async (record: ExerciseRecord) => {
    if (!(await confirmAction({ title: '¿Retirar este ejercicio?', message: 'Los intentos registrados se conservan.', confirmLabel: 'Retirar', danger: true }))) return;
    setPending(true);
    setError('');
    try {
      await api('/ejercicios/' + record.id, { method: 'DELETE' });
      setRecords(rows => rows.filter(item => item.id !== record.id));
      if (editor?.record?.id === record.id) setEditor(null);
      setNotice('Ejercicio retirado.');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setPending(false); }
  };
  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); setNotice('Enlace copiado.'); }
    catch { setError('Selecciona el texto del enlace para copiarlo.'); }
  };

  return <main>
    <PageContainer className="space-y-5 py-6">
      <PageHeader title="Mis ejercicios" description="Crea y prueba ejercicios para compartirlos con tus alumnos." />
      {status === 'loading' ? <p role="status">Cargando cuenta…</p> : user?.rol !== 'docente' ?
        <Card><p>{status === 'offline' ? 'El servicio de cuentas no está disponible.' : 'Necesitas una cuenta con rol docente para crear ejercicios.'}</p><LinkButton href="#/cuenta" className="mt-3">Ir a Mi cuenta</LinkButton></Card> :
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Button onClick={() => edit(emptyDraft())}>Nuevo ejercicio</Button>
            <label>Plantilla del sistema <select className={control} value={template} onChange={e => setTemplate(e.target.value)}>
              {EXERCISES.map(exercise => <option key={exercise.id} value={exercise.id}>{exercise.title}</option>)}
            </select></label>
            <Button variant="secondary" onClick={() => edit(toDraft(EXERCISES.find(exercise => exercise.id === template)!))}>Duplicar como plantilla</Button>
          </div>
          {editor && <ExerciseForm key={editor.key} record={editor.record} initial={editor.initial} onSave={save} onClose={() => setEditor(null)} />}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {loading ? <p role="status">Cargando ejercicios…</p> : records.length ? <ul className="grid list-none gap-4 p-0">
            {records.map(record => {
              const code = record.codigoCompartir;
              const link = code ? location.origin + '/#/e/' + code : '';
              return <li key={record.id}><Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="break-words text-lg font-semibold">{record.ejercicio.title}</h2>
                  <span className="text-sm text-muted">{code ? 'Compartido por enlace' : 'Privado'} · Versión {record.version}</span>
                </div>
                {record.ejercicio.advertencias?.map(item => <p key={item} className="text-sm text-muted">{item}</p>)}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => edit(toDraft(record.ejercicio), record)}>Editar</Button>
                  <LinkButton variant="secondary" href={'#/e/' + record.id}>Probar ejercicio</LinkButton>
                  <Button variant="secondary" disabled={pending} onClick={() => void remove(record)}>Retirar ejercicio</Button>
                </div>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" checked={!!code} disabled={pending} onChange={event => void share(record, event.target.checked)} />
                  Compartir por enlace
                </label>
                {code && <div className="space-y-2">
                  <p>Cualquier persona con el enlace puede resolverlo.</p>
                  <label className="block">Enlace del ejercicio <input className={control} readOnly value={link} onFocus={e => e.target.select()} /></label>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void copy(link)}>Copiar enlace</Button>
                    <Button variant="secondary" disabled={pending} onClick={() => void share(record, true)}>Regenerar enlace</Button>
                    <Button variant="secondary" disabled={pending} onClick={() => void share(record, false)}>Revocar enlace</Button>
                  </div>
                </div>}
              </Card></li>;
            })}
          </ul> : <Card><p>Todavía no tienes ejercicios propios.</p></Card>}
        </>}
    </PageContainer>
  </main>;
}
