import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useAccount } from '../account/useAccount';
import { loadProgress, PROGRESS_CHANGED } from '../account/progress';
import { PATH_ORDER } from '../logic/path';
import { useReducedMotion } from '../hooks/useMotion';
import { GateBody } from './CircuitDiagram';
import { LinkButton } from './ui';

const PHRASES = ['su tabla de verdad.', 'el mapa de Karnaugh.', 'su versión con NAND.', 'el circuito completo.'];

const TRACES = [
  'M-20 90 H180 L240 150 H420 L460 110 H700',
  'M-20 260 H90 L150 320 H360 V430 H560',
  'M1220 70 H1010 L950 130 H820 V240 H690',
  'M1220 360 H1080 L1020 420 H860 L800 480 H620',
  'M-20 520 H250 L310 470 H470',
  'M1220 540 H940 L900 580 H740',
];

const FLOATING = [
  { type: 'AND', left: '4%', top: '9%', delay: '0s', depth: 18 },
  { type: 'XOR', left: '44%', top: '5%', delay: '-3s', depth: 30 },
  { type: 'NOT', left: '90%', top: '12%', delay: '-6s', depth: 14 },
  { type: 'NOR', left: '7%', top: '80%', delay: '-2s', depth: 26 },
  { type: 'OR', left: '48%', top: '86%', delay: '-5s', depth: 12 },
  { type: 'NAND', left: '89%', top: '78%', delay: '-8s', depth: 22 },
] as const;

/** Escribe y borra las frases. Se detiene si la vista está oculta. */
function useTyping(active: boolean, host: { current: HTMLElement | null }) {
  const [state, setState] = useState({ phrase: 0, length: PHRASES[0].length, erasing: false });
  useEffect(() => {
    if (!active) return;
    const full = PHRASES[state.phrase].length;
    const wait = !state.erasing && state.length === full ? 1800 : state.erasing ? 30 : 60;
    const timer = setTimeout(() => {
      if (!host.current?.getClientRects().length) { setState(s => ({ ...s })); return; }
      setState(s => {
        if (!s.erasing) return s.length < PHRASES[s.phrase].length ? { ...s, length: s.length + 1 } : { ...s, erasing: true };
        return s.length > 0 ? { ...s, length: s.length - 1 } : { phrase: (s.phrase + 1) % PHRASES.length, length: 0, erasing: false };
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [active, state, host]);
  return active ? PHRASES[state.phrase].slice(0, state.length) : PHRASES[0];
}

/** Progreso real de la ruta de ejercicios. */
function ProgressPanel() {
  const { user } = useAccount();
  const [, setTick] = useState(0);
  useEffect(() => {
    const update = () => setTick(t => t + 1);
    window.addEventListener('hashchange', update);
    window.addEventListener(PROGRESS_CHANGED, update);
    return () => { window.removeEventListener('hashchange', update); window.removeEventListener(PROGRESS_CHANGED, update); };
  }, []);
  const solved = loadProgress(user?.id);
  const done = PATH_ORDER.filter(id => solved.includes(id)).length;
  const percent = Math.round((done / PATH_ORDER.length) * 100);
  return (
    <a href="#/ejercicios" className="mt-8 block max-w-sm rounded-card border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-raised">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">Tu ruta de aprendizaje</span>
        <span className="font-mono font-bold text-success-solid">{percent}%</span>
      </span>
      <span className="mt-2 block h-1.5 overflow-hidden rounded bg-layer" aria-hidden="true">
        <span className="block h-full rounded bg-success-solid transition-all duration-700" style={{ width: `${percent}%` }} />
      </span>
      <span className="mt-2 block text-sm text-muted">{done} de {PATH_ORDER.length} ejercicios resueltos. {done ? 'Continuar' : 'Empezar'} →</span>
    </a>
  );
}

export function HomeHero({ demo }: { demo: ReactNode }) {
  const reduced = useReducedMotion();
  const host = useRef<HTMLElement>(null);
  const typed = useTyping(!reduced, host);
  const parallax = (event: PointerEvent<HTMLElement>) => {
    if (reduced || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--px', String((event.clientX - box.left) / box.width - 0.5));
    event.currentTarget.style.setProperty('--py', String((event.clientY - box.top) / box.height - 0.5));
  };

  return (
    <section ref={host} aria-label="Presentación" onPointerMove={parallax}
      className="hero relative isolate overflow-hidden bg-surface text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-glow absolute inset-0" />
        <svg className="hero-traces absolute inset-0 h-full w-full" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" fill="none">
          {TRACES.map((d, i) => (
            <g key={d}>
              <path d={d} stroke="var(--color-brand-300)" strokeOpacity="0.5" strokeWidth="2" />
              <path d={d} pathLength={100} className="hero-pulse" style={{ animationDelay: `${i * -1.3}s` }}
                stroke="var(--color-signal-on)" strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
        </svg>
        <div className="hero-fade absolute inset-x-0 bottom-0 h-40" />
        {FLOATING.map(gate => (
          <div key={gate.type} className="absolute hidden sm:block" style={{ left: gate.left, top: gate.top, translate: `calc(var(--px, 0) * ${gate.depth}px) calc(var(--py, 0) * ${gate.depth}px)` }}>
            <svg width="76" height="40" viewBox="-2 -2 86 44" className="hero-float opacity-70" style={{ animationDelay: gate.delay }}>
              <GateBody type={gate.type} h={40} stroke="var(--color-brand-400)" fill="white" sw={2.5} />
            </svg>
          </div>
        ))}
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
        <div className="min-w-0">
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight lg:text-6xl">
            Aprende lógica digital <span className="hero-accent">construyendo circuitos</span>
          </h1>
          <p className="mt-5 text-lg text-ink-soft">
            Escribe una expresión y mira al instante
            <span className="sr-only"> su tabla de verdad, su mapa de Karnaugh y su circuito.</span>
            <span aria-hidden="true" className="block min-h-7 font-mono font-bold text-brand-600">{typed}<span className="hero-caret">▍</span></span>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="#/editor" size="lg" className="shadow-raised transition hover:-translate-y-0.5">Probar el editor</LinkButton>
            <LinkButton href="#/calculadora" variant="secondary" size="lg" className="transition hover:-translate-y-0.5">Usar la calculadora</LinkButton>
          </div>
          <ProgressPanel />
        </div>
        <div className="flex min-w-0 justify-center md:justify-end">{demo}</div>
      </div>
    </section>
  );
}
