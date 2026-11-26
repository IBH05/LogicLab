export {};

const port = self as unknown as {
  postMessage(file: Blob): void;
  onmessage: (event: MessageEvent<{ vars: string[]; table: Uint8Array }>) => void;
};

port.onmessage = ({ data: { vars, table } }) => {
  const parts = [['Índice', ...vars, 'F'].join(',') + '\n'];
  let block = '';
  for (let row = 0; row < table.length; row++) {
    const inputs = vars.map((_, index) => (row >>> (vars.length - index - 1)) & 1);
    block += [row, ...inputs, table[row] === 2 ? 'X' : table[row]].join(',') + '\n';
    if ((row & 4095) === 4095) { parts.push(block); block = ''; }
  }
  port.postMessage(new Blob([...parts, block], { type: 'text/csv;charset=utf-8' }));
};
