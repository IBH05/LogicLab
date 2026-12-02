import { useCalculatorHistory } from './account/useCalculatorHistory';
import { CalculatorHistory } from './components/CalculatorHistory';
import type { MinimizeInput } from './workers/minimizeProtocol';
import { cubesToQm } from './logic/minimize';
import { AdvancedTruth, parseMinterms } from './components/AdvancedTruth';
import { useMinimize } from './hooks/useMinimize';
import { parseExpression } from './logic/circuit';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Copy, Check, AlertTriangle, BookOpen, Play, Info, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  annotateAstWithValues, calculateExpression, formatSOP, generateAsciiTree, generateDotGraph, getVariables, quineMcCluskey,
  type Ast, type Bit, type CalculationResult,
} from './logic/boolean';
import { KarnaughView } from './components/KarnaughView';
import { PageHeader, buttonClass } from './components/ui';
import { accountControl } from './components/AccessView';

// ==========================================
// 3.5 VISUALIZADOR DE CIRCUITOS (SVG)
// ==========================================

type Layout = { x: number; y: number; layer: number; slots: number; value?: Bit };
type VisualNode = Layout & (
  { type: 'VAR'; name: string } |
  { type: 'NOT'; child: VisualNode } |
  { type: 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'XNOR'; left: VisualNode; right: VisualNode }
);
type Wire = { x1: number; y1: number; x2: number; y2: number; val?: Bit };

const optimizeForVisualization = (node: Ast): VisualNode => {
  const layout = { x: 0, y: 0, layer: 0, slots: 0, value: node.value };
  if (node.type === 'VAR') return { ...layout, type: 'VAR', name: node.name };
  if (node.type === 'NOT') {
    const child = optimizeForVisualization(node.child);
    if (child.type === 'AND') return { ...layout, type: 'NAND', left: child.left, right: child.right };
    if (child.type === 'OR') return { ...layout, type: 'NOR', left: child.left, right: child.right };
    if (child.type === 'XOR') return { ...layout, type: 'XNOR', left: child.left, right: child.right };
    return { ...layout, type: 'NOT', child };
  }
  return { ...layout, type: node.type, left: optimizeForVisualization(node.left), right: optimizeForVisualization(node.right) };
};

const LogicGateNode = ({ node }: { node: VisualNode }) => {
    const { x, y, type, value } = node;
    const hasValue = value !== undefined;

    if (type === 'VAR') {
        return (
            <g transform={`translate(${x - 20}, ${y - 12})`}>
                <rect x="0" y="0" width="40" height="24" rx="12" fill={hasValue ? (value === 1 ? '#dcfce7' : '#fee2e2') : '#fef08a'} stroke={hasValue ? (value === 1 ? '#22c55e' : '#ef4444') : '#eab308'} strokeWidth="2" />
                <text x="20" y="16" textAnchor="middle" fontSize="12" fontWeight="bold" fill={hasValue ? (value === 1 ? '#166534' : '#991b1b') : '#854d0e'}>{node.name}</text>

                {/* Visualización de valor de salida */}
                {hasValue && (
                     <text x="50" y="-2" textAnchor="middle" fontSize="10" fontWeight="bold" fill={value === 1 ? '#15803d' : '#b91c1c'}>{value}</text>
                )}
            </g>
        );
    }

    const gateEnds: Partial<Record<VisualNode['type'], number>> = { AND: 33, NAND: 39, OR: 28, NOR: 34, XOR: 34, XNOR: 40, NOT: 31 };
    const endX = gateEnds[type] || 35;

    // Color del cuerpo de la compuerta basado en la salida
    let gateFill = "white";
    let gateStroke = "currentColor";
    if (hasValue) {
        gateStroke = value === 1 ? '#22c55e' : '#ef4444';
        gateFill = value === 1 ? '#f0fdf4' : '#fef2f2';
    }

    return (
        <g transform={`translate(${x - 20}, ${y - 15})`} className="text-ink">
            {/* Cuerpos de las Compuertas */}
            {type === 'AND' && <path d="M 0,2 L 20,2 A 13,13 0 0 1 20,28 L 0,28 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />}
            {type === 'NAND' && (
                <><path d="M 0,2 L 20,2 A 13,13 0 0 1 20,28 L 0,28 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />
                <circle cx="36" cy="15" r="3" fill={gateFill} stroke={gateStroke} strokeWidth="2" /></>
            )}
            {type === 'OR' && <path d="M 0,2 Q 15,2 28,15 Q 15,28 0,28 Q 8,15 0,2 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />}
            {type === 'NOR' && (
                <><path d="M 0,2 Q 15,2 28,15 Q 15,28 0,28 Q 8,15 0,2 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />
                <circle cx="31" cy="15" r="3" fill={gateFill} stroke={gateStroke} strokeWidth="2" /></>
            )}
            {type === 'XOR' && (
                <><path d="M 0,2 Q 8,15 0,28" fill="none" stroke={gateStroke} strokeWidth="2" />
                <path d="M 6,2 Q 21,2 34,15 Q 21,28 6,28 Q 14,15 6,2 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" /></>
            )}
            {type === 'XNOR' && (
                <><path d="M 0,2 Q 8,15 0,28" fill="none" stroke={gateStroke} strokeWidth="2" />
                <path d="M 6,2 Q 21,2 34,15 Q 21,28 6,28 Q 14,15 6,2 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />
                <circle cx="37" cy="15" r="3" fill={gateFill} stroke={gateStroke} strokeWidth="2" /></>
            )}
            {type === 'NOT' && (
                <><path d="M 0,5 L 25,15 L 0,25 Z" fill={gateFill} stroke={gateStroke} strokeWidth="2" />
                <circle cx="28" cy="15" r="3" fill={gateFill} stroke={gateStroke} strokeWidth="2" /></>
            )}

            {/* Visualización de valor de salida en el pin derecho */}
            {hasValue && (
                <text x={endX + 15} y="10" textAnchor="middle" fontSize="10" fontWeight="bold" fill={value === 1 ? '#15803d' : '#b91c1c'}>{value}</text>
            )}
        </g>
    );
};

const SvgLogicCircuit = ({ ast }: { ast: Ast }) => {
  const visualAst = useMemo(() => optimizeForVisualization(ast), [ast]);

  const { nodes, lines, width, height } = useMemo(() => {
     if (!visualAst) return { nodes: [], lines: [], width: 0, height: 0 };

     const LAYER_WIDTH = 130;
     const SLOT_HEIGHT = 45;

     const computeLayer = (n: VisualNode): number => {
         if (n.type === 'VAR') return n.layer = 0;
         if (n.type === 'NOT') return n.layer = computeLayer(n.child) + 1;
         return n.layer = Math.max(computeLayer(n.left), computeLayer(n.right)) + 1;
     };
     const maxLayer = computeLayer(visualAst);

     const computeSlots = (n: VisualNode): number => {
         if (n.type === 'VAR') return n.slots = 1;
         if (n.type === 'NOT') return n.slots = computeSlots(n.child);
         return n.slots = computeSlots(n.left) + computeSlots(n.right);
     };
     const totalSlots = computeSlots(visualAst);

     const nodesList: VisualNode[] = [];
     const linesList: Wire[] = [];

     const build = (n: VisualNode, yMin: number, yMax: number) => {
         const y = (yMin + yMax) / 2;
         const x = 50 + n.layer * LAYER_WIDTH;
         n.x = x;
         n.y = y;
         nodesList.push(n);

         const gateEnds: Partial<Record<VisualNode['type'], number>> = { AND: 33, NAND: 39, OR: 28, NOR: 34, XOR: 34, XNOR: 40, NOT: 31 };

         if (n.type === 'VAR') {
             // hoja (no children)
         } else if (n.type === 'NOT' || n.type === 'NAND' || n.type === 'NOR' || n.type === 'XNOR') {
             if(n.type === 'NOT') {
                 build(n.child, yMin, yMax);
                 let srcX = n.child.x - 20 + (gateEnds[n.child.type] || 40); // Ajuste dinámico de salida
                 if(n.child.type === 'VAR') srcX = n.child.x + 20;
                 linesList.push({
                     x1: srcX, y1: n.child.y,
                     x2: x - 30, y2: y,
                     val: n.child.value
                 });
             } else {
                 const leftRatio = n.left.slots / n.slots;
                 const yMid = yMin + (yMax - yMin) * leftRatio;
                 build(n.left, yMin, yMid);
                 build(n.right, yMid, yMax);

                 let srcXLeft = n.left.x - 20 + (gateEnds[n.left.type] || 40);
                 if(n.left.type === 'VAR') srcXLeft = n.left.x + 20;
                 linesList.push({ x1: srcXLeft, y1: n.left.y, x2: x - 30, y2: y - 5, val: n.left.value });

                 let srcXRight = n.right.x - 20 + (gateEnds[n.right.type] || 40);
                 if(n.right.type === 'VAR') srcXRight = n.right.x + 20;
                 linesList.push({ x1: srcXRight, y1: n.right.y, x2: x - 30, y2: y + 5, val: n.right.value });
             }
         } else {
             const leftRatio = n.left.slots / n.slots;
             const yMid = yMin + (yMax - yMin) * leftRatio;
             build(n.left, yMin, yMid);
             build(n.right, yMid, yMax);

             let srcXLeft = n.left.x - 20 + (gateEnds[n.left.type] || 40);
             if(n.left.type === 'VAR') srcXLeft = n.left.x + 20;
             linesList.push({ x1: srcXLeft, y1: n.left.y, x2: x - 30, y2: y - 5, val: n.left.value });

             let srcXRight = n.right.x - 20 + (gateEnds[n.right.type] || 40);
             if(n.right.type === 'VAR') srcXRight = n.right.x + 20;
             linesList.push({ x1: srcXRight, y1: n.right.y, x2: x - 30, y2: y + 5, val: n.right.value });
         }
     };

     build(visualAst, 0, totalSlots * SLOT_HEIGHT);

     const finalGateEnd: Partial<Record<VisualNode['type'], number>> = { AND: 33, NAND: 39, OR: 28, NOR: 34, XOR: 34, XNOR: 40, NOT: 31 };
     let srcXFinal = visualAst.x - 20 + (finalGateEnd[visualAst.type] || 40);
     if(visualAst.type === 'VAR') srcXFinal = visualAst.x + 20;

     linesList.push({
         x1: srcXFinal, y1: visualAst.y,
         x2: visualAst.x + 70, y2: visualAst.y,
         val: visualAst.value
     });

     return {
         nodes: nodesList,
         lines: linesList,
         width: (maxLayer + 1.5) * LAYER_WIDTH,
         height: totalSlots * SLOT_HEIGHT
     };
  }, [visualAst]);

  const drawLine = (l: Wire, i: number) => {
      const midX = l.x2 - 15; // Quiebre vertical justo antes de entrar a la compuerta
      const d = `M ${l.x1},${l.y1} L ${midX},${l.y1} L ${midX},${l.y2} L ${l.x2},${l.y2}`;

      // Color condicional para evaluación de propagación
      let strokeColor = "#cbd5e1"; // Color base (gris) si no hay valores
      if (l.val !== undefined) {
          strokeColor = l.val === 1 ? '#22c55e' : '#ef4444'; // Verde para 1, Rojo para 0
      }

      return <path key={i} d={d} fill="none" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />;
  };

  return (
     <div tabIndex={0} role="region" aria-label="Circuito desplazable" className="overflow-auto bg-canvas border border-line rounded-xl shadow-inner p-6 custom-scrollbar relative">
         <svg role="img" aria-label="Circuito lógico de la expresión; descripción equivalente disponible en el árbol ASCII" width={width} height={height} className="min-w-full">
             {lines.map((l, i) => drawLine(l, i))}
             {nodes.map((n, i) => <LogicGateNode key={i} node={n} />)}

             {/* Etiqueta final */}
             <text x={visualAst?.x + 75} y={visualAst?.y + 4} fontSize="12" fontWeight="bold" fill={visualAst?.value === 1 ? '#15803d' : (visualAst?.value === 0 ? '#b91c1c' : '#334155')}>Salida</text>
             {visualAst?.value !== undefined && (
                <rect x={visualAst?.x + 70} y={visualAst?.y - 18} width="20" height="14" rx="4" fill={visualAst.value === 1 ? '#dcfce7' : '#fee2e2'} stroke={visualAst.value === 1 ? '#22c55e' : '#ef4444'} strokeWidth="1" />
             )}
         </svg>
     </div>
  );
};

// ==========================================
// 4. COMPONENTES DE UI
// ==========================================

const copyToClipboard = (text: string, setCopied: (copied: boolean) => void) => {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  } else {
    // Fallback
    let textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('No se pudo copiar', err);
    }
    textArea.remove();
  }
};

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => copyToClipboard(text, setCopied)}
      className="p-1.5 text-muted hover:text-brand-600 hover:bg-brand-50 rounded transition-colors"
      title="Copiar al portapapeles"
    >
      {copied ? <Check size={16} className="text-success-solid" /> : <Copy size={16} />}
    </button>
  );
};

// COMPONENTE PRINCIPAL APP
export default function App({ onOpenInEditor }: { onOpenInEditor?: (expression: string) => void } = {}) {
  const [input, setInput] = useState('');
  const [results, setResults] = useState<CalculationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Expresión de los resultados visibles (el campo puede haberse editado después).
  const [calculated, setCalculated] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(() => {
    try { return localStorage.getItem('logiclab.keyboard') === 'open'; } catch { return false; }
  });
  const toggleKeyboard = () => {
    setShowKeyboard(!showKeyboard);
    try { localStorage.setItem('logiclab.keyboard', showKeyboard ? 'closed' : 'open'); } catch { /* Almacenamiento deshabilitado. */ }
  };
  const [activeTab, setActiveTab] = useState('truth');
  const [showRules, setShowRules] = useState(false);
  const [byMinterms, setByMinterms] = useState(false);
  const [names, setNames] = useState('A,B,C');
  const [terms, setTerms] = useState('Σ m(1,2,5) + d(0,7)');
  const [advanced, setAdvanced] = useState(false);
  const [advancedDiagram, setAdvancedDiagram] = useState(false);
  const [advancedRow, setAdvancedRow] = useState<number | null>(null);
  const [source, setSource] = useState<{ ast: Ast; text: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const job = useMinimize();
  const history = useCalculatorHistory();
  const busy = job.status === 'running' || job.status === 'cancelling';

  // Nuevo estado para la evaluación en tiempo real del diagrama
  const [selectedEvaluationIndex, setSelectedEvaluationIndex] = useState(-1);
  const [annotatedAst, setAnnotatedAst] = useState<Ast | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const ejemplos = [
    { label: "Suma de productos", expr: "D = Pwr * (H + R) * B" },
    { label: "De Morgan", expr: "Rpluma = (S * P)' + A * C'" },
    { label: "Término redundante", expr: "F = (A+B)*(A'+C) + B*C" },
    { label: "XOR de 3 variables", expr: "Out = A ^ B ^ C" },
    { label: "Para convertir a NAND", expr: "F = A + B*C" }
  ];

  const handleKeyClick = (key: string) => {
    if (key === 'CLR') {
      setInput('');
      inputRef.current?.focus();
      return;
    }

    const currentInput = input;
    const start = inputRef.current?.selectionStart ?? currentInput.length;
    const end = inputRef.current?.selectionEnd ?? currentInput.length;

    if (key === 'DEL') {
      if (start === end && start > 0) {
        const newValue = currentInput.slice(0, start - 1) + currentInput.slice(end);
        setInput(newValue);
        setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.selectionStart = inputRef.current.selectionEnd = start - 1;
            inputRef.current.focus();
          }
        }, 0);
      } else if (start !== end) {
        const newValue = currentInput.slice(0, start) + currentInput.slice(end);
        setInput(newValue);
        setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.selectionStart = inputRef.current.selectionEnd = start;
            inputRef.current.focus();
          }
        }, 0);
      }
      return;
    }

    const charToInsert = key === 'SPACE' ? ' ' : key;
    const newValue = currentInput.slice(0, start) + charToInsert + currentInput.slice(end);
    setInput(newValue);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.selectionStart = inputRef.current.selectionEnd = start + charToInsert.length;
        inputRef.current.focus();
      }
    }, 0);
  };

  const runAdvanced = (request: MinimizeInput, label: string) => {
    setAdvanced(true);
    setRevision(value => value + 1);
    const owner = history.owner;
    void job.run(request).then(data => {
      if (!data || !owner) return;
      const { terms } = data.result;
      const summary = terms.length <= 100 ? formatSOP(cubesToQm(terms, data.spec.vars.length), data.spec.vars) : terms.length + ' términos verificados';
      history.record(label, summary, owner);
    });
  };

  const handleCalculate = () => {
    if (busy) return;
    setError(null);
    setAdvanced(false);
    setAdvancedDiagram(false);
    setAdvancedRow(null);
    setSource(null);
    setResults(null);
    setSelectedEvaluationIndex(-1); // Reset evaluación interactiva
    if (!byMinterms && !input.trim()) {
      setError("Por favor ingresa una expresión booleana.");
      return;
    }

    try {
      if (byMinterms) {
        const spec = parseMinterms(names, terms);
        runAdvanced({ spec }, terms);
        return;
      }
      const astInput = parseExpression(input);
      const vars = [...getVariables(astInput)].sort();
      if (vars.length > 20) throw new Error('La calculadora admite hasta 20 variables.');
      if (vars.length > 7) {
        setSource({ ast: astInput, text: input });
        runAdvanced({ ast: astInput, vars, includeComplement: vars.length <= 12 }, input);
        return;
      }
      const result = calculateExpression(input, {});
      setResults(result);
      setCalculated(input);
      if (result.isValidated) history.record(input, result.sop);
      const ast = result.ast;
      setAnnotatedAst(ast); // Ast base sin evaluar
      setActiveTab('truth');

    } catch (err) {
      setError((err instanceof Error ? err.message : '') || "Error al procesar la expresión.");
    }
  };

  // Efecto para actualizar el AST con los valores propagados al cambiar de fila
  useEffect(() => {
      if (results && results.table) {
          if (selectedEvaluationIndex >= 0 && selectedEvaluationIndex < results.table.length) {
              const env = results.table[selectedEvaluationIndex].env;
              const newAst = annotateAstWithValues(results.ast, env);
              setAnnotatedAst(newAst);
          } else {
              setAnnotatedAst(results.ast); // Reset a AST sin evaluar
          }
      }
  }, [selectedEvaluationIndex, results]);

  const tabs = [
    { id: 'truth', label: 'Tabla de Verdad' },
    { id: 'simp', label: 'Simplificación' },
    { id: 'canon', label: 'Formas Canónicas' },
    { id: 'karnaugh', label: 'Mapa de Karnaugh' },
    { id: 'gates', label: 'NAND / NOR' },
    { id: 'diagram', label: 'Diagrama Lógico' }
  ];
  const karnaughQm = useMemo(
    () => (results && !results.isTooBig ? quineMcCluskey(results.minterms, results.variables.length) : undefined),
    [results],
  );

  return (
    <div className="bg-canvas font-sans text-ink">

      <div className="max-w-7xl mx-auto px-4 pt-6">
        <PageHeader
          title="Calculadora booleana"
          description="Escribe una expresión y obtén su tabla de verdad, simplificación, formas canónicas, NAND/NOR, mapa de Karnaugh y diagrama."
          actions={
            <button
              aria-label="Leyes y Reglas"
              aria-expanded={showRules}
              onClick={() => setShowRules(!showRules)}
              className={buttonClass('secondary')}
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Leyes y Reglas</span>
            </button>
          }
        />
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 flex flex-col md:flex-row gap-6 items-start">

        {/* SIDEBAR REGLAS (Condicional) */}
        {showRules && (
          <aside className="w-full lg:w-96 md:w-80 shrink-0 bg-surface rounded-xl shadow-sm border border-line p-5 overflow-y-auto max-h-[80vh]">
            <h2 className="font-semibold text-lg border-b border-layer pb-2 mb-4 flex items-center">
               <Info className="w-4 h-4 mr-2 text-brand-500" /> Chuleta de Álgebra
            </h2>

            {/* NUEVA TABLA COMPARATIVA DE SÍMBOLOS */}
            <SymbolTable />

            <div className="space-y-4 text-sm text-muted">
              <RuleGroup title="Básicas" rules={[
                { n: "Identidad", e: "A+0=A, A*1=A" },
                { n: "Dominación", e: "A+1=1, A*0=0" },
                { n: "Idempotencia", e: "A+A=A, A*A=A" },
                { n: "Complemento", e: "A+A'=1, A*A'=0" },
                { n: "Doble negación", e: "(A')'=A" }
              ]} />
              <RuleGroup title="Propiedades" rules={[
                { n: "Conmutativa", e: "A+B = B+A" },
                { n: "Asociativa", e: "A+(B+C) = (A+B)+C" },
                { n: "Distributiva", e: "A*(B+C) = AB+AC" }
              ]} />
              <RuleGroup title="Teoremas avanzados" rules={[
                { n: "Absorción", e: "A+A*B = A\nA*(A+B) = A" },
                { n: "De Morgan", e: "(A+B)' = A'*B'\n(A*B)' = A'+B'" },
                { n: "Reducción", e: "A*B + A*B' = A\n(A+B)*(A+B') = A" },
                { n: "Consenso", e: "A*B + A'*C + B*C = A*B + A'*C" }
              ]} />
            </div>
            <div className="mt-6 p-3 bg-brand-50 text-brand-800 rounded-lg text-xs">
              <strong>Sintaxis soportada:</strong><br/>
              AND: <code>*</code>, <code>·</code>, <code>AND</code><br/>
              OR: <code>+</code>, <code>OR</code><br/>
              NOT: <code>'</code> (postfijo), <code>!</code> (prefijo)<br/>
              XOR: <code>^</code>
            </div>
          </aside>
        )}

        {/* CONTENIDO PRINCIPAL */}
        <div className="flex-1 min-w-0 w-full space-y-6">

          {/* CAJA DE ENTRADA */}
          <div className="bg-surface rounded-xl shadow-sm border border-line p-6">
            <button type="button" aria-pressed={byMinterms} disabled={busy} className={buttonClass('secondary', 'md', 'mb-4')} onClick={() => { setByMinterms(value => !value); setError(null); setAdvanced(false); }}>
              {byMinterms ? 'Usar expresión booleana' : 'Definir por minterms o tabla editable'}
            </button>
            {byMinterms ? <div className="space-y-3">
              <label className="block">Variables (separadas por comas) <input className={accountControl} value={names} onChange={e => setNames(e.target.value)} /></label>
              <label className="block">Minterms y condiciones X <input className={accountControl} value={terms} onChange={e => setTerms(e.target.value)} /></label>
              <button type="button" disabled={busy} className={buttonClass('primary')} onClick={handleCalculate}>Calcular</button>
            </div> : <>
            <label htmlFor="expression" className="block text-sm font-medium text-ink-soft mb-2">
              Expresión Booleana
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="expression"
                aria-describedby="syntax-help"
                aria-invalid={Boolean(error)}
                maxLength={2000}
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCalculate()}
                placeholder="Ej. A * (B + C') ^ D"
                className="flex-1 min-w-0 px-4 py-3 bg-canvas border border-line-strong rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-mono text-lg transition-shadow"
              />
              <button
                onClick={handleCalculate}
                className={buttonClass('primary', 'lg')}
              >
                <Play className="w-4 h-4 fill-current" />
                Calcular
              </button>
            </div>

            <p id="syntax-help" className="mt-2 text-sm text-muted">Usa * para AND, + para OR, ^ para XOR y ! o ' para NOT. BC es una variable; escribe B*C para multiplicar. Se admiten 0 y 1.</p>
            {/* TECLADO EN PANTALLA */}
            <button type="button" aria-expanded={showKeyboard} aria-controls="keyboard" onClick={toggleKeyboard} className={buttonClass('ghost', 'md', 'mt-2')}>
              {showKeyboard ? 'Ocultar teclado' : 'Mostrar teclado'}
            </button>
            <div id="keyboard" hidden={!showKeyboard} className="mt-2 p-4 bg-canvas border border-line rounded-xl shadow-inner">
              <div className="flex flex-col gap-3">
                {/* Variables */}
                <div className="flex flex-wrap justify-center gap-2">
                  {['A', 'B', 'C', 'D', 'P', 'Q', 'R', 'S', 'X', 'Y', 'Z'].map(v => (
                    <button key={v} onClick={() => handleKeyClick(v)} className="w-10 h-10 rounded-lg bg-surface border border-line-strong shadow-sm text-ink-soft font-bold font-mono hover:bg-layer hover:text-brand-600 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 active:scale-95">
                      {v}
                    </button>
                  ))}
                </div>
                {/* Operadores */}
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    { k: '(', l: '(' }, { k: ')', l: ')' },
                    { k: '=', l: '=' },
                    { k: '+', l: '+ OR' }, { k: '*', l: '* AND' },
                    { k: "'", l: "' NOT" }, { k: '^', l: '^ XOR' }
                  ].map(op => (
                    <button key={op.k} onClick={() => handleKeyClick(op.k)} className="px-3 h-10 rounded-lg bg-brand-50 border border-brand-200 shadow-sm text-brand-700 font-bold font-mono hover:bg-brand-100 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 active:scale-95">
                      {op.l}
                    </button>
                  ))}
                </div>
                {/* Acciones */}
                <div className="flex flex-wrap justify-center gap-2">
                  <button onClick={() => handleKeyClick('CLR')} className="px-4 h-10 rounded-lg bg-danger-bg border border-danger-line shadow-sm text-danger-ink font-bold hover:bg-danger-soft transition-colors focus:outline-none focus:ring-2 focus:ring-danger-accent active:scale-95">
                    CLR
                  </button>
                  <button onClick={() => handleKeyClick('SPACE')} className="w-32 h-10 rounded-lg bg-surface border border-line-strong shadow-sm text-muted font-bold hover:bg-layer transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 active:scale-95">
                    Espacio
                  </button>
                  <button onClick={() => handleKeyClick('DEL')} className="px-4 h-10 rounded-lg bg-line border border-line-strong shadow-sm text-ink-soft font-bold hover:bg-line-strong transition-colors focus:outline-none focus:ring-2 focus:ring-signal-off active:scale-95">
                    DEL
                  </button>
                </div>
              </div>
            </div>

            </>}
            {(error || (advanced && job.error)) && (
              <div role="alert" className="mt-3 text-danger-ink flex items-center text-sm bg-danger-bg p-2 rounded-md">
                <AlertTriangle className="w-4 h-4 mr-2 shrink-0" /> {error || job.error}
              </div>
            )}

            {!byMinterms && <div className="mt-4 flex flex-wrap gap-2 items-center">
              <span className="text-xs text-muted uppercase font-semibold">Ejemplos:</span>
              {ejemplos.map((ej, idx) => (
                <button
                  key={idx}
                  onClick={() => { setInput(ej.expr); setError(null); }}
                  className="text-xs px-2.5 py-1 bg-layer hover:bg-line text-ink-soft rounded transition-colors border border-line"
                >
                  {ej.label}
                </button>
              ))}
            </div>}
          </div>

          {advanced && busy && <div className="flex flex-wrap items-center gap-3" role="status">
            <label>{job.progress.stage} <progress max={100} value={job.progress.pct} /></label>
            <button type="button" className={buttonClass('secondary')} onClick={job.cancel} disabled={job.status === 'cancelling'}>Cancelar</button>
          </div>}
          {advanced && job.status === 'cancelled' && <p role="status">Cálculo cancelado.</p>}
          {advanced && job.result && <AdvancedTruth key={revision} spec={job.result.spec} initialTable={job.result.table} result={job.result.result} complement={job.result.complement}
            onEvaluate={source ? row => { setAdvancedRow(row); setAdvancedDiagram(true); } : undefined}
            editable={byMinterms && job.result.spec.vars.length <= 16} onChange={spec => {
              setTerms('Σ m(' + spec.on.join(',') + ') + d(' + spec.dc.join(',') + ')');
              runAdvanced({ spec }, 'Tabla editada (' + spec.vars.join(', ') + ')');
            }} />}
          {advanced && job.result && source && <section className="space-y-3 rounded-card border border-line bg-surface p-4" aria-label="Diagrama de la expresión">
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-expanded={advancedDiagram} className={buttonClass('secondary')} onClick={() => setAdvancedDiagram(value => !value)}>Diagrama lógico</button>
              {onOpenInEditor && <button type="button" className={buttonClass('secondary')} onClick={() => onOpenInEditor(source.text)}>Abrir en el editor de circuitos</button>}
            </div>
            {advancedDiagram && <>
              {advancedRow !== null && <p>Fila {advancedRow} · Salida {job.result.table[advancedRow]}</p>}
              <SvgLogicCircuit ast={advancedRow === null ? source.ast : annotateAstWithValues(source.ast,
                Object.fromEntries(job.result.spec.vars.map((name, index, names) => [name, (advancedRow >>> (names.length - index - 1)) & 1])))} />
              <ResultCard title="Árbol lógico (ASCII)" content={generateAsciiTree(source.ast)} mono />
              <ResultCard title="Código Graphviz DOT" content={generateDotGraph(source.ast)} mono />
            </>}
          </section>}
          <CalculatorHistory history={history} />
          {/* ÁREA DE RESULTADOS */}
          {results && (
            <div className="bg-surface rounded-xl shadow-sm border border-line overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">

              {/* TABS HEADER */}
              <div className="flex overflow-x-auto border-b border-line bg-canvas hide-scrollbar">
                {tabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 whitespace-nowrap px-5 py-3.5 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? 'border-brand-600 text-brand-700 bg-surface'
                        : 'border-transparent text-muted hover:text-ink-soft hover:bg-layer'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                {onOpenInEditor && (
                  <button
                    onClick={() => onOpenInEditor(calculated)}
                    className="ml-auto shrink-0 whitespace-nowrap my-1.5 mr-3 px-3 py-1.5 text-sm font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700"
                  >
                    Abrir en el editor de circuitos
                  </button>
                )}
              </div>

              {/* TABS CONTENT */}
              <div className="p-6">

                {/* VISTA: TABLA DE VERDAD */}
                {activeTab === 'truth' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4 text-sm mb-4">
                      <span className="px-3 py-1 bg-brand-50 text-brand-700 rounded-full border border-brand-100 font-medium">
                        Variables ({results.variables.length}): {results.variables.join(', ')}
                      </span>
                      {results.isTooBig && (
                        <span className="text-warn-ink flex items-center bg-warn-bg px-3 py-1 rounded-full border border-warn-soft">
                           <AlertTriangle className="w-4 h-4 mr-1" /> Omitiendo tabla completa por rendimiento ({">"}12 vars).
                        </span>
                      )}
                    </div>

                    {!results.isTooBig && (
                      <div className="overflow-x-auto border border-line rounded-lg max-h-[60vh] overflow-y-auto custom-scrollbar">
                        <table className="min-w-full divide-y divide-line text-sm text-center">
                          <thead className="bg-layer sticky top-0 z-10 shadow-sm">
                            <tr>
                              <th className="px-4 py-3 font-semibold text-muted w-16">Índice</th>
                              {results.variables.map(v => (
                                <th key={v} className="px-4 py-3 font-semibold text-brand-900 border-l border-line bg-brand-50/50">{v}</th>
                              ))}
                              <th className="px-4 py-3 font-bold text-ink border-l border-line w-24">Salida (F)</th>
                              <th className="px-4 py-3 font-semibold text-muted border-l border-line">Acción</th>
                            </tr>
                          </thead>
                          <tbody className="bg-surface divide-y divide-layer">
                            {results.table.map((row, idx) => (
                              <tr key={idx} className={`${row.result === 1 ? 'bg-success-bg/30' : 'hover:bg-canvas'} ${selectedEvaluationIndex === idx ? 'ring-2 ring-brand-400 inset-0 relative z-0 bg-brand-50' : ''}`}>
                                <td className="px-4 py-2 text-muted font-mono text-xs">{idx}</td>
                                {results.variables.map(v => (
                                  <td key={v} className="px-4 py-2 text-muted font-mono border-l border-layer">
                                    {row.env[v]}
                                  </td>
                                ))}
                                <td className={`px-4 py-2 font-bold font-mono border-l border-layer ${row.result === 1 ? 'text-success-ink' : 'text-muted'}`}>
                                  {row.result}
                                </td>
                                <td className="px-4 py-2 border-l border-layer">
                                  <button
                                      onClick={() => {
                                          setSelectedEvaluationIndex(idx);
                                          setActiveTab('diagram');
                                      }}
                                      className="text-xs px-2 py-1 bg-brand-100 text-brand-700 hover:bg-brand-200 rounded transition-colors"
                                  >
                                      Evaluar en Circuito
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* VISTA: SIMPLIFICACIÓN */}
                {activeTab === 'simp' && (
                  <div className="space-y-6">
                    {!results.isTooBig ? (
                      <div className="grid md:grid-cols-2 gap-6">
                        <ResultCard
                          title="Suma de Productos Simplificada (SOP)"
                          badge="Quine-McCluskey"
                          content={results.sop}
                        />
                        <ResultCard
                          title="Producto de Sumas Simplificado (POS)"
                          badge="Quine-McCluskey"
                          content={results.pos}
                        />
                      </div>
                    ) : (
                      <div className="p-4 bg-warn-bg text-warn-ink rounded-lg border border-warn-line">
                        La simplificación exacta no está disponible para más de 12 variables.
                      </div>
                    )}

                    <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-5" aria-labelledby="procedure-title">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 id="procedure-title" className="text-lg font-semibold text-ink">Procedimiento paso a paso</h3>
                          <p className="mt-1 text-sm text-muted">El procedimiento paso a paso documenta cada transformación aplicada y la ley booleana que la justifica.</p>
                        </div>
                        {results.stepsValidated && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-success-line bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-ink">
                            <CheckCircle2 className="h-4 w-4" /> Equivalencia verificada
                          </span>
                        )}
                      </div>

                      {!results.isTooBig ? (
                        <ol className="mt-5 space-y-4">
                          {results.steps.map(step => (
                            <li key={step.index} className="rounded-lg border border-line bg-surface p-4 shadow-sm">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700">Paso {step.index}</span>
                                <span className="text-sm font-semibold text-ink">Ley: {step.law}</span>
                                {step.changed ? (
                                  <span className="text-xs text-muted">Transformación aplicada</span>
                                ) : (
                                  <span className="text-xs text-muted">Sin cambios necesarios</span>
                                )}
                              </div>

                              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                                <div>
                                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Antes</span>
                                  <code className="mt-1 block break-words rounded border border-line bg-canvas p-2 font-mono text-sm text-ink">{step.before}</code>
                                </div>
                                <ArrowRight className="hidden h-5 w-5 text-brand-500 md:block" aria-hidden="true" />
                                <div>
                                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Después</span>
                                  <code className="mt-1 block break-words rounded border border-brand-200 bg-brand-50 p-2 font-mono text-sm text-brand-800">{step.after}</code>
                                </div>
                              </div>

                              <p className="mt-3 text-sm leading-6 text-ink-soft"><strong>Explicación:</strong> {step.explanation}</p>
                              <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-success-ink">
                                <Check className="h-4 w-4" /> La equivalencia con la función original fue comprobada en toda la tabla de verdad.
                              </p>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="mt-4 rounded-lg border border-warn-line bg-warn-bg p-3 text-sm text-warn-ink">No hay procedimiento disponible porque la simplificación exacta está limitada a 12 variables.</p>
                      )}
                    </div>

                    <p className="text-sm text-muted">{results.isExact ? 'Mínimo exacto' : 'Heurístico: no garantiza el mínimo'}</p>
                    {results.isValidated && (
                       <div className="flex items-center text-sm text-success-ink bg-success-bg p-3 rounded-lg border border-success-line">
                         <Check className="w-5 h-5 mr-2" />
                         <strong>Validación Interna:</strong> La expresión simplificada es matemáticamente idéntica a la original para todas las combinaciones posibles.
                       </div>
                    )}
                  </div>
                )}

                {/* VISTA: FORMAS CANÓNICAS */}
                {activeTab === 'canon' && (
                  <div className="space-y-6">
                    <ResultCard
                      title="Minterms Σm"
                      subtitle="Suma Canónica de Productos"
                      content={results.canSOP}
                      mono
                    />
                    <ResultCard
                      title="Maxterms ΠM"
                      subtitle="Producto Canónico de Sumas"
                      content={results.canPOS}
                      mono
                    />
                  </div>
                )}

                {/* VISTA: NAND / NOR */}
                {activeTab === 'gates' && (
                  <div className="space-y-6">
                     <p className="text-sm text-muted mb-2">Representación algebraica usando un solo tipo de compuerta universal (derivado de las formas simplificadas).</p>
                     <ResultCard
                      title="Solo NAND"
                      content={results.nandOnly}
                      mono
                    />
                    <ResultCard
                      title="Solo NOR"
                      content={results.norOnly}
                      mono
                    />
                  </div>
                )}

                {/* VISTA: MAPA DE KARNAUGH */}
                {activeTab === 'karnaugh' && (
                  results.isTooBig
                    ? <p className="text-sm text-muted">Hay demasiadas variables para el mapa.</p>
                    : <KarnaughView vars={results.variables} minterms={results.minterms} qm={karnaughQm} />
                )}

                {/* VISTA: DIAGRAMA */}
                {activeTab === 'diagram' && (
                  <div className="space-y-6">

                    {/* Controles de Evaluación de Señal */}
                    {!results.isTooBig && (
                        <div className="bg-layer p-3 rounded-lg border border-line flex flex-col sm:flex-row items-center gap-4 justify-between">
                            <div className="text-sm text-ink-soft">
                                <strong>Evaluación de propagación:</strong>{' '}
                                {selectedEvaluationIndex >= 0 ? (
                                    <span className="text-brand-600 font-mono">
                                        Fila {selectedEvaluationIndex} (Salida: {results.table[selectedEvaluationIndex].result})
                                    </span>
                                ) : (
                                    <span className="text-muted italic">Ninguna (Circuito estático)</span>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <select
                                    aria-label="Combinación para evaluar el circuito"
                                    className="text-sm border-line-strong rounded focus:ring-brand-500 focus:border-brand-500"
                                    value={selectedEvaluationIndex}
                                    onChange={(e) => setSelectedEvaluationIndex(Number(e.target.value))}
                                >
                                    <option value="-1">-- Seleccionar combinación --</option>
                                    {results.table.map((row, idx) => (
                                        <option key={idx} value={idx}>
                                            Fila {idx}: {results.variables.map(v => `${v}=${row.env[v]}`).join(', ')}
                                        </option>
                                    ))}
                                </select>
                                {selectedEvaluationIndex >= 0 && (
                                    <button
                                        onClick={() => setSelectedEvaluationIndex(-1)}
                                        className="text-xs px-2 py-1 text-muted hover:text-ink bg-surface border border-line-strong rounded"
                                    >
                                        Limpiar
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex justify-between items-end">
                          <div>
                            <h3 className="text-sm font-semibold text-ink-soft">Circuito Lógico (Visual)</h3>
                            <p className="text-xs text-muted">Esquema generado automáticamente. {selectedEvaluationIndex >= 0 && "Mostrando flujo de señales lógicas."}</p>
                          </div>
                      </div>

                      {/* Pasamos el AST anotado si hay evaluación en curso */}
                      <SvgLogicCircuit ast={annotatedAst || results.ast} />

                      {selectedEvaluationIndex >= 0 && (
                          <div className="flex gap-4 mt-2 text-xs">
                              <span className="flex items-center"><span className="w-3 h-3 bg-success-soft border border-success-solid rounded-full inline-block mr-1"></span> Valor 1 Lógico</span>
                              <span className="flex items-center"><span className="w-3 h-3 bg-danger-soft border border-danger-accent rounded-full inline-block mr-1"></span> Valor 0 Lógico</span>
                          </div>
                      )}
                    </div>

                    <div className="grid lg:grid-cols-2 gap-6 pt-4 border-t border-line">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <h3 className="text-sm font-semibold text-ink-soft">Árbol Lógico (ASCII)</h3>
                          <CopyButton text={generateAsciiTree(annotatedAst || results.ast)} />
                        </div>
                        <pre tabIndex={0} className="p-4 bg-ink text-success-accent font-mono text-xs rounded-lg overflow-x-auto border border-ink-soft shadow-inner">
                          {generateAsciiTree(annotatedAst || results.ast)}
                        </pre>
                      </div>

                      <div className="space-y-2">
                         <div className="flex justify-between items-center">
                          <h3 className="text-sm font-semibold text-ink-soft">Código Graphviz DOT</h3>
                          <CopyButton text={generateDotGraph(annotatedAst || results.ast)} />
                        </div>
                        <p className="text-xs text-muted mb-1">Copia este texto y pégalo en visores como <a href="https://dreampuf.github.io/GraphvizOnline/" target="_blank" rel="noreferrer" className="text-brand-600 underline">Graphviz Online</a>.</p>
                        <pre tabIndex={0} className="p-4 bg-canvas text-ink font-mono text-xs rounded-lg overflow-x-auto border border-line">
                          {generateDotGraph(annotatedAst || results.ast)}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}

        </div>
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f5f9; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}} />
    </div>
  );
}

// Subcomponentes UI

const SymbolTable = () => (
  <div className="mb-6">
    <h4 className="font-semibold text-ink mb-2">Tabla Comparativa de Símbolos</h4>
    <div className="overflow-x-auto rounded-lg border border-line custom-scrollbar">
      <table className="w-full text-left text-xs">
        <thead className="bg-canvas text-muted">
          <tr>
            <th className="px-2 py-1.5 border-b border-line font-semibold whitespace-nowrap">Aritmético</th>
            <th className="px-2 py-1.5 border-b border-line font-semibold">Lógico</th>
            <th className="px-2 py-1.5 border-b border-line font-semibold">Booleano</th>
            <th className="px-2 py-1.5 border-b border-line font-semibold">Resultado Clave</th>
          </tr>
        </thead>
        <tbody className="text-muted bg-surface divide-y divide-layer">
          <tr>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap text-center">× o ·</td>
            <td className="px-2 py-1.5">AND <span className="text-[10px] text-muted block">(Conjunción)</span></td>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap">A · B <br/>o A ∧ B</td>
            <td className="px-2 py-1.5">1 · 1 = 1 <span className="text-[10px] text-muted block">(Solo si ambos son 1)</span></td>
          </tr>
          <tr>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap text-center">+</td>
            <td className="px-2 py-1.5">OR <span className="text-[10px] text-muted block">(Disyunción)</span></td>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap">A + B <br/>o A ∨ B</td>
            <td className="px-2 py-1.5">1 + 0 = 1 <span className="text-[10px] text-muted block">(Si hay al menos un 1)</span></td>
          </tr>
          <tr>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap text-center">-</td>
            <td className="px-2 py-1.5">NOT <span className="text-[10px] text-muted block">(Negación)</span></td>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap">Ā o ¬A</td>
            <td className="px-2 py-1.5">Invierten el valor <span className="text-[10px] text-muted block">(1 → 0)</span></td>
          </tr>
          <tr>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap text-center">/</td>
            <td className="px-2 py-1.5 text-muted">No existe</td>
            <td className="px-2 py-1.5 font-mono text-muted">N/A</td>
            <td className="px-2 py-1.5 text-muted">No se pueden dividir valores lógicos</td>
          </tr>
          <tr>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap text-center">⊕</td>
            <td className="px-2 py-1.5">XOR <span className="text-[10px] text-muted block">(O Exclusivo)</span></td>
            <td className="px-2 py-1.5 font-mono whitespace-nowrap">A ⊕ B</td>
            <td className="px-2 py-1.5">1 ⊕ 1 = 0 <span className="text-[10px] text-muted block">(Solo si son diferentes)</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
);

const ResultCard = ({ title, subtitle, badge, content, mono = false }: { title: string; subtitle?: string; badge?: string; content: string; mono?: boolean }) => (
  <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm flex flex-col h-full">
    <div className="bg-canvas px-4 py-3 border-b border-line flex justify-between items-center">
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      <div className="flex items-center space-x-3">
        {badge && <span className="text-[10px] uppercase font-bold tracking-wider text-brand-600 bg-brand-100 px-2 py-0.5 rounded">{badge}</span>}
        <CopyButton text={content} />
      </div>
    </div>
    <div className={`p-5 flex-1 break-all ${mono ? 'font-mono text-sm' : 'font-semibold text-lg'} text-ink-soft bg-surface`}>
      {content}
    </div>
  </div>
);

const RuleGroup = ({ title, rules }: { title: string; rules: { n: string; e: string }[] }) => (
  <div>
    <h4 className="font-semibold text-ink mb-1">{title}</h4>
    <ul className="space-y-1.5 border-l-2 border-line pl-3">
      {rules.map((r, i) => (
        <li key={i}>
          <span className="text-xs text-muted block">{r.n}</span>
          <code className="text-xs font-mono text-brand-700 bg-brand-50 px-1 py-0.5 rounded block mt-0.5 whitespace-pre-wrap">{r.e}</code>
        </li>
      ))}
    </ul>
  </div>
);
