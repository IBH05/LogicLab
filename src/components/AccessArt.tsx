import { GateBody } from './CircuitDiagram';

const PATHS = ['M20 70 H120 L160 110 H215', 'M20 190 H120 L160 150 H215', 'M300 130 H400'];

/** Panel ilustrado del acceso: un circuito claro por el que corre la señal. */
export function AccessArt() {
  return <div className="access-art hidden flex-col justify-between gap-6 border-r border-line p-10 lg:flex">
    <svg viewBox="0 0 440 260" className="w-full" fill="none" aria-hidden="true">
      {PATHS.map((d, i) => <g key={d}>
        <path d={d} stroke="var(--color-brand-200)" strokeWidth="6" strokeLinecap="round" />
        <path d={d} pathLength={100} className="flow" style={{ animationDelay: `${i === 2 ? 0.9 : 0}s` }} stroke="var(--color-success-solid)" strokeWidth="4" strokeLinecap="round" />
      </g>)}
      <g transform="translate(212 95)"><GateBody type="AND" h={70} stroke="var(--color-brand-600)" fill="white" sw={3} /></g>
      <circle cx="400" cy="130" r="30" className="lamp-breathe" fill="var(--color-success-soft)" stroke="var(--color-success-solid)" strokeWidth="3" />
      <text x="400" y="139" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--color-success-ink)">1</text>
    </svg>
    <div>
      <p className="text-2xl font-extrabold tracking-tight text-ink">Tu práctica, donde estés.</p>
      <ul className="mt-3 space-y-2 text-sm text-ink-soft">
        {['Guarda tu progreso en los ejercicios', 'Conserva tus circuitos', 'Activa tu historial cuando lo quieras'].map(item =>
          <li key={item} className="flex items-center gap-2"><span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-success-soft text-xs font-bold text-success-ink">✓</span>{item}</li>)}
      </ul>
    </div>
  </div>;
}
