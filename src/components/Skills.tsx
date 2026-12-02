import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { circuitCost, circuitFromExpressions, toUniversal } from '../logic/circuit';
import { useReducedMotion } from '../hooks/useMotion';
import { GateBody } from './CircuitDiagram';

/** Contador que avanza mientras la gráfica está activa. */
function useTick(active: boolean, ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setTick(t => t + 1), ms);
    return () => clearInterval(timer);
  }, [active, ms]);
  return tick;
}

type Demo = { active: boolean };
const box = 'grid place-items-center rounded-lg font-mono text-base font-bold transition-all duration-300';
const bit = (on: boolean) => on ? 'bg-success-soft text-success-strong' : 'bg-layer text-muted';
const OPERATORS: [string, (a: number, b: number) => number][] = [['A AND B', (a, b) => a & b], ['A OR B', (a, b) => a | b], ['A XOR B', (a, b) => a ^ b]];

function TruthDemo({ active }: Demo) {
  const tick = useTick(active, 800);
  const [name, apply] = OPERATORS[Math.floor(tick / 4) % OPERATORS.length];
  const row = tick % 4;
  return <div className="w-full max-w-xs">
    <p className="mb-3 text-center font-mono text-lg font-bold text-brand-700">F = {name}</p>
    <div className="grid grid-cols-3 gap-1.5">
      {['A', 'B', 'F'].map(label => <span key={label} className={box + ' h-9 text-ink'}>{label}</span>)}
      {[0, 1, 2, 3].flatMap(i => [i >> 1, i & 1, apply(i >> 1, i & 1)].map((value, column) =>
        <span key={`${i}-${column}`} className={`${box} h-11 ${bit(value === 1 && (column === 2 || i === row))} ${i === row ? 'scale-105 ring-2 ring-brand-400' : ''}`}>{value}</span>))}
    </div>
  </div>;
}

const MAPS = [
  { cells: [0, 0, 1, 1, 0, 0, 1, 1], result: 'B' },
  { cells: [0, 1, 1, 0, 0, 1, 1, 0], result: 'C' },
  { cells: [0, 0, 0, 0, 1, 1, 1, 1], result: 'A' },
  { cells: [1, 0, 0, 1, 1, 0, 0, 1], result: "C'" },
];

function KarnaughDemo({ active }: Demo) {
  const map = MAPS[useTick(active, 1600) % MAPS.length];
  return <div className="w-full max-w-sm">
    <div className="grid grid-cols-[3rem_repeat(4,1fr)] gap-1.5">
      <span className={box + ' h-9 text-xs text-muted'}>A\BC</span>
      {['00', '01', '11', '10'].map(label => <span key={label} className={box + ' h-9 text-sm text-muted'}>{label}</span>)}
      {[0, 1].flatMap(row => [<span key={'r' + row} className={box + ' text-sm text-muted'}>{row}</span>,
        ...map.cells.slice(row * 4, row * 4 + 4).map((value, i) => <span key={`${row}-${i}`} className={`${box} h-16 ${bit(value === 1)} ${value ? 'scale-105 ring-2 ring-success-solid' : ''}`}>{value}</span>)])}
    </div>
    <p className="mt-4 text-center font-mono text-xl font-bold text-ink">F = <span key={map.result} className="reveal-in inline-block text-brand-700">{map.result}</span></p>
  </div>;
}

const nand = (a: number, b: number) => 1 - (a & b);

function Line({ d, on }: { d: string; on: number }) {
  return <path d={d} fill="none" stroke={on ? 'var(--color-signal-on)' : 'var(--color-line-focus)'} strokeWidth={on ? 4 : 3} className="transition-all duration-300" />;
}

function Nand({ x, y, on }: { x: number; y: number; on: number }) {
  return <g transform={`translate(${x} ${y})`}><GateBody type="NAND" h={40} stroke="var(--color-brand-600)" fill={on ? 'var(--color-success-soft)' : 'white'} sw={3} /></g>;
}

function NandDemo({ active }: Demo) {
  const tick = useTick(active, 900);
  const kind = (['NOT', 'AND', 'OR'] as const)[Math.floor(tick / 4) % 3];
  const a = (tick % 4) >> 1, b = tick % 2;
  const input = kind === 'NOT' ? tick % 2 : a;
  const first = nand(a, b), notA = nand(a, a), notB = nand(b, b);
  const out = kind === 'NOT' ? nand(input, input) : kind === 'AND' ? nand(first, first) : nand(notA, notB);
  return <div className="w-full max-w-md text-center">
    <p className="mb-2 font-mono text-lg font-bold text-brand-700">{kind} hecho solo con NAND</p>
    <svg viewBox="0 0 360 160" className="w-full" aria-hidden="true">
      {kind === 'NOT' && <>
        <Line d="M40 80 H110 V70 H140 M110 80 V90 H140" on={input} />
        <Nand x={140} y={60} on={out} /><Line d="M220 80 H320" on={out} />
      </>}
      {kind === 'AND' && <>
        <Line d="M40 50 H70 V70 H90" on={a} /><Line d="M40 110 H70 V90 H90" on={b} />
        <Nand x={90} y={60} on={first} /><Line d="M170 80 H190 V70 H210 M190 80 V90 H210" on={first} />
        <Nand x={210} y={60} on={out} /><Line d="M290 80 H320" on={out} />
      </>}
      {kind === 'OR' && <>
        <Line d="M40 35 H65 V25 H90 M65 35 V45 H90" on={a} /><Line d="M40 125 H65 V115 H90 M65 125 V135 H90" on={b} />
        <Nand x={90} y={15} on={notA} /><Nand x={90} y={105} on={notB} />
        <Line d="M170 35 H190 V70 H210" on={notA} /><Line d="M170 125 H190 V90 H210" on={notB} />
        <Nand x={210} y={60} on={out} /><Line d="M290 80 H320" on={out} />
      </>}
      {(kind === 'NOT' ? [[80, input, 'A']] : [[kind === 'OR' ? 35 : 50, a, 'A'], [kind === 'OR' ? 125 : 110, b, 'B']]).map(([y, value, label]) =>
        <text key={label} x="34" y={Number(y) + 6} textAnchor="end" fontSize="17" fontWeight="700" fill="var(--color-ink)">{label}={value}</text>)}
      <text x="326" y="86" fontSize="20" fontWeight="800" fill="var(--color-ink)">{out}</text>
    </svg>
  </div>;
}

const CIRCUITS = ['S = A^B', 'M = A*B + A*C + B*C', "Z = B + T'*S*(P+M)"];

function CostDemo({ active }: Demo) {
  const data = useMemo(() => CIRCUITS.map(expression => {
    const base = circuitFromExpressions(expression);
    return { expression, normal: circuitCost(base), universal: circuitCost(toUniversal(base, 'NAND')) };
  }), []);
  const item = data[useTick(active, 2200) % data.length];
  const max = Math.max(...data.flatMap(d => [d.normal.gateInputs, d.universal.gateInputs]));
  return <div className="w-full max-w-sm">
    <p className="mb-3 break-words text-center font-mono font-bold text-brand-700">{item.expression}</p>
    <div className="grid grid-cols-3 gap-4">
      {([['Compuertas', 'gates'], ['Entradas', 'gateInputs'], ['Chips', 'chips']] as const).map(([label, key]) => <div key={key} className="text-center">
        <div className="flex h-36 items-end justify-center gap-2 border-b-2 border-line">
          {[item.normal[key], item.universal[key]].map((value, i) => <div key={i} className="flex h-full w-8 flex-col justify-end">
            <span className="font-mono text-sm font-bold text-ink">{value}</span>
            <span className={`rounded-t transition-all duration-700 ${i ? 'bg-success-solid' : 'bg-brand-500'}`} style={{ height: `${value / max * 80}%` }} />
          </div>)}
        </div>
        <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
      </div>)}
    </div>
    <p className="mt-3 flex justify-center gap-4 text-xs text-ink-soft"><span><i className="mr-1 inline-block h-3 w-3 rounded bg-brand-500" />Original</span><span><i className="mr-1 inline-block h-3 w-3 rounded bg-success-solid" />Solo NAND</span></p>
  </div>;
}

const SLIDES: { title: string; text: string; demo: (props: Demo) => ReactNode }[] = [
  { title: 'Tablas de verdad', text: 'Todas las combinaciones de entradas y su salida, generadas al instante.', demo: TruthDemo },
  { title: 'Mapas de Karnaugh', text: 'Las celdas vecinas se agrupan y la expresión se reduce.', demo: KarnaughDemo },
  { title: 'Compuertas universales', text: 'Cualquier circuito se puede reconstruir solo con NAND o solo con NOR.', demo: NandDemo },
  { title: 'Costo de un circuito', text: 'Compara compuertas, entradas y circuitos integrados estimados.', demo: CostDemo },
];
const SLIDE_MS = 9600;

/** Carrusel que avanza solo. Se detiene con el cursor o el foco encima y fuera de pantalla. */
export function Skills() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [reduced]);
  const running = visible && !held && !reduced;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex(i => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [running, index]);

  const card = (slide: typeof SLIDES[number], i: number, active: boolean) => {
    const Visual = slide.demo;
    return <div className="grid h-full items-center gap-6 rounded-3xl border border-line bg-surface p-6 shadow-card md:grid-cols-2 md:p-10">
      <div>
        <p className="font-mono text-sm font-bold text-brand-600">0{i + 1} / 0{SLIDES.length}</p>
        <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">{slide.title}</h3>
        <p className="mt-3 text-ink-soft">{slide.text}</p>
      </div>
      <div className="grid min-h-72 min-w-0 place-items-center"><Visual active={active} /></div>
    </div>;
  };
  if (reduced) return <ul className="space-y-4">{SLIDES.map((slide, i) => <li key={slide.title}>{card(slide, i, false)}</li>)}</ul>;

  return <div ref={host} role="group" aria-roledescription="carrusel" aria-label="Capacidades de LogicLab"
    onPointerEnter={e => { if (e.pointerType === 'mouse') setHeld(true); }} onPointerLeave={() => setHeld(false)}
    onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
    <div className="overflow-hidden">
      <div className="flex transition-transform duration-700 ease-in-out" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SLIDES.map((slide, i) => <div key={slide.title} className="w-full shrink-0 px-1 py-2" inert={i !== index}>{card(slide, i, visible && i === index)}</div>)}
      </div>
    </div>
    <div className="mt-3 flex justify-center gap-1">
      {SLIDES.map((slide, i) => <button key={slide.title} type="button" aria-label={`Ver: ${slide.title}`} aria-current={i === index} onClick={() => setIndex(i)} className="grid h-11 min-w-11 place-items-center">
        <span className={`block h-2 overflow-hidden rounded-full transition-all duration-300 ${i === index ? 'w-12 bg-brand-200' : 'w-2 bg-line-strong'}`}>
          {i === index && <span key={`${index}-${running}`} className="slide-progress block h-full bg-brand-600" style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? 'running' : 'paused' }} />}
        </span>
      </button>)}
    </div>
  </div>;
}
