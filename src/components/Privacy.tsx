import { Reveal } from './Reveal';
import { LockIcon, MailIcon, UserIcon } from './Icons';
import { LinkButton, PageContainer } from './ui';

const SUMMARY = [
  'No se venden tus datos ni se comparten con fines comerciales',
  'El historial solo se registra si lo activas',
  'Puedes descargar tus datos o borrar tu cuenta',
];

const SECTIONS = [
  { id: 'datos', icon: UserIcon, title: 'Datos y finalidad', text: 'Si abres una cuenta, LogicLab guarda tu nombre, correo, rol autodeclarado, intentos, progreso y circuitos guardados. El historial de operaciones solo se registra si lo activas. Estos datos permiten iniciar sesión y continuar la práctica desde otros navegadores. LogicLab no vende ni comparte los datos con fines comerciales.',
    tags: ['Nombre', 'Correo', 'Rol', 'Intentos', 'Progreso', 'Circuitos'] },
  { id: 'correo', icon: MailIcon, title: 'Correo y acceso', text: 'El correo no se verifica. Otra persona podría registrar una dirección ajena. Conserva tu contraseña para poder volver a entrar.' },
  { id: 'control', icon: LockIcon, title: 'Tus datos y tus ejercicios', text: 'Puedes descargar tus datos o borrar tu cuenta desde Mi cuenta. Al borrar la cuenta se retiran tus ejercicios compartidos y se eliminan tu historial, circuitos, progreso e intentos. Conservarás el control de los datos de invitado almacenados en tu navegador.' },
];

export default function Privacy() {
  return <main className="access-bg">
    <PageContainer className="py-10 md:py-14">
      <div className="mx-auto max-w-4xl">
        <header className="reveal-in text-center">
          <span aria-hidden="true" className="privacy-shield mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-brand-600 text-white shadow-raised"><LockIcon className="h-10 w-10" /></span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-ink md:text-5xl">Aviso de privacidad</h1>
          <p className="mt-3 inline-block rounded-full border border-warn-line bg-warn-bg px-4 py-1.5 text-sm font-semibold text-warn-ink">Borrador pendiente de revisión por la institución.</p>
        </header>

        <ul aria-label="En resumen" className="mt-8 grid gap-3 md:grid-cols-3">
          {SUMMARY.map((item, i) => <li key={item}><Reveal delay={i * 130} className="h-full">
            <div className="flex h-full items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-success-soft font-bold text-success-ink">✓</span>
              <p className="text-sm font-semibold text-ink">{item}</p>
            </div>
          </Reveal></li>)}
        </ul>

        <div className="privacy-line relative mt-10 space-y-5">
          {SECTIONS.map(({ id, icon: Icon, title, text, tags }) => <Reveal key={id}>
            <section aria-labelledby={'priv-' + id} className="relative flex gap-4 rounded-3xl border border-line bg-surface p-5 shadow-card md:p-7">
              <span aria-hidden="true" className="hidden h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700 sm:grid"><Icon className="h-7 w-7" /></span>
              <div className="min-w-0">
                <h2 id={'priv-' + id} className="text-xl font-bold text-ink">{title}</h2>
                <p className="mt-2 leading-7 text-ink-soft">{text}</p>
                {tags && <ul aria-label="Datos de la cuenta" className="mt-4 flex flex-wrap gap-2">{tags.map(tag => <li key={tag} className="rounded-full bg-layer px-3 py-1 text-xs font-semibold text-ink-soft">{tag}</li>)}</ul>}
              </div>
            </section>
          </Reveal>)}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <LinkButton href="#/cuenta">Ir a Mi cuenta</LinkButton>
          <LinkButton href="#/" variant="secondary">Volver al inicio</LinkButton>
        </div>
      </div>
    </PageContainer>
  </main>;
}
