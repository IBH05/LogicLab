import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useMotion';
import { CalculatorIcon, GateIcon, TargetIcon } from './Icons';
import { Reveal } from './Reveal';
import { Skills } from './Skills';
import { EXERCISES } from '../logic/exercises';
import type { Bit } from '../logic/boolean';
import { analyzeOutput, circuitFromExpressions, simulate } from '../logic/circuit';
import { CircuitDiagram } from './CircuitDiagram';
import { HomeHero } from './HomeHero';
import { BitStory } from './BitStory';
import { Accordion, Badge, Button, Card, CardLink, LinkButton, Section } from './ui';

type Preset = { id: string; label: string; expr: string; caption: string };
const PRESETS: Preset[] = [
  { id: 'sumador', label: 'Medio sumador', expr: 'S = A^B; C = A*B', caption: 'Suma dos bits: S es la suma y C el acarreo.' },
  { id: 'mayoria', label: 'Mayoría de 3', expr: 'M = A*B + A*C + B*C', caption: 'M vale 1 cuando al menos dos entradas valen 1.' },
];

/** Demostración con un circuito real: el mismo modelo y simulador que usa el editor. */
function CircuitDemo({ onOpenInEditor }: { onOpenInEditor?: (expr: string) => void }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const preset = PRESETS.find(p => p.id === presetId)!;
  const circuit = useMemo(() => circuitFromExpressions(preset.expr), [preset]);
  const [on, setOn] = useState<Record<string, Bit>>({});
  const [lastPreset, setLastPreset] = useState(presetId);
  if (lastPreset !== presetId) { setLastPreset(presetId); setOn({}); }
  const reduced = useReducedMotion();
  const [auto, setAuto] = useState(true);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!auto || reduced) return;
    const ids = circuit.nodes.filter(n => n.type === 'INPUT').sort((a, b) => a.label.localeCompare(b.label)).map(n => n.id);
    let step = 0;
    const timer = setInterval(() => {
      if (!host.current?.getClientRects().length) return;
      step = (step + 1) % (2 ** ids.length);
      setOn(Object.fromEntries(ids.map((id, i) => [id, ((step >> (ids.length - 1 - i)) & 1) as Bit])));
    }, 1600);
    return () => clearInterval(timer);
  }, [auto, reduced, circuit]);

  const inputs = useMemo(() => circuit.nodes.filter(n => n.type === 'INPUT').sort((a, b) => (a.label < b.label ? -1 : 1)), [circuit]);
  const outputs = useMemo(() => circuit.nodes.filter(n => n.type === 'OUTPUT').sort((a, b) => (a.label < b.label ? -1 : 1)), [circuit]);
  // Una tabla por salida (todas comparten las mismas entradas en estos ejemplos).
  const analyses = useMemo(() => outputs.map(o => analyzeOutput(circuit, o.id, { simplify: false })!), [circuit, outputs]);
  const values = useMemo(() => simulate(circuit, on), [circuit, on]);
  const activeRow = analyses[0].rows.findIndex(r => inputs.every(i => (on[i.id] ?? 0) === r.env[i.label]));
  const summary = `${inputs.map(i => `${i.label}=${on[i.id] ?? 0}`).join(', ')}: ${outputs.map(o => `${o.label}=${values.get(o.id) ?? '?'}`).join(', ')}`;

  return (
    <div ref={host} onPointerDown={() => setAuto(false)} onKeyDown={() => setAuto(false)} className="bg-white text-ink rounded-2xl p-5 shadow-raised w-full max-w-xl" aria-label="Demostración con un circuito real">
      <div role="group" aria-label="Circuito de ejemplo" className="flex flex-wrap gap-1 mb-3">
        {PRESETS.map(p => (
          <button key={p.id} aria-pressed={presetId === p.id} onClick={() => setPresetId(p.id)}
            className={`px-3 py-1.5 rounded-control text-sm font-semibold border ${presetId === p.id ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-slate-300 hover:bg-slate-50'}`}>{p.label}</button>
        ))}
      </div>
      <p className="text-sm text-ink-soft mb-2">{preset.caption} <span className="text-muted">Haz clic en las entradas para encenderlas.</span></p>
      <CircuitDiagram circuit={circuit} inputValues={on} label={`Circuito: ${preset.label}`} className="w-full h-auto bg-canvas rounded-control border border-line"
        onToggleInput={id => setOn(v => ({ ...v, [id]: v[id] ? 0 : 1 }))} />
      <p aria-live={auto ? 'off' : 'polite'} className="sr-only">{summary}</p>
      <table className="mt-3 w-full text-center text-sm font-mono border border-line">
        <caption className="sr-only">Tabla de verdad de {preset.label}</caption>
        <thead className="bg-slate-100"><tr>
          {inputs.map(i => <th scope="col" key={i.id}>{i.label}</th>)}
          {outputs.map(o => <th scope="col" key={o.id} className="bg-brand-50 text-brand-800">{o.label}</th>)}
        </tr></thead>
        <tbody>{analyses[0].rows.map((row, ri) => (
          <tr key={ri} aria-current={ri === activeRow ? 'true' : undefined} className={ri === activeRow ? 'bg-amber-200 font-bold' : ''}>
            {inputs.map(i => <td key={i.id}>{row.env[i.label]}</td>)}
            {analyses.map((a, ai) => <td key={ai}>{a.rows[ri].result}</td>)}
          </tr>
        ))}</tbody>
      </table>
      {onOpenInEditor && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" onClick={() => onOpenInEditor(preset.expr)}>Abrir este circuito en el editor →</Button>
        </div>
      )}
    </div>
  );
}

const MODULES = [
  { href: '#/calculadora', icon: CalculatorIcon, title: 'Calculadora booleana', img: 'calculadora',
    text: 'Escribe una expresión y obtén su tabla de verdad, la simplificación paso a paso, las formas canónicas, NAND/NOR y el mapa de Karnaugh.' },
  { href: '#/editor', icon: GateIcon, title: 'Editor de circuitos', img: 'editor',
    text: 'Arrastra compuertas, cablea y enciende interruptores. Mira la tabla, los caminos y el costo en chips mientras construyes.' },
  { href: '#/ejercicios', icon: TargetIcon, title: 'Ejercicios', img: 'ejercicios',
    text: `${EXERCISES.length} problemas de electrónica digital con verificación automática, pistas y un generador aleatorio.` },
];

const PATH = [
  { n: 1, title: 'Explora', text: 'Juega con el circuito del inicio y entiende cómo cambia la salida.' },
  { n: 2, title: 'Calcula', text: 'Pasa una expresión por la calculadora y revisa cada paso de su simplificación.' },
  { n: 3, title: 'Construye', text: 'Dibuja el circuito, conviértelo a solo NAND y compara cuántos chips necesitas.' },
  { n: 4, title: 'Practica', text: 'Resuelve problemas reales y recibe retroalimentación inmediata.' },
];

const FAQ = [
  { id: 'cuenta', question: '¿Necesito crear una cuenta?', answer: <p>No. Todo se calcula en tu navegador y puedes practicar como invitado. La cuenta es opcional y sirve para continuar desde otros navegadores y guardar circuitos.</p> },
  { id: 'progreso', question: '¿Dónde se guarda mi progreso?', answer: <><p>Como invitado, en este navegador (<code>localStorage</code>): los ejercicios resueltos y el último circuito del editor. Si borras los datos del sitio o cambias de equipo, empiezas de cero.</p><p>Con una cuenta, tu progreso y los circuitos que guardes quedan asociados a ella. También puedes exportar un circuito a JSON.</p></> },
  { id: 'limite', question: '¿Cuántas variables admite?', answer: <><p>La calculadora minimiza hasta 20 variables y muestra la tabla hasta 16. Para funciones mayores puedes descargar el CSV. El editor simplifica hasta 16 entradas y el mapa de Karnaugh se muestra de 1 a 5 variables.</p></> },
  { id: 'minimo', question: '¿La simplificación siempre da la expresión mínima?', answer: <p>No siempre. La calculadora busca el mínimo exacto en funciones de hasta 10 variables; con más variables, o si se agota el presupuesto de cálculo, usa un método heurístico. El resultado indica cuál de los dos casos es.</p> },
  { id: 'movil', question: '¿Funciona en el celular?', answer: <p>La página se adapta a pantallas pequeñas, pero no se ha probado en dispositivos físicos. En pantallas táctiles el navegador no permite arrastrar desde la paleta: toca una compuerta para agregarla y luego arrástrala para moverla y cablearla.</p> },
  { id: 'exportar', question: '¿Puedo exportar mis circuitos?', answer: <p>Sí: a imagen SVG o PNG para un reporte, y a JSON para volver a abrirlos después.</p> },
];

export function Home({ onOpenInEditor }: { onOpenInEditor?: (expr: string) => void } = {}) {
  return (
    <div className="text-ink-soft font-sans">
      <HomeHero demo={<CircuitDemo onOpenInEditor={onOpenInEditor} />} />
      <BitStory />

      <main className="max-w-6xl mx-auto px-4 py-12 space-y-16">
        <Section id="h-herr" title="Tres herramientas, un solo flujo" description="Empieza donde prefieras: lo que calculas se puede abrir en el editor, y lo que construyes se puede practicar en los ejercicios.">
          <ul className="grid md:grid-cols-3 gap-4 list-none p-0">
            {MODULES.map(({ href, icon: Icon, title, text, img }, i) => (
              <li key={href}>
                <Reveal delay={i * 180} className="h-full">
                  <CardLink href={href} className="tool-card p-0! overflow-hidden flex flex-col">
                    <span className="block overflow-hidden border-b border-line"><img src={`/capturas/${img}.jpg`} alt="" width={1280} height={720} loading="lazy" className="w-full h-auto bg-canvas" /></span>
                    <span className="block p-5">
                      <Icon className="w-7 h-7 text-brand-600 mb-2" aria-hidden="true" />
                      <span className="block font-semibold text-lg text-ink">{title}</span>
                      <span className="block text-ink-soft mt-1 text-sm">{text}</span>
                      <span className="inline-block mt-3 text-brand-700 font-medium text-sm">Abrir →</span>
                    </span>
                  </CardLink>
                </Reveal>
              </li>
            ))}
          </ul>
        </Section>

        <Reveal><Section id="h-skills" title="¿Qué puedes hacer?" description="Mira las capacidades en acción.">
          <Skills />
        </Section></Reveal>

        <Section id="h-ruta" title="Cómo aprender con LogicLab">
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 list-none p-0">
            {PATH.map(p => (
              <li key={p.n}>
                <Reveal delay={p.n * 120} className="h-full">
                  <Card className="lift relative h-full overflow-hidden">
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-500" style={{ opacity: p.n / 4 }} />
                    <span className="inline-flex w-10 h-10 rounded-full bg-brand-50 text-brand-700 text-lg font-extrabold items-center justify-center mb-3" aria-hidden="true">{p.n}</span>
                    <h3 className="font-semibold text-ink">{p.title}</h3>
                    <p className="text-sm text-ink-soft mt-1">{p.text}</p>
                  </Card>
                </Reveal>
              </li>
            ))}
          </ol>
        </Section>

        <section aria-labelledby="h-para" className="grid md:grid-cols-2 gap-6">
          <Card>
            <h2 id="h-para" className="text-xl font-bold text-ink mb-3">Para quién es</h2>
            <p className="text-sm">Estudiantes de sistemas digitales, electrónica, arquitectura de computadoras, programación y matemáticas discretas, y docentes que quieren una herramienta visual para clase.</p>
          </Card>
          <Card>
            <h2 className="text-xl font-bold text-ink mb-3">Qué incluye</h2>
            <ul className="text-sm space-y-1 list-disc pl-5">
              <li>Operadores AND, OR, XOR y NOT, con teclado virtual</li>
              <li>Simplificación, SOP/POS y mapas de Karnaugh</li>
              <li>Conversión a solo NAND o solo NOR</li>
              <li>Caminos, retardo y costo en chips 74xx</li>
              <li>Exportar a SVG, PNG y JSON</li>
            </ul>
          </Card>
        </section>

        <Section id="h-faq" title="Preguntas frecuentes">
          <Accordion items={FAQ} />
        </Section>

        <Reveal><section aria-labelledby="h-cta" className="cta-bg rounded-3xl border border-line p-8 text-center md:p-14">
          <h2 id="h-cta" aria-label="Construye" className="text-5xl font-extrabold tracking-tight text-ink md:text-8xl">
            {[...'Construye'].map((letter, i) => <span key={i} aria-hidden="true" className="cta-letter" style={{ transitionDelay: `${200 + i * 70}ms` }}>{letter}</span>)}
          </h2>
          <p className="mt-4 text-ink-soft max-w-xl mx-auto">El editor incluye un tutorial guiado (se abre solo la primera vez y después con el botón «Tutorial») que te lleva paso a paso a construir tu primera compuerta.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <LinkButton href="#/editor" size="lg">Ir al editor</LinkButton>
            <LinkButton href="#/ejercicios" variant="secondary" size="lg">Ver los ejercicios <Badge tone="neutral">{EXERCISES.length}</Badge></LinkButton>
          </div>
        </section></Reveal>
      </main>
    </div>
  );
}
