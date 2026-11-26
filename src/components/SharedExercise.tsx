import { useEffect, useState } from 'react';
import { api, ApiFailure, errorMessage } from '../account/client';
import { useAccount } from '../account/useAccount';
import { rememberSharedLink } from '../account/links';
import type { ExerciseRecord } from '../shared/exercise-definition';
import { ExercisePractice } from './ExercisesView';
import { LinkButton, PageContainer, PageHeader } from './ui';

type Detail = { record?: ExerciseRecord; error?: string };

export default function SharedExercise({ code }: { code: string }) {
  const { user, status, refresh } = useAccount();
  const [detail, setDetail] = useState<Detail>({});
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setDetail({});
    void api<ExerciseRecord>('/ejercicios/' + encodeURIComponent(code), { signal: controller.signal })
      .then(record => { if (!controller.signal.aborted) setDetail({ record }); })
      .catch(failure => {
        if (controller.signal.aborted) return;
        const revoked = failure instanceof ApiFailure && (failure.status === 404 || failure.status === 400);
        setDetail({ error: revoked ? 'Este ejercicio no está disponible. El enlace puede haber caducado o haber sido revocado.' : errorMessage(failure) });
      });
    return () => controller.abort();
  }, [code, user?.id]);
  useEffect(() => {
    if (user && detail.record?.codigoCompartir === code) {
      rememberSharedLink(user.id, { code, title: detail.record.ejercicio.title });
    }
  }, [code, detail.record, user]);

  return <main>
    <PageContainer className="space-y-4 py-6">
      <PageHeader title="Ejercicio por enlace" />
      {detail.error ? <><p role="alert">{detail.error}</p><LinkButton href="#/ejercicios" variant="secondary">Volver a Ejercicios</LinkButton></> :
        detail.record ? <>
          <ExercisePractice key={code + ':' + detail.record.version} exercise={detail.record.ejercicio}
            onAnswer={status === 'ready' && user ? async attempt => {
              try {
                await api('/ejercicios/' + encodeURIComponent(code) + '/intentos', { method: 'POST', data: attempt });
                setNotice('Intento guardado en tu cuenta.');
              } catch (failure) {
                setNotice('El intento se comprobó en este navegador. ' + errorMessage(failure));
                if (failure instanceof ApiFailure && failure.status === 401) void refresh();
              }
            } : undefined} />
          {notice && <p role="status">{notice}</p>}
        </> : <p role="status">Cargando ejercicio…</p>}
    </PageContainer>
  </main>;
}
