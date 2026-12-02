import type { ReactNode } from 'react';
import { GateBody } from './CircuitDiagram';

/* Vistas previas animadas de las tres herramientas (reemplazan las capturas pequeñas).
   Todo es CSS: la regla global de reducir movimiento las deja quietas. */

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span aria-hidden="true" className="tp block aspect-16/10 overflow-hidden border-b border-line bg-linear-to-br from-brand-50 via-white to-success-bg p-3">
      <span className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        <span className="flex items-center gap-1.5 border-b border-line bg-canvas px-2.5 py-1.5">
          <span className="h-2 w-2 rounded-full bg-danger-line" /><span className="h-2 w-2 rounded-full bg-warn-line" /><span className="h-2 w-2 rounded-full bg-success-line" />
          <span className="ml-2 truncate text-[10px] font-medium text-muted">{title}</span>
        </span>
        <span className="relative block min-h-0 flex-1 p-3">{children}</span>
      </span>
    </span>
  );
}

const ROWS = [['0', '0', '0'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '1']];

function CalculatorPreview() {
  return (
    <Frame title="Calculadora booleana">
      <span className="flex items-center gap-2">
        <span className="flex-1 truncate rounded-md border border-brand-300 bg-canvas px-2 py-1.5 font-mono text-xs font-bold text-ink">
          <span className="tp-type inline-block overflow-hidden whitespace-nowrap align-bottom">Z = A + A'·B  </span>
        </span>
        <span className="rounded-md bg-brand-600 px-2 py-1.5 text-[10px] font-bold text-white">Calcular</span>
      </span>
      <span className="mt-2.5 grid grid-cols-[1fr_auto] gap-3">
        <span className="block overflow-hidden rounded-md border border-line font-mono text-[11px]">
          <span className="grid grid-cols-3 bg-layer py-0.5 text-center font-bold text-ink-soft"><span>A</span><span>B</span><span>Z</span></span>
          {ROWS.map((row, i) => (
            <span key={i} className="tp-row grid grid-cols-3 py-0.5 text-center text-ink" style={{ animationDelay: `${i * 1.5}s` }}>
              {row.map((v, j) => <span key={j} className={j === 2 && v === '1' ? 'font-bold text-success-solid' : ''}>{v}</span>)}
            </span>
          ))}
        </span>
        <span className="grid w-20 grid-cols-2 grid-rows-2 gap-0.5 self-start rounded-md border border-line bg-line p-0.5">
          {[0, 1, 1, 1].map((v, i) => <span key={i} className={`tp-cell grid h-7 place-items-center rounded-sm bg-surface font-mono text-[10px] font-bold ${v ? 'text-success-solid' : 'text-muted'}`} style={{ animationDelay: `${i * 0.5}s` }}>{v}</span>)}
        </span>
      </span>
      <span className="tp-chip absolute bottom-3 right-3 rounded-full bg-success-bg px-2.5 py-1 font-mono text-[11px] font-bold text-success-strong ring-1 ring-success-line">= A + B</span>
    </Frame>
  );
}

function EditorPreview() {
  const gate = (type: 'XOR' | 'AND', y: number) => (
    <g transform={`translate(128 ${y}) scale(1.15)`}><GateBody type={type} h={40} stroke="var(--color-ink-soft)" fill="white" sw={2.4} /></g>
  );
  return (
    <Frame title="Editor de circuitos">
      <svg viewBox="0 0 320 170" className="h-full w-full" fill="none">
        {/* Cables: gris base y verde cuando llevan 1 */}
        {[
          ['M70 38 H100 C112 38 112 36 128 36', 'a'], ['M70 38 C100 38 104 100 128 106', 'a'],
          ['M70 112 H88 C112 112 108 52 128 52', 'b'], ['M70 112 C100 112 108 120 128 122', 'b'],
        ].map(([d, k], i) => <g key={i}><path d={d} stroke="var(--color-line-strong)" strokeWidth="2.5" /><path d={d} stroke="var(--color-signal-on)" strokeWidth="3" className={`tp-wire-${k}`} /></g>)}
        <path d="M184 44 H262" stroke="var(--color-line-strong)" strokeWidth="2.5" /><path d="M184 44 H262" stroke="var(--color-signal-on)" strokeWidth="3" className="tp-wire-s" />
        <path d="M178 114 H262" stroke="var(--color-line-strong)" strokeWidth="2.5" /><path d="M178 114 H262" stroke="var(--color-signal-on)" strokeWidth="3" className="tp-wire-c" />
        {gate('XOR', 28)}{gate('AND', 98)}
        {/* Entradas con interruptor */}
        {[['A', 24, 'a'], ['B', 98, 'b']].map(([name, y, k]) => (
          <g key={name as string} transform={`translate(14 ${y})`}>
            <rect width="56" height="28" rx="7" fill="white" stroke="var(--color-ink-soft)" strokeWidth="2.4" />
            <text x="14" y="20" fontSize="15" fontWeight="800" fill="var(--color-ink)">{name}</text>
            <rect x="30" y="8" width="20" height="12" rx="6" fill="var(--color-line-strong)" className={`tp-track-${k}`} />
            <circle cy="14" r="5.5" fill="white" stroke="var(--color-ink-soft)" strokeWidth="1.5" className={`tp-knob-${k}`} />
          </g>
        ))}
        {/* Lámparas */}
        {[['S', 44, 's'], ['C', 114, 'c']].map(([name, y, k]) => (
          <g key={name as string} transform={`translate(280 ${y})`}>
            <circle r="15" fill="white" stroke="var(--color-ink-soft)" strokeWidth="2.4" />
            <circle r="15" fill="var(--color-success-bg)" stroke="var(--color-signal-on)" strokeWidth="2.4" className={`tp-lamp-${k}`} />
            <text y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--color-ink)">{name}</text>
          </g>
        ))}
      </svg>
    </Frame>
  );
}

const STEPS = ['Compuerta XOR', 'Compuerta NOR', 'Inversor y AND'];

function ExercisesPreview() {
  return (
    <Frame title="Ejercicios">
      <span className="flex items-baseline justify-between text-[11px]"><span className="font-bold text-ink">Tu ruta de aprendizaje</span><span className="font-mono font-bold text-success-solid">¡Vas bien!</span></span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded bg-layer"><span className="tp-bar block h-full rounded bg-success-solid" /></span>
      <span className="mt-3 block space-y-1.5">
        {STEPS.map((name, i) => (
          <span key={name} className="tp-step flex items-center gap-2 rounded-md border border-line bg-canvas px-2 py-1.5 text-[11px] font-semibold text-ink" style={{ animationDelay: `${i * 1.6}s` }}>
            <span className="relative grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 border-line-strong">
              <svg viewBox="0 0 12 12" className="tp-check absolute inset-0 h-full w-full rounded-full bg-success-solid p-0.5" style={{ animationDelay: `${i * 1.6}s` }}><path d="M2.5 6.5 5 9l4.5-5.5" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            {name}<span className="ml-auto font-normal text-muted">Básico</span>
          </span>
        ))}
      </span>
    </Frame>
  );
}

export function ToolPreview({ kind }: { kind: 'calculadora' | 'editor' | 'ejercicios' }) {
  return kind === 'calculadora' ? <CalculatorPreview /> : kind === 'editor' ? <EditorPreview /> : <ExercisesPreview />;
}
