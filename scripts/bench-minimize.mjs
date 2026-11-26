import os from 'node:os';
import { minimize } from '../src/logic/minimize.ts';

console.log(process.version + ' · ' + os.platform() + ' ' + os.arch() + ' · ' + os.cpus()[0].model);
console.log('| Variables | Densidad | Mediana ms | Máximo ms | Método | Agotados / 5 |');
console.log('| ---: | ---: | ---: | ---: | --- | ---: |');
for (const n of [8, 10, 12, 14, 16, 18, 20]) {
  for (const density of [0.25, 0.5, 0.75]) {
    const times = [];
    const methods = new Set();
    let expired = 0;
    for (let run = 0; run < 5; run++) {
      let seed = 39813 + n * 17 + run;
      const on = [];
      for (let row = 0; row < 2 ** n; row++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        if (seed / 2 ** 32 < density) on.push(row);
      }
      const result = minimize({ vars: Array.from({ length: n }, (_, i) => 'V' + i), on, dc: [] });
      times.push(result.stats.elapsedMs);
      methods.add(result.method);
      if (result.timedOut) expired++;
    }
    times.sort((a, b) => a - b);
    console.log('| ' + [n, density, times[2].toFixed(2), times[4].toFixed(2), [...methods].join(', '), expired].join(' | ') + ' |');
  }
}
