import { lazy, Suspense, useEffect, useState, type MouseEvent } from 'react';
import { CalculatorIcon, GateIcon, HomeIcon, TargetIcon } from './components/Icons';
import { AccountProvider, useAccount } from './account/useAccount';
import { GuestImport } from './components/GuestImport';
import { Home } from './components/Home';
import { SiteFooter, SiteHeader, type NavItem } from './components/SiteChrome';
import { PageContainer, PageHeader, PageSkeleton } from './components/ui';
import { circuitFromExpressions, type Circuit } from './logic/circuit';

const App = lazy(() => import('./App'));
const CircuitEditor = lazy(() => import('./components/CircuitEditor').then(module => ({ default: module.CircuitEditor })));
const ExercisesView = lazy(() => import('./components/ExercisesView').then(module => ({ default: module.ExercisesView })));
const ExerciseAuthor = lazy(() => import('./components/ExerciseAuthor'));
import { ConfirmHost } from './components/ConfirmDialog';
const SharedExercise = lazy(() => import('./components/SharedExercise'));
const AccessView = lazy(() => import('./components/AccessView'));
const AccountView = lazy(() => import('./components/AccountView'));
const Privacy = lazy(() => import('./components/Privacy'));

type View = 'home' | 'calc' | 'editor' | 'exercises' | 'privacy' | 'owner' | 'shared' | 'account' | 'access';
const ROUTES: Record<string, View> = {
  '': 'home', '/': 'home', '/calculadora': 'calc', '/editor': 'editor', '/ejercicios': 'exercises',
  '/privacidad': 'privacy', '/mis-ejercicios': 'owner', '/cuenta': 'account', '/acceso': 'access',
};
const NAV: NavItem[] = [
  { id: 'home', label: 'Inicio', href: '#/', icon: HomeIcon },
  { id: 'calc', label: 'Calculadora', href: '#/calculadora', icon: CalculatorIcon },
  { id: 'editor', label: 'Editor de circuitos', href: '#/editor', icon: GateIcon },
  { id: 'exercises', label: 'Ejercicios', href: '#/ejercicios', icon: TargetIcon },
];
const fromHash = (hash: string): View => {
  const path = hash.replace(/^#/, '');
  return /^\/e\/[^/]+$/.test(path) ? 'shared' : ROUTES[path] ?? 'home';
};

export default function Shell() {
  return <AccountProvider><Views /></AccountProvider>;
}

function Views() {
  const { user } = useAccount();
  const [hash, setHash] = useState(() => window.location.hash);
  const view = fromHash(hash);
  useEffect(() => {
    const names: Record<View, string> = {
      home: 'Inicio', calc: 'Calculadora booleana', editor: 'Editor de circuitos', exercises: 'Ejercicios',
      privacy: 'Privacidad', owner: 'Mis ejercicios', shared: 'Ejercicio compartido', account: 'Mi cuenta', access: 'Acceso',
    };
    document.title = `${names[view]} | LogicLab`;
  }, [view]);
  // Las herramientas visitadas conservan sus datos y el estado de deshacer.
  const [visited, setVisited] = useState<Set<View>>(() => new Set([view]));
  const [seed, setSeed] = useState<Circuit | undefined>();
  const [editorKey, setEditorKey] = useState(0);

  const show = (next: string) => {
    setHash(next);
    const destination = fromHash(next);
    setVisited(previous => previous.has(destination) ? previous : new Set(previous).add(destination));
    window.scrollTo(0, 0);
  };
  const go = (id: string) => {
    const next = NAV.find(item => item.id === id)?.href;
    if (next) { window.location.hash = next; show(next); }
  };

  useEffect(() => {
    const onHash = () => show(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openCircuit = (circuit: Circuit) => {
    setSeed(circuit);
    setEditorKey(value => value + 1);
    go('editor');
  };

  const openInEditor = (expression: string) => {
    try {
      openCircuit(circuitFromExpressions(expression));
    } catch { /* La calculadora ya validó la expresión. */ }
  };

  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const main = [...document.querySelectorAll('main')].find(item => !item.closest('[hidden]'));
    if (main) {
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start' });
    }
  };

  return <div className="flex min-h-screen flex-col bg-canvas font-sans text-ink-soft">
    <a href="#contenido" onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-50 focus:min-h-11 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3 focus:text-brand-900">
      Saltar al contenido
    </a>
    <SiteHeader items={NAV} current={view} onNavigate={go} />
    <ConfirmHost />
    {user && <GuestImport key={user.id} userId={user.id} />}
    <div className="flex-1">
      {visited.has('home') && <div hidden={view !== 'home'}><Home onOpenInEditor={openInEditor} /></div>}
      {visited.has('calc') && <div hidden={view !== 'calc'}><Suspense fallback={<PageSkeleton />}><App onOpenInEditor={openInEditor} /></Suspense></div>}
      {visited.has('editor') && <div hidden={view !== 'editor'}><main>
        <PageContainer wide className="space-y-4 py-6">
          <PageHeader title="Editor de circuitos lógicos" description="Agrega compuertas, conéctalas y observa la tabla de verdad, la expresión, los caminos y el costo en vivo." />
          <Suspense fallback={<PageSkeleton embedded />}><CircuitEditor key={editorKey} initial={seed} /></Suspense>
        </PageContainer>
      </main></div>}
      {visited.has('exercises') && <div hidden={view !== 'exercises'}><main>
        <PageContainer className="space-y-4 py-6">
          <PageHeader title="Ejercicios" description="Problemas de electrónica digital con verificación automática por equivalencia lógica." />
          <Suspense fallback={<PageSkeleton embedded />}><ExercisesView /></Suspense>
        </PageContainer>
      </main></div>}
      <Suspense fallback={<PageSkeleton />}>
        {view === 'owner' && <ExerciseAuthor />}
        {view === 'shared' && <SharedExercise key={hash} code={hash.slice(4)} />}
        {view === 'access' && <AccessView />}
        {view === 'account' && <AccountView onOpenCircuit={openCircuit} />}
        {view === 'privacy' && <Privacy />}
      </Suspense>
    </div>
    <SiteFooter items={NAV} />
  </div>;
}
