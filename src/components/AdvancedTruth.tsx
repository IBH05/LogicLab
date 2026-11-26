import { useMemo, useState } from 'react';
import { formatSOP } from '../logic/boolean';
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

export function AdvancedTruth({ spec, initialTable, result, editable, onChange }: {
  spec: FunctionSpec; initialTable: Uint8Array; result: MinimizeResult; editable: boolean;
  onChange: (spec: FunctionSpec) => void;
}) {
  const [scroll, setScroll] = useState(0);
  const [changes, setChanges] = useState<Record<number, number>>({});
  const [showMap, setShowMap] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { vars } = spec;
  const total = initialTable.length;
  const start = Math.max(0, Math.min(total - 1, Math.floor(scroll / ROW_HEIGHT) - 3));
  const count = Math.min(total - start, Math.ceil(HEIGHT / ROW_HEIGHT) + 7);
  const at = (row: number) => changes[row] ?? initialTable[row];
  const values = (row: number) => vars.map((_, index) => (row >>> (vars.length - index - 1)) & 1);
  const display = (value: number) => value === 2 ? 'X' : value;
  const qm = useMemo(() => result.terms.length <= 2000 ? cubesToQm(result.terms, vars.length) : undefined, [result, vars.length]);
  const sop = useMemo(() => qm ? formatSOP(qm, vars) : '', [qm, vars]);
  const download = async () => {
    setExporting(true);
    const parts = [['Índice', ...vars, 'F'].join(',') + '\n'];
    let chunk = '';
    for (let row = 0; row < total; row++) {
      chunk += [row, ...values(row), display(at(row))].join(',') + '\n';
      if ((row & 4095) === 4095) {
        parts.push(chunk);
        chunk = '';
        await new Promise<void>(resolve => setTimeout(resolve, 0));
      }
    }
    const url = URL.createObjectURL(new Blob([...parts, chunk], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tabla-de-verdad.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExporting(false);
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
    <p>{vars.length} variables · {spec.on.length} minterms activos · {spec.dc.length} condiciones X · {result.terms.length} términos de cobertura</p>
    {sop && <p className="break-all font-mono">{sop}</p>}
    <button type="button" className="rounded border border-line px-3 py-2" onClick={download} disabled={exporting}>{exporting ? 'Preparando CSV…' : 'Descargar CSV'}</button>
    {vars.length <= 16 && <div className="overflow-auto" style={{ maxHeight: HEIGHT }} tabIndex={0}
      role="region" aria-label="Tabla de verdad con desplazamiento" onScroll={event => setScroll(event.currentTarget.scrollTop)}>
      <table className="w-full text-center font-mono" aria-rowcount={total + 1}>
        <thead className="sticky top-0 bg-surface"><tr><th>Índice</th>{vars.map(name => <th key={name}>{name}</th>)}<th>F</th></tr></thead>
        <tbody>
          {!!start && <tr aria-hidden="true"><td colSpan={vars.length + 2} style={{ height: start * ROW_HEIGHT }} /></tr>}
          {Array.from({ length: count }, (_, i) => {
            const row = start + i;
            return <tr key={row} aria-rowindex={row + 2} style={{ height: ROW_HEIGHT }} className="border-b border-line">
              <th scope="row">{row}</th>{values(row).map((value, index) => <td key={index}>{value}</td>)}
              <td>{editable ? <button type="button" aria-label={'Salida de fila ' + row + ': ' + display(at(row))}
                className="min-h-11 min-w-11" onClick={() => setChanges(previous => ({ ...previous, [row]: (at(row) + 1) % 3 }))}>{display(at(row))}</button> : display(at(row))}</td>
            </tr>;
          })}
          {start + count < total && <tr aria-hidden="true"><td colSpan={vars.length + 2} style={{ height: (total - start - count) * ROW_HEIGHT }} /></tr>}
        </tbody>
      </table>
    </div>}
    {editable && !!Object.keys(changes).length && <button type="button" className="rounded border border-line px-3 py-2" onClick={apply}>Minimizar tabla editada</button>}
    {vars.length <= 5 && <>
      <button type="button" aria-expanded={showMap} className="rounded border border-line px-3 py-2" onClick={() => setShowMap(value => !value)}>Mapa de Karnaugh</button>
      {showMap && <KarnaughView vars={vars} minterms={spec.on} dc={spec.dc} qm={qm} />}
    </>}
  </section>;
}
