import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { api, ApiFailure, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import type { UserAccount } from '../shared/schemas';
import { Button, LinkButton, PageContainer } from './ui';
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon, UserIcon } from './Icons';
import { AccessArt } from './AccessArt';

export const accountControl = 'mt-1 min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-ink';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string; error?: string; icon?: (props: { className?: string; 'aria-hidden'?: 'true' }) => ReactNode; action?: ReactNode;
};

export function AccountField({ label, error, icon: Icon, action, ...props }: FieldProps) {
  const id = useId();
  return <div className="space-y-1">
    <label className="block text-sm font-semibold text-ink" htmlFor={id}>{label}</label>
    <div className="group relative">
      {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-5 w-5 -translate-y-1/2 text-muted group-focus-within:text-brand-600" aria-hidden="true" />}
      <input className={accountControl + (Icon ? ' min-h-12 pl-11' : '') + (action ? ' pr-14' : '')} id={id} aria-invalid={!!error} aria-describedby={error ? id + '-error' : props['aria-describedby']} {...props} />
      {action && <div className="absolute right-1 top-1/2 mt-0.5 -translate-y-1/2">{action}</div>}
    </div>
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
  const [visible, setVisible] = useState(false);
  const formId = useId();
  const switchMode = (next: boolean) => {
    setRegister(next);
    setErrors({});
    setMessage('');
    setPassword('');
    setVisible(false);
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

  const length = password.normalize('NFKC').length;
  return <main className="access-bg">
    <PageContainer className="py-8 md:py-12">
      <div className="reveal-in mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-raised lg:grid-cols-2">
        <AccessArt />
        <div className="space-y-5 p-6 sm:p-10">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-ink">{register ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</h1>
            <p className="mt-1 text-sm text-muted">Usa una cuenta para guardar tu práctica y continuar desde otro navegador.</p>
          </div>
        {user ? <LinkButton href="#/cuenta">Ir a Mi cuenta</LinkButton> : <>
          <div role="tablist" aria-label="Opciones de acceso" className="grid grid-cols-2 gap-1 rounded-full bg-layer p-1">
            {[false, true].map(value => <Button key={String(value)} role="tab" type="button" id={formId + (value ? '-register' : '-login')}
              aria-selected={register === value} aria-controls={formId + '-panel'} tabIndex={register === value ? 0 : -1}
              variant="ghost" className={register === value ? 'rounded-full! bg-surface! shadow-card' : 'rounded-full! text-muted!'} disabled={busy} onClick={() => switchMode(value)}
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
              {register && <AccountField key="name" icon={UserIcon} label="Nombre" name="nombre" autoComplete="name" maxLength={120} required error={errors.nombre} />}
              <AccountField icon={MailIcon} placeholder="tucorreo@ejemplo.com" label="Correo" name="correo" type="email" autoComplete={register ? 'email' : 'username'} maxLength={254} required error={errors.correo} />
              <AccountField icon={LockIcon} action={<button type="button" aria-pressed={visible} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setVisible(!visible)} className="grid h-11 w-11 place-items-center rounded-control text-muted hover:text-brand-700">
                {visible ? <EyeOffIcon className="h-5 w-5" aria-hidden="true" /> : <EyeIcon className="h-5 w-5" aria-hidden="true" />}
              </button>} label="Contraseña" name="password" type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} maxLength={128} required
                error={errors.password} value={password} onChange={e => setPassword(e.target.value)} />
              {register && <div>
                <div className="h-1.5 overflow-hidden rounded bg-layer" aria-hidden="true">
                  <div className={'h-full rounded transition-all ' + (length >= 10 ? 'bg-success-solid' : 'bg-warn-accent')} style={{ width: `${Math.min(100, length * 10)}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">{length >= 10 ? 'Longitud suficiente.' : `Mínimo 10 caracteres (llevas ${length}).`}</p>
              </div>}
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
              <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Procesando…' : register ? 'Registrarme' : 'Entrar'}</Button>
            </form>
          </div>
        </>}
          <p className="border-t border-line pt-4 text-center text-sm text-muted">¿Solo quieres practicar? <a href="#/ejercicios" className="font-semibold text-brand-700 underline">Continuar como invitado</a></p>
        </div>
      </div>
    </PageContainer>
  </main>;
}
