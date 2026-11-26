import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import { clearAccountCache } from '../account/progress';
import type { UserAccount } from '../shared/schemas';
import { AccountField, focusError } from './AccessView';
import { Button, Card, LinkButton, PageContainer, PageHeader } from './ui';

function AccountSettings({ user }: { user: UserAccount }) {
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

  return <div className="grid max-w-5xl gap-5 md:grid-cols-2">
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">Perfil y preferencias</h2>
      <p className="break-words text-sm text-muted">{user.correo} · {user.rol === 'docente' ? 'Docente' : 'Estudiante'}</p>
      <form className="space-y-4" onSubmit={settings} noValidate>
        <AccountField label="Nombre" name="nombre" defaultValue={user.nombre} autoComplete="name" maxLength={120} required error={errors.nombre} />
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="guardarHistorial" defaultChecked={user.guardarHistorial} /> Guardar historial de operaciones</label>
        <Button type="submit" disabled={busy}>Guardar preferencias</Button>
      </form>
      {user.rol === 'docente' && <LinkButton href="#/mis-ejercicios" variant="secondary">Ir a Mis ejercicios</LinkButton>}
    </Card>
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">Cambiar contraseña</h2>
      <form className="space-y-4" onSubmit={password} noValidate>
        <AccountField label="Contraseña actual" name="actual" type="password" autoComplete="current-password" maxLength={128} required error={errors.actual} />
        <AccountField label="Nueva contraseña" name="nueva" type="password" autoComplete="new-password" maxLength={128} required error={errors.nueva} />
        <Button type="submit" disabled={busy}>Cambiar contraseña</Button>
      </form>
    </Card>
    <Card className="space-y-4 md:col-span-2">
      <h2 className="text-lg font-semibold">Tus datos</h2>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={download}>Exportar mis datos</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setDeleting(value => !value)} aria-expanded={deleting}>Borrar mi cuenta</Button>
        <LinkButton href="#/privacidad" variant="ghost">Aviso de privacidad</LinkButton>
      </div>
      {deleting && <form className="max-w-lg space-y-4" onSubmit={remove} noValidate>
        <p>Se borrarán tu perfil, progreso, intentos, historial y circuitos guardados. Tus enlaces compartidos dejarán de funcionar.</p>
        <AccountField label="Contraseña para borrar la cuenta" name="eliminar" type="password" autoComplete="current-password" maxLength={128} required error={errors.eliminar} />
        <Button type="submit" disabled={busy}>Confirmar borrado</Button>
      </form>}
    </Card>
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-danger-ink md:col-span-2' : 'md:col-span-2'}>{feedback.text}</p>}
  </div>;
}

export default function AccountView() {
  const { user, status } = useAccount();
  return <main>
    <PageContainer className="space-y-5 py-8">
      <PageHeader title="Mi cuenta" />
      {user ? <AccountSettings key={user.id} user={user} /> : status === 'loading' ? <p role="status">Cargando cuenta…</p> :
        <Card className="max-w-lg space-y-3">
          <p>{status === 'offline' ? 'El servicio de cuentas no está disponible.' : 'Inicia sesión para ver tu cuenta.'}</p>
          <LinkButton href="#/acceso">Ir a Acceso</LinkButton>
        </Card>}
    </PageContainer>
  </main>;
}
