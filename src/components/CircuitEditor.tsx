import { useMinimize } from '../hooks/useMinimize';
import { cubesToAst } from '../logic/minimize';
import { getVariables, type Ast, type Bit } from '../logic/boolean';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Eraser, Info, LayoutGrid, Lightbulb, Redo2, Trash2, Undo2, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import {
  GATE_TYPES, WORKER_SIMPLIFY_LIMIT, autoLayout, canConnect, circuitFromExpressions, circuitIssues, connect, driverMap, emptyCircuit, isGate, isValidLabel,
  makeNode, parseCircuit, pinCount, pruneWires, removeNode, serializeCircuit, simulate, toUniversal, toAst, coneInputs, circuitFromAsts, parseCircuitExpressions,
  type CNode, type Circuit, type GateType,
} from '../logic/circuit';
import { CircuitAnalysis } from './CircuitAnalysis';
import { GATE_W, GateBody, IO_W, inPin, ioColor, outPin, size, wirePath } from './CircuitDiagram';
import { CircuitLibrary } from './CircuitLibrary';
import { confirmAction } from './ConfirmDialog';
import { buttonClass } from './ui';
import { TUTORIAL_STEPS } from '../logic/tutorial';

// ───────────────────────── Geometría y símbolos ─────────────────────────

const NAMES: Record<GateType, string> = {
  INPUT: 'Entrada', OUTPUT: 'Salida', NOT: 'NOT', AND: 'AND', OR: 'OR', NAND: 'NAND', NOR: 'NOR', XOR: 'XOR', XNOR: 'XNOR',
};
const nodeName = (node: CNode) => node.type === 'INPUT' || node.type === 'OUTPUT' ? NAMES[node.type] + ' ' + node.label : node.type;
const HELP: Record<GateType, string> = {
  INPUT: 'Interruptor', OUTPUT: 'LED', NOT: 'Inversor', AND: 'Y', OR: 'O', NAND: 'NO-Y', NOR: 'NO-O', XOR: 'O exclusiva', XNOR: 'Coincidencia',
};

type PaletteDrag = { type: GateType; pointer: number; x: number; y: number; moved: boolean };
type WireTarget = { node: CNode; pin: number };
type KeyboardWire = { from: CNode; targets: WireTarget[]; position: number };

type Pending = { from: string; x: number; y: number; sx: number; sy: number; dragging: boolean };

const STORAGE_KEY = 'logiclab.circuit.v1';
export const TUTORIAL_KEY = 'logiclab.tutorial.v1';
const EXAMPLES: { label: string; expr: string }[] = [
  { label: 'Alarma del laboratorio', expr: "Z = B + T'*S*(P+M)" },
  { label: 'Medio sumador', expr: 'S = A^B; C = A*B' },
  { label: 'Mayoría de 3', expr: 'M = A*B + A*C + B*C' },
  { label: 'Multiplexor 2:1', expr: "Y = S'*A + S*B" },
];

export type CircuitEditorProps = {
  /** Circuito inicial (si no se da, se recupera el último guardado en el navegador). */
  initial?: Circuit;
  /** Clave de autoguardado; sin clave no se guarda. */
  storageKey?: string | null;
  /** Compuertas permitidas en la paleta (por defecto todas). */
  allowedGates?: GateType[];
  /** Impide añadir, borrar o renombrar entradas y salidas (ejercicios). */
  lockIO?: boolean;
  showAnalysis?: boolean;
  showBuilder?: boolean;
  onChange?: (circuit: Circuit) => void;
  height?: number;
};

export function CircuitEditor({ initial, storageKey = STORAGE_KEY, allowedGates = GATE_TYPES, lockIO = false, showAnalysis = true, showBuilder = true, onChange, height = 460 }: CircuitEditorProps) {
  const [hist, setHist] = useState<{ past: Circuit[]; present: Circuit; future: Circuit[] }>(() => {
    let present = initial ?? emptyCircuit();
    if (!initial && storageKey) {
      try { const raw = localStorage.getItem(storageKey); if (raw) present = parseCircuit(raw); } catch { /* sin almacenamiento */ }
    }
    return { past: [], present, future: [] };
  });
  const circuit = hist.present;
  const [inputValues, setInputValues] = useState<Record<string, Bit>>({});
  const [selected, setSelected] = useState<{ kind: 'node' | 'wire'; id: string } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [highlight, setHighlight] = useState<string[] | null>(null);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<{ text: string; kind: 'ok' | 'error' }>();
  const say = (text: string, kind: 'ok' | 'error' = 'ok') => setStatus({ text, kind });
  const minimizeJob = useMinimize();
  const latestCircuit = useRef(circuit);
  latestCircuit.current = circuit;
  const [exprText, setExprText] = useState('');
  const [showNames, setShowNames] = useState(true);
  // Tutorial guiado: se inicia solo la primera vez que se abre el editor vacío.
  const [tour, setTour] = useState<number | null>(() => {
    if (!showAnalysis || hist.present.nodes.length) return null;
    try { return localStorage.getItem(TUTORIAL_KEY) ? null : 0; } catch { return null; }
  });
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean; start: Circuit; sx: number; sy: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const gridId = useId();
  const helpId = useId();
  const paletteDrag = useRef<PaletteDrag | null>(null);
  const suppressClick = useRef(false);
  const [ghost, setGhost] = useState<{ type: GateType; x: number; y: number } | null>(null);
  const keyWire = useRef<KeyboardWire | null>(null);
  const pan = useRef<{ pointer: number; x: number; y: number; left: number; top: number; page: number } | null>(null);
  const [activeNode, setActiveNode] = useState('');

  const commit = useCallback((next: Circuit) => setHist(h => ({ past: [...h.past.slice(-99), h.present], present: next, future: [] })), []);
  const undo = () => { if (hist.past.length) say('Cambio deshecho.'); setHist(h => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h)); };
  const redo = () => { if (hist.future.length) say('Cambio rehecho.'); setHist(h => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h)); };

  useEffect(() => {
    onChange?.(circuit);
    if (storageKey) { try { localStorage.setItem(storageKey, serializeCircuit(circuit)); } catch { /* ignorar */ } }
  }, [circuit, onChange, storageKey]);

  const values = useMemo(() => simulate(circuit, inputValues), [circuit, inputValues]);
  const tourStep = tour !== null ? TUTORIAL_STEPS[tour] : null;
  const tourDone = tourStep?.done ? tourStep.done(circuit, values) : false;
  const finishTour = () => { setTour(null); try { localStorage.setItem(TUTORIAL_KEY, 'done'); } catch { /* ignorar */ } };
  useEffect(() => {
    if (tour === null || !tourDone) return;
    const t = setTimeout(() => setTour(k => (k === null ? null : k + 1 >= TUTORIAL_STEPS.length ? k : k + 1)), 900);
    return () => clearTimeout(t);
  }, [tour, tourDone]);
  const startTour = async () => {
    if (circuit.nodes.length && !(await confirmAction({ title: '¿Empezar el tutorial?', message: 'El tutorial empieza con un lienzo vacío. Podrás recuperar tu circuito con «Deshacer».', confirmLabel: 'Empezar' }))) return;
    if (circuit.nodes.length) { commit(emptyCircuit()); setSelected(null); setHighlight(null); setPending(null); setInputValues({}); }
    setTour(0);
  };
  const drivers = useMemo(() => driverMap(circuit), [circuit]);
  const byId = useMemo(() => new Map(circuit.nodes.map(n => [n.id, n])), [circuit]);
  const issues = useMemo(() => circuitIssues(circuit), [circuit]);
  const errors = issues.filter(i => i.level === 'error');
  const hiPairs = useMemo(() => {
    const set = new Set<string>();
    if (highlight) for (let i = 0; i < highlight.length - 1; i++) set.add(`${highlight[i]}>${highlight[i + 1]}`);
    return set;
  }, [highlight]);

  const toSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
    return { x: (clientX - r.left) / zoom, y: (clientY - r.top) / zoom };
  };

  const extent = useMemo(() => {
    let w = 900; let h = height;
    for (const n of circuit.nodes) { w = Math.max(w, n.x + 160); h = Math.max(h, n.y + 120); }
    return { w, h };
  }, [circuit, height]);

  // ── Acciones sobre el circuito ──
  const addNode = (type: GateType, x?: number, y?: number) => {
    if (type !== 'INPUT' && type !== 'OUTPUT' && !allowedGates.includes(type)) return;
    const count = circuit.nodes.length;
    const px = x ?? 140 + (count % 6) * 34;
    const py = y ?? 40 + (count % 8) * 46;
    const node = makeNode(circuit, type, Math.max(0, Math.round(px / 10) * 10), Math.max(0, Math.round(py / 10) * 10));
    commit({ ...circuit, nodes: [...circuit.nodes, node] });
    setSelected({ kind: 'node', id: node.id });
    say(`${NAMES[type]} agregada.`);
  };

  const deleteSelection = () => {
    if (!selected) return;
    if (selected.kind === 'wire') commit({ ...circuit, wires: circuit.wires.filter(w => w.id !== selected.id) });
    else {
      const n = byId.get(selected.id);
      if (lockIO && n && (n.type === 'INPUT' || n.type === 'OUTPUT')) { say('En este ejercicio no puedes borrar entradas ni salidas.', 'error'); return; }
      commit(removeNode(circuit, selected.id));
    }
    setSelected(null);
    setHighlight(null);
    if (selected.kind === 'node') setActiveNode('');
    say(selected.kind === 'node' ? 'Nodo eliminado.' : 'Cable eliminado.');
  };

  const updateNode = (id: string, patch: Partial<CNode>) => {
    commit(pruneWires({ ...circuit, nodes: circuit.nodes.map(n => (n.id === id ? { ...n, ...patch } : n)) }));
  };

  const tryConnect = (from: string, to: string, pin: number) => {
    const next = connect(circuit, from, to, pin);
    if (next === circuit) say('No se puede conectar: formaría un ciclo (no se admite realimentación).', 'error');
    else { commit(next); say('Cable conectado.'); }
  };

  const replaceWith = (next: Circuit, message: string) => {
    commit(next);
    setSelected(null); setHighlight(null); setPending(null);
    keyWire.current = null;
    say(message);
  };

  const minimizedItems = async (items: { name: string; ast: Ast; vars: string[] }[]) => {
    const result: { name: string; ast: Ast }[] = [];
    for (const { name, ast, vars } of items) {
      if (vars.length > WORKER_SIMPLIFY_LIMIT) throw new Error(`Cada salida debe tener hasta ${WORKER_SIMPLIFY_LIMIT} entradas.`);
      if (!vars.length) { result.push({ name, ast }); continue; }
      const data = await minimizeJob.run({ ast, vars });
      if (!data || latestCircuit.current !== circuit) return null;
      if (data.result.terms.length > 256) throw new Error('La expresión simplificada es demasiado extensa para dibujarla.');
      result.push({ name, ast: cubesToAst(data.result.terms, vars) });
    }
    return result;
  };

  const runTransform = async (kind: 'simplify' | 'NAND' | 'NOR') => {
    if (errors.length) { say('Completa y corrige el circuito antes de transformarlo.', 'error'); return; }
    try {
      if (kind === 'simplify') {
        const outputs = circuit.nodes.filter(node => node.type === 'OUTPUT').map(node => {
          const ast = toAst(circuit, node.id);
          if (!ast) throw new Error('Completa todas las conexiones antes de simplificar.');
          return { name: node.label, ast, vars: coneInputs(circuit, node.id).map(input => input.label) };
        });
        const items = await minimizedItems(outputs);
        if (!items) return;
        const before = circuit.nodes.filter(n => isGate(n.type)).length;
        const next = circuitFromAsts(items);
        replaceWith(next, `Circuito simplificado: de ${before} a ${next.nodes.filter(n => isGate(n.type)).length} compuertas.`);
      } else {
        const next = toUniversal(circuit, kind);
        replaceWith(next, `Convertido a solo ${kind}: ${next.nodes.filter(n => isGate(n.type)).length} compuertas.`);
      }
    } catch (e) { say(e instanceof Error ? e.message : 'No se pudo transformar el circuito.', 'error'); }
  };

  const buildFromText = async (text: string, simplified = false) => {
    if (!text.trim()) {
      say("Escribe una expresión para dibujar el circuito. Ejemplo: Z = B + T'*S*(P+M)", 'error');
      return;
    }
    try {
      if (simplified) {
        const items = await minimizedItems(parseCircuitExpressions(text).map(item => ({ ...item, vars: [...getVariables(item.ast)].sort() })));
        if (!items) return;
        replaceWith(circuitFromAsts(items), 'Circuito construido desde la expresión simplificada.');
      } else replaceWith(circuitFromExpressions(text), 'Circuito construido desde la expresión.');
      setInputValues({});
    } catch (e) { say(e instanceof Error ? e.message : 'Expresión inválida.', 'error'); }
  };

  // ── Exportar / importar ──
  const download = (name: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const svgMarkup = () => {
    const clone = svgRef.current!.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.removeAttribute('style');
    clone.setAttribute('width', String(extent.w));
    clone.setAttribute('height', String(extent.h));
    clone.querySelectorAll('[data-ui]').forEach(el => el.remove());
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#ffffff');
    clone.insertBefore(bg, clone.firstChild);
    return new XMLSerializer().serializeToString(clone);
  };
  const exportSvg = () => download('circuito.svg', new Blob([svgMarkup()], { type: 'image/svg+xml' }));
  const exportPng = () => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svgMarkup()], { type: 'image/svg+xml' }));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = extent.w * 2; canvas.height = extent.h * 2;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(2, 2); ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(b => b && download('circuito.png', b));
    };
    img.src = url;
  };
  const importJson = async (file: File) => {
    try { replaceWith(parseCircuit(await file.text()), `Circuito "${file.name}" cargado.`); }
    catch (e) { say(e instanceof Error ? e.message : 'No se pudo leer el archivo.', 'error'); }
  };

  // ── Interacción con el lienzo ──
  const onKeyDown = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelection(); }
    else if (e.key === 'Escape') { setPending(null); setSelected(null); }
  };

  const onNodeDown = (e: React.PointerEvent, n: CNode) => {
    if (e.button !== 0) return;
    if (keyWire.current) { keyWire.current = null; setPending(null); }
    const p = toSvg(e.clientX, e.clientY);
    drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y, moved: false, start: circuit, sx: e.clientX, sy: e.clientY };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setSelected({ kind: 'node', id: n.id });
  };
  const onNodeMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    d.moved = true;
    const p = toSvg(e.clientX, e.clientY);
    const x = Math.max(0, Math.round((p.x - d.dx) / 10) * 10);
    const y = Math.max(0, Math.round((p.y - d.dy) / 10) * 10);
    setHist(h => ({ ...h, present: { ...h.present, nodes: h.present.nodes.map(n => (n.id === d.id ? { ...n, x, y } : n)) } }));
  };
  const onNodeUp = (e: React.PointerEvent, n: CNode) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) setHist(h => ({ past: [...h.past.slice(-99), d.start], present: h.present, future: [] }));
    else if (n.type === 'INPUT') setInputValues(v => ({ ...v, [n.id]: v[n.id] ? 0 : 1 }));
    (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
  };

  const startWire = (e: React.PointerEvent, n: CNode) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    keyWire.current = null;
    svgRef.current!.setPointerCapture(e.pointerId);
    const m = toSvg(e.clientX, e.clientY);
    setPending({ from: n.id, x: m.x, y: m.y, sx: m.x, sy: m.y, dragging: true });
    setSelected(null);
  };
  const onSvgMove = (e: React.PointerEvent) => {
    const movement = pan.current;
    const viewport = svgRef.current?.parentElement;
    if (movement?.pointer === e.pointerId && viewport) {
      viewport.scrollLeft = movement.left + movement.x - e.clientX;
      const top = movement.top + movement.y - e.clientY;
      viewport.scrollTop = top;
      if (top !== viewport.scrollTop) window.scrollTo(0, movement.page + top - viewport.scrollTop);
      return;
    }
    if (!pending || keyWire.current) return;
    const m = toSvg(e.clientX, e.clientY);
    setPending({ ...pending, x: m.x, y: m.y });
  };
  const onSvgUp = (e: React.PointerEvent) => {
    if (pan.current?.pointer === e.pointerId) { pan.current = null; return; }
    if (!pending?.dragging) return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-in-pin]') as HTMLElement | null;
    if (target) { tryConnect(pending.from, target.dataset.node!, Number(target.dataset.pin)); setPending(null); }
    else if (Math.hypot(pending.x - pending.sx, pending.y - pending.sy) < 6) { setPending({ ...pending, dragging: false }); say('Origen elegido: haz clic en una entrada de compuerta para conectar (Esc cancela).'); }
    else setPending(null);
  };
  const onPinClick = (n: CNode, pin: number) => {
    if (pending && !pending.dragging) { tryConnect(pending.from, n.id, pin); setPending(null); }
  };
  const onBackgroundDown = (e: React.PointerEvent) => {
    if (e.target !== svgRef.current && !(e.target as Element).hasAttribute('data-bg')) return;
    setSelected(null); setPending(null); keyWire.current = null;
    const viewport = svgRef.current?.parentElement;
    if (viewport && e.pointerType === 'touch' && e.isPrimary) {
      svgRef.current?.setPointerCapture(e.pointerId);
      pan.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, left: viewport.scrollLeft, top: viewport.scrollTop, page: window.scrollY };
    }
  };

  const onPaletteDown = (event: React.PointerEvent<HTMLButtonElement>, type: GateType) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    paletteDrag.current = { type, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  };
  const onPaletteMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const item = paletteDrag.current;
    if (!item || item.pointer !== event.pointerId) return;
    if (!item.moved && Math.hypot(event.clientX - item.x, event.clientY - item.y) < 6) return;
    item.moved = true;
    setGhost({ type: item.type, x: event.clientX, y: event.clientY });
  };
  const finishPaletteDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const item = paletteDrag.current;
    if (!item || item.pointer !== event.pointerId) return;
    paletteDrag.current = null;
    setGhost(null);
    suppressClick.current = item.moved || event.type === 'pointercancel';
    if (!item.moved || event.type !== 'pointerup') return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    if (!hit || !svgRef.current?.contains(hit)) return;
    const point = toSvg(event.clientX, event.clientY);
    const width = item.type === 'INPUT' || item.type === 'OUTPUT' ? IO_W : GATE_W;
    addNode(item.type, point.x - width / 2, point.y - 20);
  };

  const selectNodeElement = (id: string) => [...(svgRef.current?.querySelectorAll<SVGGElement>('[data-key-node]') ?? [])]
    .find(element => element.dataset.keyNode === id);
  const showKeyboardTarget = (connection: KeyboardWire) => {
    const target = connection.targets[connection.position];
    const from = outPin(connection.from);
    const to = inPin(target.node, target.pin);
    setPending({ from: connection.from.id, x: to.x, y: to.y, sx: from.x, sy: from.y, dragging: false });
    selectNodeElement(target.node.id)?.querySelector<SVGCircleElement>(`[data-in-pin][data-pin="${target.pin}"]`)?.focus();
    say(`Destino: entrada ${target.pin + 1} de ${nodeName(target.node)}. Intro para conectar o Escape para cancelar.`);
  };
  const endKeyboardWire = () => { keyWire.current = null; setPending(null); };
  const onCanvasKeyDown = (event: React.KeyboardEvent) => {
    const key = event.key;
    const connection = keyWire.current;
    const direction = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : key === 'ArrowRight' || key === 'ArrowDown' ? 1 : 0;
    if (connection && (direction || key === 'Enter' || key === 'Escape')) {
      event.preventDefault();
      event.stopPropagation();
      if (direction) {
        connection.position = (connection.position + direction + connection.targets.length) % connection.targets.length;
        showKeyboardTarget(connection);
      } else if (key === 'Enter') {
        const target = connection.targets[connection.position];
        tryConnect(connection.from.id, target.node.id, target.pin);
        endKeyboardWire();
        selectNodeElement(target.node.id)?.focus();
      } else {
        endKeyboardWire();
        selectNodeElement(connection.from.id)?.querySelector<SVGCircleElement>('[data-out-pin]')?.focus();
        say('Conexión cancelada.');
      }
      return;
    }
    const id = (event.target as Element).closest('[data-key-node]')?.getAttribute('data-key-node');
    const node = id ? byId.get(id) : undefined;
    if (direction && circuit.nodes.length) {
      event.preventDefault();
      const index = node ? circuit.nodes.indexOf(node) + direction : direction > 0 ? 0 : circuit.nodes.length - 1;
      selectNodeElement(circuit.nodes[(index + circuit.nodes.length) % circuit.nodes.length].id)?.focus();
    } else if (key === 'Enter' && node && node.type !== 'OUTPUT') {
      event.preventDefault();
      const targets = circuit.nodes.flatMap(target => Array.from({ length: pinCount(target) }, (_, pin) => ({ node: target, pin })))
        .filter(target => canConnect(circuit, node.id, target.node.id, target.pin));
      if (!targets.length) { say('No hay entradas disponibles para conectar esta salida.', 'error'); return; }
      keyWire.current = { from: node, targets, position: 0 };
      showKeyboardTarget(keyWire.current);
    } else if (key === ' ' && node?.type === 'INPUT') {
      event.preventDefault();
      setInputValues(values => ({ ...values, [node.id]: values[node.id] ? 0 : 1 }));
      say(`Entrada ${node.label}: ${inputValues[node.id] ? 0 : 1}.`);
    } else if ((key === 'Delete' || key === 'Backspace') && node) {
      event.preventDefault();
      event.stopPropagation();
      const next = circuit.nodes.find(item => item.id !== node.id);
      deleteSelection();
      if (next) selectNodeElement(next.id)?.focus();
      else svgRef.current?.parentElement?.focus();
    }
  };

  const selectedNode = selected?.kind === 'node' ? byId.get(selected.id) : undefined;
  const paletteTypes: GateType[] = [...(lockIO ? [] : (['INPUT', 'OUTPUT'] as GateType[])), ...GATE_TYPES.filter(t => allowedGates.includes(t))];

  const builderBlock = showBuilder ? (
    <div className="min-w-0 bg-surface rounded-xl border border-line p-4 space-y-3">
          {showAnalysis && <CircuitLibrary circuit={circuit} onOpen={item => {
            replaceWith(item.definicion, `Circuito «${item.nombre}» abierto.`);
            setInputValues({});
          }} />}
          <div className="flex flex-wrap gap-2 items-end">
            <label className="min-w-60 flex-1 text-sm font-medium text-ink-soft">Construir desde una expresión (varias salidas separadas por «;»)
              <input value={exprText} onChange={e => setExprText(e.target.value)} onKeyDown={e => e.key === 'Enter' && buildFromText(exprText)}
                placeholder="Z = B + T'*S*(P+M)" className="mt-1 w-full px-3 py-2 border border-line-strong rounded-lg font-mono bg-canvas" />
            </label>
            <button onClick={() => buildFromText(exprText)} className={buttonClass('primary')}>Dibujar circuito</button>
            <button onClick={() => buildFromText(exprText, true)} className={buttonClass('secondary')}>Dibujar simplificado</button>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs uppercase font-semibold text-muted">Ejemplos:</span>
            {EXAMPLES.map(ex => <button key={ex.label} onClick={() => { setExprText(ex.expr); buildFromText(ex.expr); }} className="text-xs px-2.5 py-1 bg-layer hover:bg-line rounded border border-line">{ex.label}</button>)}
          </div>
          <div className="flex flex-wrap gap-2 items-center border-t border-line pt-3">
            <span className="text-xs uppercase font-semibold text-muted">Transformar el circuito actual:</span>
            <button onClick={() => runTransform('simplify')} className={buttonClass('secondary')}>Simplificar</button>
            <button onClick={() => runTransform('NAND')} className={buttonClass('secondary')}>Solo NAND</button>
            <button onClick={() => runTransform('NOR')} className={buttonClass('secondary')}>Solo NOR</button>
            <span className="text-xs text-muted">Se pueden deshacer.</span>
          </div>
        </div>
  ) : null;

  // ── Render ──

  return (
    <div className={`grid gap-4 ${showAnalysis ? 'xl:grid-cols-[minmax(0,1fr)_27rem] xl:items-start' : ''}`} onKeyDown={onKeyDown}>
      {minimizeJob.status === 'running' && <div role="status" className="flex items-center gap-3"><label>{minimizeJob.progress.stage} <progress max={100} value={minimizeJob.progress.pct} /></label><button type="button" onClick={minimizeJob.cancel}>Cancelar simplificación</button></div>}
      {minimizeJob.error && <p role="alert">{minimizeJob.error}</p>}
      <div className="order-1 min-w-0 bg-surface rounded-xl border border-line overflow-hidden xl:col-start-1 xl:row-start-1">
        {tourStep && tour !== null && (
          <section aria-label="Tutorial guiado" className="p-4 bg-warn-bg border-b border-warn-line">
            <div className="flex flex-wrap items-start gap-3 justify-between">
              <div className="min-w-60 flex-1">
                <p className="text-xs font-semibold uppercase text-warn-strong">Tutorial · Paso {tour + 1} de {TUTORIAL_STEPS.length}</p>
                <h2 className="text-lg font-bold text-ink">{tourStep.title}</h2>
                <p aria-live="polite" className="text-sm text-ink mt-1">{tourStep.text}</p>
                {tourDone && <p role="status" className="mt-2 text-sm font-semibold text-success-ink">✓ ¡Hecho!</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={finishTour} className={buttonClass('secondary')}>{tour === TUTORIAL_STEPS.length - 1 ? 'Cerrar' : 'Omitir tutorial'}</button>
                <button disabled={tour === 0} onClick={() => setTour(tour - 1)} className={buttonClass('secondary')}>Anterior</button>
                <button onClick={() => (tour === TUTORIAL_STEPS.length - 1 ? finishTour() : setTour(tour + 1))} className={buttonClass('primary')}>{tour === TUTORIAL_STEPS.length - 1 ? 'Finalizar' : tourDone || !tourStep.done ? 'Siguiente' : 'Saltar paso'}</button>
              </div>
            </div>
            <div className="mt-3 h-1.5 bg-warn-line rounded" aria-hidden="true"><div className="h-full bg-warn-ink rounded transition-all" style={{ width: `${((tour + 1) / TUTORIAL_STEPS.length) * 100}%` }} /></div>
          </section>
        )}

        {/* Paleta */}
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-line bg-canvas">
          <span className="text-xs font-semibold uppercase text-muted mr-1">Arrastra al lienzo:</span>
          {paletteTypes.map(t => (
            <button key={t} type="button" onPointerDown={event => onPaletteDown(event, t)}
              onPointerMove={onPaletteMove} onPointerUp={finishPaletteDrag} onPointerCancel={finishPaletteDrag}
              onClick={event => { if (event.detail === 0 || !suppressClick.current) addNode(t); suppressClick.current = false; }}
              aria-label={`Agregar ${NAMES[t]} (${HELP[t]})`} title={`${NAMES[t]} · ${HELP[t]} — arrastra o haz clic`}
              className={`flex min-h-11 min-w-14 touch-none cursor-grab flex-col items-center justify-center rounded-lg border bg-surface px-2 py-1 hover:border-brand-400 hover:bg-brand-50 active:cursor-grabbing ${tourStep?.highlight === t && !tourDone ? 'border-warn-accent ring-4 ring-warn-line' : 'border-line-strong'}`}>
              <PaletteSymbol type={t} />
              <span className="text-[11px] font-medium text-ink-soft">{NAMES[t]}</span>
            </button>
          ))}
        </div>

        {ghost && <div aria-hidden="true" className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-control border border-brand-400 bg-surface px-2 py-1 text-xs shadow-raised"
          style={{ left: ghost.x, top: ghost.y }}><PaletteSymbol type={ghost.type} />{NAMES[ghost.type]}</div>}

        {/* Barra de herramientas */}
        <div className="flex flex-wrap items-center gap-1.5 p-2 border-b border-line text-sm">
          <ToolBtn icon={<Undo2 className="w-4 h-4" />} label="Deshacer" onClick={undo} disabled={!hist.past.length} />
          <ToolBtn icon={<Redo2 className="w-4 h-4" />} label="Rehacer" onClick={redo} disabled={!hist.future.length} />
          <ToolBtn icon={<LayoutGrid className="w-4 h-4" />} label="Acomodar" onClick={() => replaceWith(autoLayout(circuit), 'Circuito acomodado.')} disabled={!circuit.nodes.length} />
          <ToolBtn icon={<Trash2 className="w-4 h-4" />} label="Borrar selección" onClick={deleteSelection} disabled={!selected} />
          {!lockIO && <ToolBtn icon={<Eraser className="w-4 h-4" />} label="Limpiar todo" onClick={async () => { if (!circuit.nodes.length || await confirmAction({ title: '¿Borrar todo el circuito?', message: 'Se quitarán todas las compuertas y cables. Podrás recuperarlos con «Deshacer».', confirmLabel: 'Borrar todo', danger: true })) replaceWith(emptyCircuit(), 'Lienzo limpio.'); }} />}
          <span className="mx-1 w-px h-5 bg-line-strong" aria-hidden="true" />
          <ToolBtn icon={<ZoomOut className="w-4 h-4" />} label="Alejar" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.15).toFixed(2)))} />
          <span className="text-xs w-10 text-center tabular-nums" aria-live="off">{Math.round(zoom * 100)}%</span>
          <ToolBtn icon={<ZoomIn className="w-4 h-4" />} label="Acercar" onClick={() => setZoom(z => Math.min(1.8, +(z + 0.15).toFixed(2)))} />
          <label className="flex items-center gap-1 text-xs ml-2"><input type="checkbox" checked={showNames} onChange={e => setShowNames(e.target.checked)} /> Nombres</label>
          <span className="mx-1 w-px h-5 bg-line-strong" aria-hidden="true" />
          <details className="relative" onKeyDown={event => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}>
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-xs hover:bg-layer">
              <Download className="w-4 h-4" aria-hidden="true" />Exportar ▾
            </summary>
            <div tabIndex={-1} className="max-sm:static absolute left-0 z-20 mt-1 flex w-40 flex-col gap-1 rounded-control border border-line bg-surface p-1 shadow-raised" onClick={event => { event.currentTarget.closest('details')!.open = false; }}>
              <ToolBtn icon={<Download className="w-4 h-4" />} label="SVG" onClick={exportSvg} disabled={!circuit.nodes.length} />
              <ToolBtn icon={<Download className="w-4 h-4" />} label="PNG" onClick={exportPng} disabled={!circuit.nodes.length} />
              <ToolBtn icon={<Download className="w-4 h-4" />} label="JSON" onClick={() => download('circuito.json', new Blob([serializeCircuit(circuit)], { type: 'application/json' }))} disabled={!circuit.nodes.length} />
            </div>
          </details>
          <ToolBtn icon={<Upload className="w-4 h-4" />} label="Abrir JSON" onClick={() => fileRef.current?.click()} />
          {showAnalysis && <ToolBtn icon={<Lightbulb className="w-4 h-4" />} label="Tutorial" onClick={startTour} />}
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Archivo de circuito JSON" onChange={e => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ''; }} />
        </div>

        {/* Lienzo */}
        <div className="overflow-auto bg-canvas" style={{ maxHeight: height + 40 }} tabIndex={0} aria-label="Lienzo del circuito" aria-describedby={helpId} onKeyDown={onCanvasKeyDown}
          onBlur={event => { if (keyWire.current && !event.currentTarget.contains(event.relatedTarget)) endKeyboardWire(); }}>
          <svg
            ref={svgRef} role="group" aria-label="Diagrama del circuito"
            width={extent.w * zoom} height={extent.h * zoom} viewBox={`0 0 ${extent.w} ${extent.h}`}
            style={{ touchAction: 'none', display: 'block', userSelect: 'none', WebkitUserSelect: 'none' }}
            onPointerMove={onSvgMove} onPointerUp={onSvgUp} onPointerDown={onBackgroundDown}
            onPointerCancel={() => { setPending(null); keyWire.current = null; pan.current = null; }}
          >
            <defs>
              <pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#cbd5e1" /></pattern>
            </defs>
            <rect data-bg="1" data-ui="1" width="100%" height="100%" fill={`url(#${gridId})`} />
            {!circuit.nodes.length && (
              <text data-ui="1" x="50%" y="45%" textAnchor="middle" fontSize="16" fill="#64748b">Arrastra entradas, compuertas y salidas aquí, o carga un ejemplo abajo.</text>
            )}

            {/* Cables */}
            {circuit.wires.map(w => {
              const a = byId.get(w.from); const b = byId.get(w.to);
              if (!a || !b) return null;
              const p1 = outPin(a); const p2 = inPin(b, w.pin);
              const v = values.get(w.from);
              const hi = hiPairs.has(`${w.from}>${w.to}`);
              const isSel = selected?.kind === 'wire' && selected.id === w.id;
              const d = wirePath(p1.x, p1.y, p2.x, p2.y);
              return (
                <g key={w.id}>
                  {hi && <path d={d} fill="none" stroke="#fb923c" strokeWidth="9" opacity="0.5" strokeLinecap="round" />}
                  <path d={d} fill="none" stroke={isSel ? '#4338ca' : ioColor(v)} strokeWidth={isSel ? 4 : v === 1 ? 3 : 2.2} strokeDasharray={v === null || v === undefined ? '5 4' : undefined} />
                  <path data-ui="1" d={d} fill="none" stroke="transparent" strokeWidth="14" style={{ cursor: 'pointer' }}
                    onPointerDown={e => { e.stopPropagation(); setSelected({ kind: 'wire', id: w.id }); }} />
                </g>
              );
            })}

            {/* Nodos */}
            {circuit.nodes.map((n, index) => {
              const { w, h } = size(n);
              const v = values.get(n.id);
              const isSel = selected?.kind === 'node' && selected.id === n.id;
              const stroke = isSel ? '#4338ca' : '#334155';
              const op = outPin(n);
              const navigable = byId.has(activeNode) ? activeNode === n.id : index === 0;
              return (
                <g key={n.id} data-key-node={n.id} role="group" aria-label={nodeName(n)} tabIndex={navigable ? 0 : -1}
                  transform={`translate(${n.x} ${n.y})`} style={{ cursor: 'grab', touchAction: 'none' }}
                  onFocus={event => {
                    if (event.target !== event.currentTarget) return;
                    setActiveNode(n.id);
                    setSelected({ kind: 'node', id: n.id });
                  }}
                  onPointerDown={e => onNodeDown(e, n)} onPointerMove={onNodeMove} onPointerUp={e => onNodeUp(e, n)}
                  onPointerCancel={() => {
                    const previous = drag.current;
                    drag.current = null;
                    if (previous?.moved) setHist(history => ({ ...history, present: previous.start }));
                  }}>
                  {n.type === 'INPUT' && (
                    <>
                      <rect width={w} height={h} rx="8" fill={inputValues[n.id] ? '#dcfce7' : '#fff'} stroke={stroke} strokeWidth={isSel ? 3 : 2} />
                      <text x="14" y="26" fontSize="16" fontWeight="700" fill="#0f172a">{n.label || '?'}</text>
                      <rect x="40" y="12" width="18" height="16" rx="8" fill={inputValues[n.id] ? '#16a34a' : '#cbd5e1'} />
                      <circle cx={inputValues[n.id] ? 52 : 46} cy="20" r="6" fill="#fff" />
                      <text x="2" y="-4" fontSize="10" fill="#475569">{inputValues[n.id] ? '1' : '0'}</text>
                    </>
                  )}
                  {n.type === 'OUTPUT' && (
                    <>
                      <path d={`M0 20 H${w - 28}`} stroke={ioColor(drivers.has(`${n.id}:0`) ? values.get(drivers.get(`${n.id}:0`)!) : null)} strokeWidth="2.5" />
                      <circle cx={w - 18} cy="20" r="16" fill={v === 1 ? '#fde047' : '#f1f5f9'} stroke={stroke} strokeWidth={isSel ? 3 : 2} />
                      <text x={w - 18} y="25" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0f172a">{v === null || v === undefined ? '?' : v}</text>
                      <text x={w - 18} y="-6" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">{n.label}</text>
                    </>
                  )}
                  {isGate(n.type) && (
                    <>
                      <rect width={w} height={h} fill="transparent" />
                      <GateBody type={n.type} h={h} stroke={stroke} fill={v === 1 ? '#dcfce7' : '#ffffff'} sw={isSel ? 3 : 2} />
                      {showNames && <text x={w / 2 - 4} y={h + 12} textAnchor="middle" fontSize="10" fill="#475569">{n.type}</text>}
                    </>
                  )}
                  {/* pines de entrada */}
                  {Array.from({ length: pinCount(n) }, (_, i) => {
                    const p = inPin(n, i);
                    const connected = drivers.has(`${n.id}:${i}`);
                    return (
                      <g key={i}>
                        {n.type !== 'OUTPUT' && <path d={`M0 ${p.y - n.y} H${n.type === 'NOT' ? 2 : ['OR', 'NOR', 'XOR', 'XNOR'].includes(n.type) ? 10 : 5}`} stroke="#334155" strokeWidth="2" />}
                        <circle data-in-pin="1" data-node={n.id} data-pin={i} role="button" tabIndex={-1} aria-label={`Entrada ${i + 1} de ${nodeName(n)}`} cx="0" cy={p.y - n.y} r={pending ? 9 : 6}
                          fill={connected ? '#334155' : pending ? '#c7d2fe' : '#fff'} stroke={connected ? '#334155' : '#ef4444'} strokeWidth="2"
                          style={{ cursor: pending ? 'crosshair' : 'default' }} onPointerDown={e => e.stopPropagation()} onClick={() => onPinClick(n, i)}>
                          <title>{`Entrada ${i + 1} de ${NAMES[n.type]}${connected ? '' : ' (sin conectar)'}`}</title>
                        </circle>
                      </g>
                    );
                  })}
                  {/* pin de salida */}
                  {n.type !== 'OUTPUT' && (
                    <g>
                      {isGate(n.type) && <path d={`M${n.type === 'NOT' || ['NAND', 'NOR', 'XNOR'].includes(n.type) ? w - 4 : 70} ${op.y - n.y} H${w}`} stroke="#334155" strokeWidth="2" />}
                      <circle data-out-pin="1" role="button" tabIndex={navigable ? 0 : -1} aria-label={`Pin de salida de ${nodeName(n)}`} cx={w} cy={op.y - n.y} r="7" fill={pending?.from === n.id ? '#4338ca' : '#fff'} stroke="#334155" strokeWidth="2" style={{ cursor: 'crosshair' }}
                        onPointerDown={e => startWire(e, n)}>
                        <title>{`Salida de ${NAMES[n.type]}: arrastra a una entrada para conectar`}</title>
                      </circle>
                    </g>
                  )}
                </g>
              );
            })}

            {pending && (() => {
              const a = byId.get(pending.from);
              if (!a) return null;
              const p = outPin(a);
              return <path data-ui="1" d={wirePath(p.x, p.y, pending.x, pending.y)} fill="none" stroke="#4338ca" strokeWidth="2.5" strokeDasharray="6 4" pointerEvents="none" />;
            })()}
          </svg>
        </div>

        {/* Estado y propiedades */}
        <div className="p-3 border-t border-line text-sm space-y-3">
          <p id={helpId} className="sr-only">Teclado: Tab entra al lienzo y las flechas recorren nodos o destinos. Intro elige la salida y conecta, Espacio alterna una entrada, Escape cancela y Supr elimina la selección.</p>
          <div role={status?.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium ${!status ? 'border-brand-200 bg-brand-50 text-ink' : status.kind === 'error' ? 'border-danger-line bg-danger-bg text-danger-ink' : 'border-success-line bg-success-bg text-success-strong'}`}>
            {!status ? <Info aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /> : status.kind === 'error' ? <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-danger-accent" /> : <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-success-solid" />}
            <span key={status?.text} className="status-in min-w-0">{status?.text ?? 'Toca o haz clic en una entrada para alternarla. Arrastra de una salida a una entrada para conectar. En pantalla táctil, desliza el fondo para desplazar el lienzo.'}</span>
          </div>
          {errors.length > 0 && circuit.nodes.length > 0 && (
            <div className="rounded-lg border-2 border-warn-line bg-warn-soft px-3 py-2.5 text-warn-strong">
              <p className="flex items-center gap-2 font-bold"><AlertTriangle aria-hidden="true" className="h-5 w-5 shrink-0 text-warn-accent" />Revisa tu circuito</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-12 text-sm font-medium">{[...new Set(errors.map(e => e.text))].slice(0, 4).map(t => <li key={t}>{t}</li>)}</ul>
            </div>
          )}
          {selectedNode && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2">
              <span className="rounded-md bg-brand-600 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">{NAMES[selectedNode.type]}</span>
              {(selectedNode.type === 'INPUT' || selectedNode.type === 'OUTPUT') && !lockIO && (
                <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">Nombre
                  <input value={selectedNode.label} maxLength={12} onChange={e => updateNode(selectedNode.id, { label: e.target.value })}
                    aria-invalid={!isValidLabel(selectedNode.label)} className="h-9 w-24 rounded-md border border-line-strong bg-surface px-2 font-mono" />
                </label>
              )}
              {['AND', 'OR', 'NAND', 'NOR'].includes(selectedNode.type) && (
                <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">Entradas
                  <select value={pinCount(selectedNode)} onChange={e => updateNode(selectedNode.id, { pins: Number(e.target.value) })} className="h-9 rounded-md border border-line-strong bg-surface px-2">
                    {[2, 3, 4].map(k => <option key={k} value={k}>{k}</option>)}
                  </select>
                </label>
              )}
              <button onClick={deleteSelection} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-md border border-danger-line bg-surface px-3 text-sm font-semibold text-danger-ink hover:bg-danger-bg"><Trash2 aria-hidden="true" className="h-4 w-4" />Eliminar</button>
            </div>
          )}
          {selected?.kind === 'wire' && <p className="text-brand-800">Cable seleccionado. <button onClick={deleteSelection} className="underline">Eliminarlo</button></p>}
          <details className="text-xs text-muted">
            <summary className="cursor-pointer select-none font-medium hover:text-ink">Atajos de teclado</summary>
            <p className="mt-1">Tab entra al lienzo y las flechas recorren nodos o destinos. Intro elige la salida y conecta, Espacio alterna una entrada, Escape cancela y Supr elimina la selección.</p>
          </details>
        </div>
      </div>

      {showAnalysis && (
        <div className="order-2 min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:sticky xl:top-20">
          <CircuitAnalysis circuit={circuit} inputValues={inputValues} onSetInputs={setInputValues} onHighlight={setHighlight} highlighted={highlight} />
        </div>
      )}
      {builderBlock && <div className="order-3 min-w-0 xl:col-start-1 xl:row-start-2">{builderBlock}</div>}
    </div>
  );
}

function ToolBtn({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-line-strong bg-surface hover:bg-layer disabled:opacity-40 disabled:cursor-not-allowed">
      {icon}<span className="text-xs">{label}</span>
    </button>
  );
}

function PaletteSymbol({ type }: { type: GateType }) {
  const stroke = 'var(--color-ink-soft)';
  const fill = 'var(--color-surface)';
  return <svg width="46" height="26" viewBox="-2 -2 86 44" aria-hidden="true" className="pointer-events-none">
    {type === 'INPUT' ? <><rect x="0" y="6" width="56" height="28" rx="6" fill={fill} stroke={stroke} strokeWidth="3" /><text x="28" y="26" fill={stroke} textAnchor="middle" fontSize="20" fontWeight="700">A</text></>
      : type === 'OUTPUT' ? <><circle cx="40" cy="20" r="16" fill={fill} stroke={stroke} strokeWidth="3" /><path d="M0 20 H24" stroke={stroke} strokeWidth="3" /></>
      : <GateBody type={type} h={40} stroke={stroke} fill={fill} sw={3} />}
  </svg>;
}
