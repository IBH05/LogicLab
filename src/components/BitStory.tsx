import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useMotion';
import { drawCurrent, POINTS } from './electricity';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const span = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
const path = (points: number[][]) => 'M' + points.map(point => point.join(' ')).join(' L');

/** Avance de 0 a 1 mientras la sección fija recorre la pantalla. */
function useScrollProgress(active: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const section = ref.current;
      if (!section?.getClientRects().length) return;
      const box = section.getBoundingClientRect();
      const stage = section.firstElementChild as HTMLElement;
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      setProgress(clamp((top - box.top) / Math.max(1, box.height - stage.offsetHeight)));
    };
    const schedule = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [active]);
  return [ref, active ? progress : 1] as const;
}

/** Cable con funda, brillo y la parte energizada. */
function Wire({ points, value }: { points: number[][]; value: number }) {
  const d = path(points);
  const live = { d, pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - value, opacity: value ? 1 : 0 };
  return <g strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="#94a3b8" strokeWidth="14" />
    <path d={d} stroke="#e2e8f0" strokeWidth="9" />
    <path {...live} stroke="#4ade80" strokeWidth="22" opacity={value ? 0.28 : 0} />
    <path {...live} stroke="#16a34a" strokeWidth="9" />
    <path {...live} stroke="#dcfce7" strokeWidth="2.5" />
  </g>;
}

function Switch({ y, name, on }: { y: number; name: string; on: boolean }) {
  return <g transform={`translate(40 ${y})`}>
    <rect x="0" y="-42" width="110" height="84" rx="16" fill="url(#bit-metal)" stroke="#94a3b8" strokeWidth="2" filter="url(#bit-shadow)" />
    <rect x="22" y="-14" width="66" height="28" rx="14" fill={on ? '#16a34a' : '#cbd5e1'} />
    <circle cx={on ? 74 : 36} cy="0" r="19" fill="white" stroke="#64748b" strokeWidth="2" className="bit-knob" />
    <text x="55" y="-54" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f172a">{name} = {on ? 1 : 0}</text>
  </g>;
}

export function BitStory() {
  const reduced = useReducedMotion();
  const [ref, p] = useScrollProgress(!reduced);
  // El scroll acciona los interruptores: primero A, después B.
  const a = p >= 0.1;
  const b = p >= 0.42;
  const flowA = reduced ? 1 : span(p, 0.12, 0.34);
  const flowB = reduced ? 1 : span(p, 0.44, 0.58);
  const chip = flowA === 1 && flowB === 1;
  const output = reduced ? 1 : span(p, 0.62, 0.78);
  const lit = output === 1;

  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ flowA, flowB, output, chip, lit });
  live.current = { flowA, flowB, output, chip, lit };
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (reduced || !element || !context) return;
    let frame = 0;
    let visible = false;
    const loop = (time: number) => {
      const width = element.clientWidth;
      if (width) {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        if (element.width !== Math.round(width * ratio)) { element.width = Math.round(width * ratio); element.height = Math.round(width * ratio * 440 / 900); }
        context.setTransform(element.width / 900, 0, 0, element.width / 900, 0, 0);
        context.clearRect(0, 0, 900, 440);
        drawCurrent(context, time, live.current);
      }
      frame = visible ? requestAnimationFrame(loop) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [reduced]);

  const caption = lit ? '¡Circuito cerrado! Las dos entradas valen 1 y la lámpara enciende.'
    : chip ? 'La compuerta AND recibe dos unos y deja pasar la señal.'
    : b ? 'B se cierra: la segunda señal viaja hacia el chip.'
    : flowA === 1 ? 'Con una sola entrada en 1, la compuerta AND sigue entregando 0.'
    : a ? 'A se cierra: la corriente viaja por el cable.'
    : 'Todo está apagado: ambas entradas valen 0.';

  return (
    <section ref={ref} aria-labelledby="h-bit" className={reduced ? 'bit-bg' : 'bit-bg relative h-[300vh]'}>
      <div className={`flex flex-col items-center justify-center overflow-hidden px-4 text-center ${reduced ? 'py-16' : 'sticky top-16 h-[calc(100svh-4rem)]'}`}>
        <h2 id="h-bit" className="text-3xl font-extrabold tracking-tight text-ink md:text-5xl">Todo empieza con <span className="text-brand-600">un bit.</span></h2>
        <p aria-live="polite" className="mt-3 min-h-14 max-w-xl text-base text-ink-soft md:text-lg">{caption}</p>
        <div className="relative w-full" style={{ maxWidth: 'min(64rem, calc((100svh - 19rem) * 2.045))', minWidth: 'min(100%, 20rem)' }}>
          <svg viewBox="0 0 900 440" className="block w-full" fill="none" role="img" aria-label={`Interruptor A en ${a ? 1 : 0}, interruptor B en ${b ? 1 : 0}, salida de la compuerta AND en ${lit ? 1 : 0}.`}>
            <defs>
              <linearGradient id="bit-metal" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffffff" /><stop offset="1" stopColor="#e2e8f0" /></linearGradient>
              <linearGradient id="bit-chip" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#334155" /><stop offset="1" stopColor="#0f172a" /></linearGradient>
              <radialGradient id="bit-light"><stop stopColor="#fef9c3" /><stop offset="0.35" stopColor="#fde047" stopOpacity="0.75" /><stop offset="1" stopColor="#fde047" stopOpacity="0" /></radialGradient>
              <filter id="bit-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#0f172a" floodOpacity="0.18" /></filter>
            </defs>
            <Wire points={POINTS.a} value={flowA} />
            <Wire points={POINTS.b} value={flowB} />
            <Wire points={POINTS.out} value={output} />
            {/* Chip */}
            {[150, 190, 250, 290].map(y => <g key={y}><rect x="372" y={y - 7} width="24" height="14" rx="3" fill="url(#bit-metal)" stroke="#94a3b8" /><rect x="534" y={y - 7} width="24" height="14" rx="3" fill="url(#bit-metal)" stroke="#94a3b8" /></g>)}
            <rect x="390" y="120" width="150" height="200" rx="18" fill="url(#bit-chip)" stroke={chip ? '#4ade80' : '#475569'} strokeWidth={chip ? 5 : 2} filter="url(#bit-shadow)" />
            <circle cx="465" cy="120" r="13" fill="#f8fafc" opacity="0.9" />
            <path d="M432 185 H462 A35 35 0 0 1 462 255 H432 Z" stroke={chip ? '#4ade80' : '#cbd5e1'} strokeWidth="5" strokeLinejoin="round" />
            <path d="M414 205 H432 M414 235 H432 M497 220 H516" stroke={chip ? '#4ade80' : '#cbd5e1'} strokeWidth="5" strokeLinecap="round" />
            <text x="465" y="290" textAnchor="middle" fontSize="18" fontWeight="700" fill="#cbd5e1" className="font-mono">7408 · AND</text>
            <Switch y={110} name="A" on={a} />
            <Switch y={330} name="B" on={b} />
            {/* Lámpara */}
            <circle cx="760" cy="180" r="150" fill="url(#bit-light)" opacity={lit ? 1 : 0} className="bit-glow" />
            <path d="M760 100 C705 100 678 142 690 185 C698 212 724 222 726 252 H794 C796 222 822 212 830 185 C842 142 815 100 760 100Z"
              fill={lit ? '#fef08a' : '#f8fafc'} fillOpacity={lit ? 0.92 : 0.8} stroke={lit ? '#ca8a04' : '#94a3b8'} strokeWidth="4" />
            <path d="M742 252 V200 L750 170 L757 192 L764 170 L771 192 L778 170 V252" stroke={lit ? '#ea580c' : '#64748b'} strokeWidth={lit ? 5 : 3} strokeLinejoin="round" />
            {[252, 266, 280].map(y => <rect key={y} x="728" y={y} width="64" height="12" rx="5" fill="url(#bit-metal)" stroke="#64748b" strokeWidth="1.5" />)}
            <path d="M742 294 H778 L768 308 H752Z" fill="#475569" />
            <text x="760" y="352" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f172a">Salida = {lit ? 1 : 0}</text>
          </svg>
          {!reduced && <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 aspect-[900/440] w-full" />}
        </div>
        {!reduced && <div className="mt-4 w-full max-w-xs">
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-success-solid" style={{ width: `${Math.min(100, p / 0.78 * 100)}%` }} /></div>
          <p aria-hidden="true" className="mt-2 text-sm text-muted">{lit ? 'Sigue bajando ↓' : 'Desliza para accionar los interruptores ↓'}</p>
        </div>}
      </div>
    </section>
  );
}
