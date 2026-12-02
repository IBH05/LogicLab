import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import type { Circuit } from '../logic/circuit';
import { confirmAction } from './ConfirmDialog';
import { FolderOpen, Save } from 'lucide-react';
import { Button, LinkButton } from './ui';

type SavedCircuit = { id: string; nombre: string; definicion: Circuit; actualizadoEn: string };

type Props = { circuit: Circuit; onOpen: (item: SavedCircuit) => void };

export function CircuitLibrary(props: Props) {
  const { user } = useAccount();
  return <AccountCircuitLibrary key={user?.id ?? 'invitado'} {...props} />;
}

function AccountCircuitLibrary({ circuit, onOpen }: Props) {
  const { user, status } = useAccount();
  const [panel, setPanel] = useState<'save' | 'list' | 'guest'>();
  const [items, setItems] = useState<SavedCircuit[]>([]);
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setMessage('');
    setProblem('');
    if (!user) { setPanel('guest'); return; }
    setPanel('list');
    setBusy(true);
    try { setItems(await api<SavedCircuit[]>('/circuitos')); }
    catch (error) { setProblem(errorMessage(error)); }
    finally { setBusy(false); }
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const nombre = String(new FormData(form).get('nombre') ?? '').trim();
    setProblem('');
    setMessage('');
    if (!nombre) { setProblem('Escribe un nombre para el circuito.'); form.querySelector('input')?.focus(); return; }
    setBusy(true);
    try {
      await api('/circuitos', { method: 'POST', data: { nombre, definicion: circuit } });
      setPanel(undefined);
      setMessage('Circuito guardado en tu cuenta.');
    } catch (error) { setProblem(errorMessage(error)); }
    finally { setBusy(false); }
  };
  const remove = async (item: SavedCircuit) => {
    if (!(await confirmAction({ title: '¿Borrar este circuito?', message: '«' + item.nombre + '» se eliminará de tu cuenta y no se puede recuperar.', confirmLabel: 'Borrar', danger: true }))) return;
    setBusy(true);
    setProblem('');
    try {
      await api('/circuitos/' + item.id, { method: 'DELETE' });
      setItems(previous => previous.filter(row => row.id !== item.id));
      setMessage('Circuito borrado.');
    } catch (error) { setProblem(errorMessage(error)); }
    finally { setBusy(false); }
  };

  return <section className="space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-4" aria-label="Circuitos de la cuenta">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-bold text-ink">Tus circuitos en la nube</h3>
        <p className="text-sm text-ink-soft">Guarda este circuito o abre uno que ya hayas guardado.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => { setProblem(''); setMessage(''); setPanel(user ? 'save' : 'guest'); }}><Save aria-hidden="true" className="h-4 w-4" />Guardar en mi cuenta</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void load()}><FolderOpen aria-hidden="true" className="h-4 w-4" />Mis circuitos</Button>
      </div>
    </div>
    {panel === 'guest' && <p className="flex flex-wrap items-center gap-2 text-sm">
      {status === 'offline' ? 'El servicio de cuentas no está disponible.' : 'Inicia sesión para guardar y abrir circuitos de tu cuenta.'}
      <LinkButton href="#/acceso" variant="ghost">Ir a Acceso</LinkButton>
    </p>}
    {panel === 'save' && user && <form className="flex flex-wrap items-end gap-2" onSubmit={save}>
      <label className="min-w-44 flex-1 text-sm">Nombre del circuito
        <input name="nombre" required maxLength={120} className="mt-1 min-h-11 w-full rounded-control border border-line-strong px-3" />
      </label>
      <Button type="submit" disabled={busy}>Guardar circuito</Button>
      <Button variant="ghost" onClick={() => setPanel(undefined)}>Cancelar</Button>
    </form>}
    {panel === 'list' && user && (busy ? <p role="status">Cargando circuitos…</p> :
      items.length ? <ul className="divide-y divide-line">
        {items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="break-words">{item.nombre}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => { onOpen(item); setPanel(undefined); }}>Abrir {item.nombre}</Button>
            <Button variant="ghost" onClick={() => void remove(item)}>Borrar {item.nombre}</Button>
          </div>
        </li>)}
      </ul> : !problem && <p className="text-sm text-muted">Todavía no tienes circuitos guardados.</p>)}
    {message && <p role="status" className="text-sm">{message}</p>}
    {problem && <p role="alert" className="text-sm text-danger-ink">{problem}</p>}
  </section>;
}
