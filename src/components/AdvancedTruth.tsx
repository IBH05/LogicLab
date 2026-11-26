import { useEffect, useMemo, useRef, useState } from 'react';
import { buildNandFromSOP, buildNorFromPOS, formatPOS, formatSOP } from '../logic/boolean';
import { cubesToQm, type FunctionSpec, type MinimizeResult } from '../logic/minimize';
import { KarnaughView } from './KarnaughView';

const ROW_HEIGHT = 44;
const HEIGHT = 396;

export function parseMinterms(names: string, expression: string): FunctionSpec {
  const vars = names.split(',').map(name => name.trim());
  const match = /^\s*[Σ∑]?\s*m\s*\(([^()]*)\)\s*(?:\+\s*d\s*\(([^()]*)\))?\s*$/i.exec(expression);
  if (!match) throw new Error('Usa el formato Σ m(1,2,5) + d(0,7).');
  const read = (list = '') => list.trim() ? list.split(',').map(item => {
    if (!/^\s*\d+\s*$/.test(item)) throw new Error('Los minterms deben ser números enteros.');
    return Number(item);
  }) : [];
  return { vars, on: read(match[1]), dc: read(match[2]) };
}

export function AdvancedTruth({ spec, initialTable, result, complement, editable, onChange, onEvaluate }: {
  spec: FunctionSpec; initialTable: Uint8Array; result: MinimizeResult; editable: boolean;
  complement?: MinimizeResult;
  onChange: (spec: FunctionSpec) => void;
  onEvaluate?: (row: number) => void;
}) {
  const [scroll, setScroll] = useState(0);
  const [changes, setChanges] = useState<Record<number, number>>({});
  const [showMap, setShowMap] = useState(false);
  const [showForms, setShowForms] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const csvWorker = useRef<Worker | null>(null);
  useEffect(() => () => csvWorker.current?.terminate(), []);
  const { vars } = spec;
  const total = initialTable.length;
  const columns = vars.length + (onEvaluate ? 3 : 2);
  const start = Math.max(0, Math.min(total - 1, Math.floor(scroll / ROW_HEIGHT) - 3));
  const count = Math.min(total - start, Math.ceil(HEIGHT / ROW_HEIGHT) + 7);
  const at = (row: number) => changes[row] ?? initialTable[row];
  const values = (row: number) => vars.map((_, index) => (row >>> (vars.length - index - 1)) & 1);
  const display = (value: number) => value === 2 ? 'X' : value;
  const qm = useMemo(() => result.terms.length <= 2000 ? cubesToQm(result.terms, vars.length) : undefined, [result, vars.length]);
  const sop = useMemo(() => qm ? formatSOP(qm, vars) : '', [qm, vars]);
  const download = () => {
    setExporting(true);
    setExportError(false);
    const finish = (failed = false) => {
      csvWorker.current?.terminate();
      csvWorker.current = null;
      setExporting(false);
      setExportError(failed);
    };
    try {
      const worker = new Worker(new URL('../workers/truthCsv.worker.ts', import.meta.url), { type: 'module' });
      csvWorker.current = worker;
      worker.onerror = () => finish(true);
      worker.onmessage = (event: MessageEvent<Blob>) => {
        const url = URL.createObjectURL(event.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'tabla-de-verdad.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        finish();
      };
      const table = initialTable.slice();
      for (const [row, value] of Object.entries(changes)) table[Number(row)] = value;
      worker.postMessage({ vars, table }, [table.buffer as ArrayBuffer]);
    } catch { finish(true); }
  };
  const apply = () => {
    const on: number[] = [];
    const dc: number[] = [];
    for (let row = 0; row < total; row++) {
      if (at(row) === 1) on.push(row);
      if (at(row) === 2) dc.push(row);
    }
    onChange({ vars, on, dc });
  };
  return <section aria-label="Resultado de minimización" className="space-y-4 rounded-xl border border-line bg-surface p-4">
    <p className="font-semibold">{result.exact ? 'Mínimo exacto' : 'Heurístico: no garantiza el mínimo'}</p>
    {result.timedOut && <p role="status">Se agotó el presupuesto de cálculo. La cobertura devuelta fue verificada.</p>}
    <p>{vars.length} variables · {spec.on.length} minterms activos · {total - spec.on.length - spec.dc.length} apagados · {spec.dc.length} condiciones X · {result.terms.length} términos de cobertura</p>
    {sop && <p className="break-all font-mono" aria-label="Suma de productos simplificada">{sop}</p>}
    <button type="button" className="rounded border border-line px-3 py-2" onClick={download} disabled={exporting}>{exporting ? 'Preparando CSV…' : 'Descargar CSV'}</button>
    {exportError && <p role="alert">No se pudo preparar el archivo CSV.</p>}
    {vars.length <= 16 && <div className="overflow-auto" style={{ maxHeight: HEIGHT }} tabIndex={0}
      role="region" aria-label="Tabla de verdad con desplazamiento" onScroll={event => setScroll(event.currentTarget.scrollTop)}>
      <table className="w-full text-center font-mono" aria-rowcount={total + 1}>
        <thead className="sticky top-0 bg-surface"><tr><th>Índice</th>{vars.map(name => <th key={name}>{name}</th>)}<th>F</th>{onEvaluate && <th>Acción</th>}</tr></thead>
        <tbody>
          {!!start && <tr aria-hidden="true"><td colSpan={columns} style={{ height: start * ROW_HEIGHT }} /></tr>}
          {Array.from({ length: count }, (_, i) => {
            const row = start + i;
            return <tr key={row} aria-rowindex={row + 2} style={{ height: ROW_HEIGHT }} className="border-b border-line">
              <th scope="row">{row}</th>{values(row).map((value, index) => <td key={index}>{value}</td>)}
              <td>{editable ? <button type="button" aria-label={'Salida de fila ' + row + ': ' + display(at(row))}
                className="min-h-11 min-w-11" onClick={() => setChanges(previous => ({ ...previous, [row]: (at(row) + 1) % 3 }))}>{display(at(row))}</button> : display(at(row))}</td>
              {onEvaluate && <td><button type="button" className="min-h-11 px-2 text-sm text-brand-700 underline" onClick={() => onEvaluate(row)}>Evaluar fila {row}</button></td>}
            </tr>;
          })}
          {start + count < total && <tr aria-hidden="true"><td colSpan={columns} style={{ height: (total - start - count) * ROW_HEIGHT }} /></tr>}
        </tbody>
      </table>
    </div>}
    {editable && !!Object.keys(changes).length && <button type="button" className="rounded border border-line px-3 py-2" onClick={apply}>Minimizar tabla editada</button>}
    {complement && <>
      <button type="button" aria-expanded={showForms} className="rounded border border-line px-3 py-2" onClick={() => setShowForms(value => !value)}>
        Formas canónicas, POS y NAND/NOR
      </button>
      {showForms && <div className="space-y-2 break-all text-sm">
        <p><strong>Minterms:</strong> <code>Σ m({spec.on.join(', ')})</code></p>
        <p><strong>Maxterms:</strong> <code>Π M({Array.from(initialTable.entries()).flatMap(([row, value]) => value === 0 ? [row] : []).join(', ')})</code></p>
        {qm && <p><strong>Solo NAND:</strong> <code>{buildNandFromSOP(qm, vars)}</code></p>}
        {complement.terms.length <= 2000 && (() => {
          const other = cubesToQm(complement.terms, vars.length);
          return <><p><strong>Producto de sumas simplificado (POS):</strong> <code>{formatPOS(other, vars)}</code></p>
            <p>{complement.exact ? 'Mínimo exacto para POS' : 'POS heurística'}</p>
            {complement.timedOut && <p>Se agotó el presupuesto del complemento.</p>}
            <p><strong>Solo NOR:</strong> <code>{buildNorFromPOS(other, vars)}</code></p></>;
        })()}
      </div>}
    </>}
    {vars.length <= 5 && <>
      <button type="button" aria-expanded={showMap} className="rounded border border-line px-3 py-2" onClick={() => setShowMap(value => !value)}>Mapa de Karnaugh</button>
      {showMap && <KarnaughView vars={vars} minterms={spec.on} dc={spec.dc} qm={qm} />}
    </>}
  </section>;
}
