import { PageContainer, PageHeader } from './ui';

export default function Privacy() {
  return <main>
    <PageContainer className="py-8">
      <PageHeader title="Aviso de privacidad" description="Borrador pendiente de revisión por la institución." />
      <div className="max-w-2xl space-y-5 rounded-xl border border-line bg-surface p-5">
        <section><h2 className="font-semibold text-ink">Datos y finalidad</h2>
          <p>Si abres una cuenta, LogicLab guarda tu nombre, correo, rol autodeclarado, intentos, progreso y circuitos guardados. El historial de operaciones solo se registra si lo activas. Estos datos permiten iniciar sesión y continuar la práctica desde otros navegadores. LogicLab no vende ni comparte los datos con fines comerciales.</p>
        </section>
        <section><h2 className="font-semibold text-ink">Correo y acceso</h2>
          <p>El correo no se verifica. Otra persona podría registrar una dirección ajena. Conserva tu contraseña para poder volver a entrar.</p>
        </section>
        <section><h2 className="font-semibold text-ink">Tus datos y tus ejercicios</h2>
          <p>Puedes descargar tus datos o borrar tu cuenta desde Mi cuenta. Al borrar la cuenta se retiran tus ejercicios compartidos y se eliminan tu historial, circuitos, progreso e intentos. Conservarás el control de los datos de invitado almacenados en tu navegador.</p>
        </section>
      </div>
    </PageContainer>
  </main>;
}
