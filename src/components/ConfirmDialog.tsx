import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { buttonClass } from './ui';

/* Confirmación propia que reemplaza a window.confirm.
   Uso: if (!(await confirmAction({ title, message }))) return;
   Requiere montar <ConfirmHost /> una vez en la aplicación. */

export type ConfirmOptions = { title: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

let show: ((pending: Pending) => void) | null = null;

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  // Sin host montado (p. ej. en pruebas) se recurre al cuadro del navegador.
  if (!show) return Promise.resolve(window.confirm(options.message));
  return new Promise(resolve => show!({ ...options, resolve }));
}

export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    show = next => setPending(previous => { previous?.resolve(false); return next; });
    return () => { show = null; };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (pending && !element.open) { element.showModal(); cancelButton.current?.focus(); }
    if (!pending && element.open) element.close();
  }, [pending]);

  const finish = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <dialog ref={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-text"
      onCancel={event => { event.preventDefault(); finish(false); }}
      onClick={event => { if (event.target === event.currentTarget) finish(false); }}
      className="confirm-dialog m-auto w-[min(92vw,26rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl">
      {pending && (
        <div className="p-6">
          <div className="flex items-start gap-4">
            <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${pending.danger ? 'bg-danger-bg text-danger-ink' : 'bg-warn-bg text-warn-ink'}`}>
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id="confirm-title" className="text-lg font-bold text-ink">{pending.title}</h2>
              <p id="confirm-text" className="mt-1 text-sm text-ink-soft">{pending.message}</p>
            </div>
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button ref={cancelButton} type="button" onClick={() => finish(false)} className={buttonClass('secondary')}>{pending.cancelLabel ?? 'Cancelar'}</button>
            <button type="button" onClick={() => finish(true)}
              className={buttonClass('primary', 'md', pending.danger ? 'bg-danger-accent! hover:bg-danger-ink!' : '')}>{pending.confirmLabel ?? 'Continuar'}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
