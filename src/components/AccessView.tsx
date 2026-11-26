import { useId, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { api, ApiFailure, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import type { UserAccount } from '../shared/schemas';
import { Button, Card, LinkButton, PageContainer, PageHeader } from './ui';

export const accountControl = 'mt-1 min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-ink';

export function AccountField({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId();
  return <div className="space-y-1">
    <label className="block text-sm font-medium text-ink" htmlFor={id}>{label}</label>
    <input className={accountControl} id={id} aria-invalid={!!error} aria-describedby={error ? id + '-error' : props['aria-describedby']} {...props} />
    {error && <p id={id + '-error'} className="text-sm font-medium text-danger-ink">{error}</p>}
  </div>;
}

export function focusError(form: HTMLFormElement, name: string) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[name="' + name + '"]')?.focus());
}

export default function AccessView() {
  const { user, setAccount } = useAccount();
  const [register, setRegister] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const formId = useId();
  const switchMode = (next: boolean) => {
    setRegister(next);
    setErrors({});
    setMessage('');
    setPassword('');
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const correo = String(data.get('correo') ?? '').trim();
    const nombre = String(data.get('nombre') ?? '').trim();
    const rol = data.get('rol');
    const accept = data.has('aceptoPrivacidad');
    const cleanPassword = password.normalize('NFKC');
    const validation: Record<string, string> = {};
    setMessage('');
    if (register && !nombre) validation.nombre = 'Escribe tu nombre.';
    if (!/^\S+@\S+\.\S+$/.test(correo) || correo.length > 254) validation.correo = 'Escribe un correo válido.';
    if (!cleanPassword || cleanPassword.length > 128 || (register && cleanPassword.length < 10)) {
      validation.password = register ? 'Usa una contraseña de 10 a 128 caracteres.' : 'Escribe tu contraseña.';
    }
    if (register && !accept) validation.aceptoPrivacidad = 'Lee y acepta el aviso de privacidad.';
    setErrors(validation);
    const first = Object.keys(validation)[0];
    if (first) { focusError(form, first); return; }
    setBusy(true);
    try {
      const account = await api<UserAccount>(register ? '/auth/registro' : '/auth/login', {
        method: 'POST', data: register ? { nombre, correo, rol, aceptoPrivacidad: accept, password } : { correo, password },
      });
      setAccount(account);
      location.hash = '#/cuenta';
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401 && !register) {
        setErrors({ password: error.message });
        focusError(form, 'password');
      } else setMessage(errorMessage(error));
    }
    finally { setBusy(false); }
  };

  return <main>
    <PageContainer className="space-y-4 py-8">
      <PageHeader title="Acceso a LogicLab" description="Usa una cuenta para guardar tu práctica y continuar desde otro navegador." />
      <Card className="max-w-lg space-y-5">
        {user ? <LinkButton href="#/cuenta">Ir a Mi cuenta</LinkButton> : <>
          <div role="tablist" aria-label="Opciones de acceso" className="flex gap-2">
            {[false, true].map(value => <Button key={String(value)} role="tab" type="button" id={formId + (value ? '-register' : '-login')}
              aria-selected={register === value} aria-controls={formId + '-panel'} tabIndex={register === value ? 0 : -1}
              variant={register === value ? 'primary' : 'secondary'} disabled={busy} onClick={() => switchMode(value)}
              onKeyDown={e => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
                e.preventDefault();
                const next = e.key === 'Home' ? false : e.key === 'End' ? true : !register;
                switchMode(next);
                document.getElementById(formId + (next ? '-register' : '-login'))?.focus();
              }}>{value ? 'Crear cuenta' : 'Iniciar sesión'}</Button>)}
          </div>
          <div role="tabpanel" id={formId + '-panel'} aria-labelledby={formId + (register ? '-register' : '-login')}>
            <form className="space-y-4" onSubmit={submit} noValidate onInput={event => {
              const key = (event.target as HTMLInputElement).name;
              if (key && errors[key]) setErrors(previous => ({ ...previous, [key]: '' }));
            }}>
              {register && <AccountField key="name" label="Nombre" name="nombre" autoComplete="name" maxLength={120} required error={errors.nombre} />}
              <AccountField label="Correo" name="correo" type="email" autoComplete={register ? 'email' : 'username'} maxLength={254} required error={errors.correo} />
              <AccountField label="Contraseña" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} maxLength={128} required
                error={errors.password} value={password} onChange={e => setPassword(e.target.value)} />
              {register && <>
                <label className="block text-sm font-medium text-ink">Rol autodeclarado
                  <select name="rol" className={accountControl}><option value="estudiante">Estudiante</option><option value="docente">Docente</option></select>
                </label>
                <p className="text-sm text-muted">El correo no se verifica. Otra persona podría registrar una dirección ajena.</p>
                <div>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" name="aceptoPrivacidad" required aria-invalid={!!errors.aceptoPrivacidad}
                      aria-describedby={errors.aceptoPrivacidad ? formId + '-consent' : undefined} /> Acepto el aviso de privacidad.
                  </label>
                  <a href="#/privacidad" className="inline-flex min-h-11 items-center text-sm text-brand-700 underline">Leer el aviso de privacidad</a>
                  {errors.aceptoPrivacidad && <p className="text-sm text-danger-ink" id={formId + '-consent'}>{errors.aceptoPrivacidad}</p>}
                </div>
              </>}
              {message && <p role="alert" className="text-sm font-medium text-danger-ink">{message}</p>}
              <Button type="submit" disabled={busy}>{busy ? 'Procesando…' : register ? 'Registrarme' : 'Entrar'}</Button>
            </form>
          </div>
        </>}
      </Card>
    </PageContainer>
  </main>;
}
