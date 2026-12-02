import { useState, type ComponentType, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Download, FolderOpen, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import { clearAccountCache, type CloudProgress } from '../account/progress';
import type { Circuit } from '../logic/circuit';
import { UNITS } from '../logic/path';
import type { UserAccount } from '../shared/schemas';
import { AccountField, focusError } from './AccessView';
import { SavedTab, formatDate, useLoad, type SavedCircuit } from './AccountSaved';
import { LockIcon, UserIcon } from './Icons';
import { Button, Card, LinkButton, PageContainer, PageHeader } from './ui';

function AccountSettings({ user, tab }: { user: UserAccount; tab: Tab }) {
  const { setAccount } = useAccount();
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const report = async (operation: () => Promise<void>) => {
    setFeedback(undefined);
    setBusy(true);
    try { await operation(); }
    catch (error) { setFeedback({ text: errorMessage(error), error: true }); }
    finally { setBusy(false); }
  };
  const settings = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const nombre = String(data.get('nombre') ?? '').trim();
    setErrors({});
    if (!nombre) { setErrors({ nombre: 'Escribe tu nombre.' }); focusError(form, 'nombre'); return; }
    void report(async () => {
      setAccount(await api<UserAccount>('/cuenta', { method: 'PATCH', data: { nombre, guardarHistorial: data.has('guardarHistorial') } }));
      setFeedback({ text: 'Preferencias guardadas.' });
    });
  };
  const password = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const actual = String(data.get('actual') ?? '');
    const nueva = String(data.get('nueva') ?? '');
    const validation: Record<string, string> = {};
    if (!actual) validation.actual = 'Escribe tu contraseña actual.';
    if (nueva.normalize('NFKC').length < 10) validation.nueva = 'Usa al menos 10 caracteres.';
    setErrors(validation);
    const first = Object.keys(validation)[0];
    if (first) { focusError(form, first); return; }
    void report(async () => {
      await api('/auth/cambiar-password', { method: 'POST', data: { actual, nueva } });
      form.reset();
      setFeedback({ text: 'Contraseña actualizada. Las otras sesiones se cerraron.' });
    });
  };
  const download = () => void report(async () => {
    const data = await api('/cuenta/exportar');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.download = 'logiclab-mis-datos.json';
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({ text: 'Datos exportados.' });
  });
  const remove = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const password = String(new FormData(form).get('eliminar') ?? '');
    setErrors({});
    if (!password) { setErrors({ eliminar: 'Escribe tu contraseña para confirmar.' }); focusError(form, 'eliminar'); return; }
    void report(async () => {
      await api('/cuenta', { method: 'DELETE', data: { password } });
      clearAccountCache(user.id);
      setAccount(null);
      location.hash = '#/acceso';
    });
  };

  const notice = feedback && <p role={feedback.error ? 'alert' : 'status'}
    className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium ${feedback.error ? 'border-danger-line bg-danger-bg text-danger-strong' : 'border-success-line bg-success-bg text-success-strong'}`}>
    {feedback.error ? <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" /> : <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />}{feedback.text}
  </p>;
  const cardTitle = (icon: ReactNode, title: string, text?: string) => <div className="flex items-start gap-3">
    <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">{icon}</span>
    <div><h2 className="text-lg font-bold text-ink">{title}</h2>{text && <p className="text-sm text-muted">{text}</p>}</div>
  </div>;

  return <div className="space-y-5">
    {feedback && tab !== 'guardado' && notice}
    {tab === 'perfil' && <Card className="max-w-2xl space-y-5">
      {cardTitle(<UserIcon className="h-5 w-5" />, 'Perfil y preferencias', 'Así te ve LogicLab en la aplicación.')}
      <dl className="grid gap-3 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">Correo</dt><dd className="break-all font-semibold text-ink">{user.correo}</dd></div>
        <div><dt className="text-muted">Tipo de cuenta</dt><dd className="font-semibold text-ink">{user.rol === 'docente' ? 'Docente' : 'Estudiante'}</dd></div>
      </dl>
      <form className="space-y-5" onSubmit={settings} noValidate>
        <AccountField label="Nombre" name="nombre" defaultValue={user.nombre} autoComplete="name" maxLength={120} required error={errors.nombre} />
        <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-line p-4 transition hover:border-brand-300 has-focus-visible:ring-2 has-focus-visible:ring-brand-500">
          <input type="checkbox" role="switch" name="guardarHistorial" defaultChecked={user.guardarHistorial} className="peer sr-only" />
          <span aria-hidden="true" className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-brand-600 peer-checked:*:translate-x-5">
            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform" />
          </span>
          <span><span className="block font-semibold text-ink">Guardar historial de operaciones</span>
            <span className="block text-sm text-muted">Las expresiones que simplificas en la calculadora se guardan en tu cuenta (las últimas 200). Puedes verlas en «Guardado».</span></span>
        </label>
        <Button type="submit" disabled={busy}>Guardar cambios</Button>
      </form>
    </Card>}

    {tab === 'seguridad' && <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card className="space-y-5">
        {cardTitle(<LockIcon className="h-5 w-5" />, 'Cambiar contraseña', 'Al cambiarla se cierran tus otras sesiones abiertas.')}
        <form className="space-y-4" onSubmit={password} noValidate>
          <AccountField label="Contraseña actual" name="actual" type="password" autoComplete="current-password" maxLength={128} required error={errors.actual} />
          <AccountField label="Nueva contraseña" name="nueva" type="password" autoComplete="new-password" maxLength={128} required error={errors.nueva} />
          <p className="text-xs text-muted">Mínimo 10 caracteres. Una frase larga es más segura que una palabra con símbolos.</p>
          <Button type="submit" disabled={busy}>Cambiar contraseña</Button>
        </form>
      </Card>
      <div className="space-y-5">
        <Card className="space-y-4">
          {cardTitle(<Download className="h-5 w-5" />, 'Tus datos', 'Descarga una copia de todo lo que LogicLab guarda de ti.')}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy} onClick={download}><Download aria-hidden="true" className="h-4 w-4" />Exportar mis datos</Button>
            <LinkButton href="#/privacidad" variant="ghost">Aviso de privacidad</LinkButton>
          </div>
        </Card>
        <section className="space-y-4 rounded-card border-2 border-danger-line bg-danger-bg/40 p-5" aria-label="Zona de peligro">
          {cardTitle(<AlertTriangle className="h-5 w-5" />, 'Borrar mi cuenta', 'Esta acción no se puede deshacer.')}
          {!deleting ? <Button variant="secondary" className="border-danger-line! text-danger-ink!" disabled={busy} onClick={() => setDeleting(true)} aria-expanded={false}><Trash2 aria-hidden="true" className="h-4 w-4" />Borrar mi cuenta…</Button>
            : <form className="space-y-4" onSubmit={remove} noValidate>
              <p className="text-sm text-ink">Se borrarán tu perfil, progreso, intentos, historial y circuitos guardados. Tus enlaces compartidos dejarán de funcionar.</p>
              <AccountField label="Contraseña para confirmar" name="eliminar" type="password" autoComplete="current-password" maxLength={128} required error={errors.eliminar} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy} className="bg-danger-accent! hover:bg-danger-ink!">Sí, borrar todo</Button>
                <Button variant="secondary" onClick={() => { setDeleting(false); setErrors({}); }}>Cancelar</Button>
              </div>
            </form>}
        </section>
      </div>
    </div>}
  </div>;
}

type Tab = 'guardado' | 'perfil' | 'seguridad';
const TABS: { id: Tab; label: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: true }> }[] = [
  { id: 'guardado', label: 'Guardado', icon: FolderOpen },
  { id: 'perfil', label: 'Perfil', icon: UserIcon },
  { id: 'seguridad', label: 'Seguridad y datos', icon: LockIcon },
];

const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
  <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">{value}</p>
  {hint && <p className="text-xs text-muted">{hint}</p>}
</div>;

function AccountPage({ user, onOpenCircuit }: { user: UserAccount; onOpenCircuit: (circuit: Circuit) => void }) {
  const [tab, setTab] = useState<Tab>('guardado');
  const circuits = useLoad<SavedCircuit[]>('/circuitos');
  const progress = useLoad<CloudProgress>('/progreso');
  const solved = progress.data?.resueltos.length;
  const total = UNITS.reduce((sum, unit) => sum + unit.exercises.length, 0);
  const attempts = progress.data;
  const rate = attempts?.intentosTotal ? Math.round((attempts.intentosCorrectos / attempts.intentosTotal) * 100) : null;
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const next = TABS[(TABS.findIndex(item => item.id === tab) + move + TABS.length) % TABS.length];
    setTab(next.id);
    requestAnimationFrame(() => document.getElementById('tab-' + next.id)?.focus());
  };
  return <div className="space-y-6">
    <header className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="relative flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-brand-700 text-2xl font-extrabold text-white shadow-raised">{(user.nombre.trim()[0] ?? '?').toUpperCase()}</span>
        <div className="min-w-48 flex-1 basis-48">
          <h1 className="break-words text-2xl font-extrabold tracking-tight text-ink">{user.nombre}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft"><span className="break-all">{user.correo}</span>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-800 ring-1 ring-brand-200">{user.rol === 'docente' ? 'Docente' : 'Estudiante'}</span></p>
        </div>
        <LinkButton href="#/ejercicios" variant="secondary" className="max-sm:w-full">Seguir practicando</LinkButton>
      </div>
      <div className="relative mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Circuitos guardados" value={circuits.data?.length ?? '—'} />
        <Stat label="Ejercicios resueltos" value={solved === undefined ? '—' : <>{solved}<span className="text-base font-semibold text-muted">/{total}</span></>} />
        <Stat label="Intentos" value={attempts?.intentosTotal ?? '—'} hint={rate === null ? undefined : `${rate}% correctos`} />
        <Stat label="Última actividad" value={<span className="text-lg">{formatDate(attempts?.ultimaActividad)}</span>} />
      </div>
    </header>

    <div role="tablist" aria-label="Secciones de la cuenta" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 shadow-card">
      {TABS.map(item => <button key={item.id} type="button" role="tab" id={'tab-' + item.id} aria-selected={tab === item.id} aria-controls="panel-cuenta" tabIndex={tab === item.id ? 0 : -1}
        onClick={() => setTab(item.id)} onKeyDown={onKey}
        className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${tab === item.id ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-soft hover:bg-canvas'}`}>
        <item.icon aria-hidden={true} className="h-4 w-4" />{item.label}
      </button>)}
    </div>

    <div id="panel-cuenta" role="tabpanel" aria-labelledby={'tab-' + tab} className="status-in" key={tab}>
      {tab === 'guardado'
        ? <SavedTab user={user} circuits={circuits} onOpenCircuit={onOpenCircuit} goProfile={() => setTab('perfil')} progress={progress} />
        : <AccountSettings user={user} tab={tab} />}
    </div>
  </div>;
}

export default function AccountView({ onOpenCircuit }: { onOpenCircuit: (circuit: Circuit) => void }) {
  const { user, status } = useAccount();
  return <main>
    <PageContainer className="py-8">
      {user ? <AccountPage key={user.id} user={user} onOpenCircuit={onOpenCircuit} /> : status === 'loading' ? <p role="status">Cargando cuenta…</p> :
        <Card className="max-w-lg space-y-3">
          <PageHeader title="Mi cuenta" />
          <p>{status === 'offline' ? 'El servicio de cuentas no está disponible.' : 'Inicia sesión para ver tu cuenta.'}</p>
          <LinkButton href="#/acceso">Ir a Acceso</LinkButton>
        </Card>}
    </PageContainer>
  </main>;
}
