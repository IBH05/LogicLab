/* Efectos de corriente sobre un lienzo de 900 × 440: electrones, arcos y chispas. */
export const POINTS = {
  a: [[150, 110], [245, 110], [305, 170], [390, 170]],
  b: [[150, 330], [245, 330], [305, 270], [390, 270]],
  out: [[540, 220], [610, 220], [650, 296], [726, 296]],
};

export type Current = { flowA: number; flowB: number; output: number; chip: boolean; lit: boolean };

/** Punto situado a una fracción t del recorrido. */
function along(points: number[][], t: number) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let rest = t * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (rest <= lengths[i] || i === lengths.length - 1) {
      const f = lengths[i] ? rest / lengths[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f];
    }
    rest -= lengths[i];
  }
  return points[0];
}

function bolt(c: CanvasRenderingContext2D, from: number[], to: number[], jitter: number) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  const points = [from];
  for (let i = 1; i < 7; i++) {
    const offset = (Math.random() - 0.5) * jitter;
    points.push([from[0] + dx * i / 7 - dy / length * offset, from[1] + dy * i / 7 + dx / length * offset]);
  }
  points.push(to);
  for (const [color, width] of [['rgba(99,102,241,0.35)', 7], ['#06b6d4', 2.6], ['#ffffff', 1]] as const) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke();
  }
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const glow = c.createRadialGradient(x, y, 0, x, y, radius * 3);
  glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.3, color); glow.addColorStop(1, 'rgba(34,211,238,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(x, y, radius * 3, 0, Math.PI * 2); c.fill();
}

export function drawCurrent(c: CanvasRenderingContext2D, time: number, state: Current) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [points, flow] of [[POINTS.a, state.flowA], [POINTS.b, state.flowB], [POINTS.out, state.output]] as const) {
    if (!flow) continue;
    for (let i = 0; i < 6; i++) {
      const t = (time / 1100 + i / 6) % 1;
      if (t <= flow) { const [x, y] = along(points, t); dot(c, x, y, 3.2, '#22d3ee'); }
    }
    // Frente de la señal: destello y arcos mientras avanza.
    const head = along(points, flow);
    if (flow < 1) {
      dot(c, head[0], head[1], 9, '#22d3ee');
      for (let i = 0; i < 3; i++) bolt(c, head, [head[0] + (Math.random() - 0.5) * 90, head[1] + (Math.random() - 0.5) * 90], 22);
      bolt(c, along(points, Math.max(0, flow - 0.22)), head, 28);
    } else if (Math.sin(time / 230 + points[0][1]) > 0.55) {
      bolt(c, along(points, 0.15 + (time / 900 % 0.5)), along(points, 0.45 + (time / 900 % 0.5)), 24);
    }
  }
  if (state.chip) for (const y of [170, 270]) if (Math.random() > 0.55) bolt(c, [366, y], [396, y + (Math.random() - 0.5) * 36], 18);
  if (state.lit) for (let i = 0; i < 14; i++) {
    const angle = i / 14 * Math.PI * 2 + time / 2600;
    const reach = 108 + Math.sin(time / 260 + i * 2) * 14;
    c.strokeStyle = 'rgba(234,179,8,0.7)'; c.lineWidth = 4; c.beginPath();
    c.moveTo(760 + Math.cos(angle) * 92, 178 + Math.sin(angle) * 92);
    c.lineTo(760 + Math.cos(angle) * reach, 178 + Math.sin(angle) * reach); c.stroke();
  }
}
