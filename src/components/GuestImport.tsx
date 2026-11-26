import { useState } from 'react';
import { loadProgress, importDecided, saveImportDecision, PROGRESS_CHANGED } from '../account/progress';
import { api, errorMessage } from '../account/client';
import { PATH_ORDER } from '../logic/path';
import { Button, PageContainer } from './ui';

export function GuestImport({ userId }: { userId: string }) {
  const [hide, setHide] = useState(() => importDecided(userId));
  const [keys] = useState(() => PATH_ORDER.filter(key => loadProgress().includes(key)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (hide || !keys.length) return null;
  const finish = () => { saveImportDecision(userId); setHide(true); };
  const upload = async () => {
    setBusy(true);
    setError('');
    try {
      await api('/progreso/importar', { method: 'POST', data: { claves: keys } });
      window.dispatchEvent(new Event(PROGRESS_CHANGED));
      finish();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };
  return <aside aria-label="Importar progreso de invitado" className="border-b border-brand-200 bg-brand-50">
    <PageContainer className="flex flex-wrap items-center gap-3 py-3">
      <p className="flex-1 text-sm text-brand-900">Puedes guardar el progreso local en tu cuenta.</p>
      <Button disabled={busy} onClick={() => void upload()}>Importar {keys.length} {keys.length === 1 ? 'ejercicio resuelto' : 'ejercicios resueltos'} de este navegador</Button>
      <Button disabled={busy} variant="ghost" onClick={finish}>Omitir importación</Button>
      {error && <p role="alert" className="basis-full text-sm text-danger-ink">{error}</p>}
    </PageContainer>
  </aside>;
}
