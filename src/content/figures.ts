/** Dibujos en SVG, armados como texto. Los colores salen del tema de la app. */
const svg = (w: number, h: number, label: string, body: string) =>
  `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const text = (x: number, y: number, s: string | number, cls = '') => `<text x="${x}" y="${y}" text-anchor="middle" class="${cls}">${s}</text>`;

/** Recta numérica con un salto de un número a otro. */
export function jump(from: number, to: number, min: number, max: number): string {
  const step = 320 / (max - min);
  const x = (n: number) => 20 + (n - min) * step;
  const ticks = Array.from({ length: max - min + 1 }, (_, i) => min + i)
    .map((n) => `<line x1="${x(n)}" x2="${x(n)}" y1="66" y2="76" class="eje"/>${text(x(n), 94, n, n === from || n === to ? 'fuerte' : '')}`).join('');
  const mid = (x(from) + x(to)) / 2;
  // La punta sigue la dirección con la que llega la curva.
  const angle = (Math.atan2(56, x(to) - mid) * 180) / Math.PI;
  return svg(360, 104, `Recta numérica: de ${from} a ${to}`,
    `<line x1="10" x2="350" y1="71" y2="71" class="eje"/>${ticks}
     <path d="M ${x(from)} 62 Q ${mid} 6 ${x(to)} 62" class="trazo"/>
     <path d="M 2 0 L -11 -6 L -11 6 z" transform="translate(${x(to)} 63) rotate(${angle.toFixed(1)})" class="punta"/>
     <circle cx="${x(from)}" cy="71" r="5" class="punto"/>`);
}

/** Barras partidas en pedazos iguales, una por fracción. */
export function bars(fractions: [number, number][]): string {
  const rows = fractions.map(([n, d], row) => {
    const w = 260 / d;
    const y = 8 + row * 44;
    return Array.from({ length: d }, (_, i) => `<rect x="${8 + i * w}" y="${y}" width="${w}" height="30" class="${i < n ? 'lleno' : 'vacio'}"/>`).join('')
      + text(312, y + 22, `${n}/${d}`, 'fuerte');
  }).join('');
  return svg(360, fractions.length * 44 + 4, fractions.map(([n, d]) => `${n} de ${d}`).join(', '), rows);
}

/** Potencias en escalera: cada escalón hacia abajo divide por la base. */
export function ladder(base: number): string {
  const rows: [string, string][] = [['³', `${base ** 3}`], ['²', `${base ** 2}`], ['¹', `${base}`], ['⁰', '1'], ['⁻¹', `1/${base}`], ['⁻²', `1/${base ** 2}`]];
  const x = (i: number) => 34 + i * 58;
  const y = (i: number) => 24 + i * 15;
  return svg(360, 152, `Escalera de potencias de ${base}: cada paso divide por ${base}`, rows.map(([e, v], i) =>
    `<line x1="${x(i) - 26}" x2="${x(i) + 26}" y1="${y(i) + 34}" y2="${y(i) + 34}" class="trazo"/>${text(x(i), y(i), `${base}${e}`)}${text(x(i), y(i) + 25, v, 'fuerte')}`
    + (i < rows.length - 1 ? text(x(i) + 32, y(i) + 54, `÷${base}`) : '')).join(''));
}

/** Un cuadrado de lado √n: el lado es la raíz. */
export function square(n: number): string {
  const k = Math.sqrt(n);
  const s = 110 / k;
  const cells = Array.from({ length: n }, (_, i) => `<rect x="${125 + (i % k) * s}" y="${8 + Math.floor(i / k) * s}" width="${s}" height="${s}" class="lleno"/>`).join('');
  return svg(360, 142, `Cuadrado de ${n} cuadraditos, con ${k} por lado`, `${cells}${text(180, 138, k, 'fuerte')}${text(106, 68, k, 'fuerte')}`);
}

/** Rectángulo partido: cada pedazo es un producto. Los números son el largo de cada parte. */
export function area(cols: [string, number][], rows: [string, number][], cells: string[][]): string {
  const [w, h] = [260, 118];
  const [tw, th] = [cols.reduce((s, c) => s + c[1], 0), rows.reduce((s, r) => s + r[1], 0)];
  let body = '';
  let y = 26;
  rows.forEach(([rl, rh], i) => {
    const hh = (rh / th) * h;
    let x = 62;
    cols.forEach(([cl, cw], j) => {
      const ww = (cw / tw) * w;
      body += `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" class="${(i + j) % 2 ? 'vacio' : 'lleno'}"/>`
        + `<text x="${x + ww / 2}" y="${y + hh / 2 + 6}" text-anchor="middle" class="${(i + j) % 2 ? 'fuerte' : 'sobre'}">${cells[i][j]}</text>`;
      if (i === 0) body += text(x + ww / 2, 17, cl, 'fuerte');
      x += ww;
    });
    body += text(42, y + hh / 2 + 6, rl, 'fuerte');
    y += hh;
  });
  return svg(360, 152, `Rectángulo de ${rows.map((r) => r[0]).join(' más ')} por ${cols.map((c) => c[0]).join(' más ')}, partido en ${cells.flat().join(', ')}`, body);
}

export interface Span { from: number | null; to: number | null; closedFrom?: boolean; closedTo?: boolean }

/** Un tramo de la recta. Borde lleno: incluido. Borde vacío: sin incluir. */
export function span({ from, to, closedFrom = false, closedTo = false }: Span): string {
  const ends = [from, to].filter((n): n is number => n !== null);
  const [min, max] = [Math.min(...ends, 0) - 2, Math.max(...ends, 0) + 2];
  const x = (n: number) => 24 + ((n - min) / (max - min)) * 312;
  const [a, b] = [from === null ? 10 : x(from), to === null ? 350 : x(to)];
  const marks = [...new Set([...ends, 0])].map((n) => `<line x1="${x(n)}" x2="${x(n)}" y1="28" y2="40" class="eje"/>${text(x(n), 60, n < 0 ? `–${-n}` : n, ends.includes(n) ? 'fuerte' : '')}`).join('');
  const dot = (n: number, closed: boolean) => `<circle cx="${x(n)}" cy="34" r="7" class="${closed ? 'punto' : 'hueco'}"/>`;
  const say = [from === null ? '' : `desde ${from} ${closedFrom ? 'incluido' : 'sin incluir'}`, to === null ? '' : `hasta ${to} ${closedTo ? 'incluido' : 'sin incluir'}`].filter(Boolean).join(' ');
  return svg(360, 68, `Tramo ${say}`, `<line x1="10" x2="350" y1="34" y2="34" class="eje"/>${marks}<line x1="${a}" x2="${b}" y1="34" y2="34" class="tramo"/>`
    + (from === null ? '<path d="M 4 34 l 14 -8 l 0 16 z" class="punta"/>' : dot(from, closedFrom)) + (to === null ? '<path d="M 356 34 l -14 -8 l 0 16 z" class="punta"/>' : dot(to, closedTo)));
}

/** Plano de −6 a 6: 13 cuadraditos de lado, con el origen en el centro. */
export const PLANE = { size: 338, unit: 26 };
const px = (x: number) => PLANE.size / 2 + x * PLANE.unit;
const py = (y: number) => PLANE.size / 2 - y * PLANE.unit;
export function grid([across, up]: [string, string] = ['x', 'y']): string {
  const all = Array.from({ length: 13 }, (_, i) => i - 6);
  const lines = all.map((n) => `<path d="M ${px(n)} ${py(6)} V ${py(-6)} M ${px(-6)} ${py(n)} H ${px(6)}" class="rejilla"/>`).join('');
  const marks = all.filter((n) => n !== 0 && n % 2 === 0)
    .map((n) => text(px(n), py(0) + 17, n < 0 ? `–${-n}` : n, 'marca') + text(px(0) - 13, py(n) + 5, n < 0 ? `–${-n}` : n, 'marca')).join('');
  return `${lines}<path d="M ${px(0)} 4 V ${PLANE.size - 4} M 4 ${py(0)} H ${PLANE.size - 4}" class="ejes"/>${marks}${text(PLANE.size - (across.length > 1 ? 14 : 8), py(0) - 9, across, 'fuerte')}${text(px(0) + (up.length > 1 ? 18 : 13), 15, up, 'fuerte')}`;
}
export const dot = (x: number, y: number) => `<circle cx="${px(x)}" cy="${py(y)}" r="8" class="punto"/>`;

/** El plano con puntos marcados, y el camino desde el centro si se pide. */
export function plane(points: { x: number; y: number; label: string }[], path = false, axes?: [string, string]): string {
  const roads = path ? points.map((p) => `<path d="M ${px(0)} ${py(0)} H ${px(p.x)} V ${py(p.y)}" class="trazo"/>`).join('') : '';
  const names = points.map((p) => dot(p.x, p.y) + text(px(p.x), py(p.y) + (p.y < 0 ? 28 : -14), p.label, 'fuerte')).join('');
  return svg(PLANE.size, PLANE.size, `Plano con ${points.map((p) => p.label).join(' y ')}`, grid(axes) + roads + names);
}

/** Triángulo rectángulo con sus dos lados y la distancia. */
export function triangle(across: string | number, up: string | number, far: string): string {
  return svg(360, 168, `Triángulo rectángulo: lados ${across} y ${up}, distancia ${far}`,
    `<path d="M 80 136 H 280 V 22 z" class="relleno"/><path d="M 80 136 H 280 V 22" class="trazo punteado"/><path d="M 80 136 L 280 22" class="trazo"/>
     <path d="M 264 136 v -16 h 16" class="ejes"/>${text(180, 160, across, 'fuerte')}${text(302, 84, up, 'fuerte')}${text(164, 66, far, 'fuerte')}`);
}

/** Círculo de radio 1 con un ángulo: el coseno va al costado y el seno para arriba. */
export function circle(degrees: number, label: string): string {
  const [cx, cy, r] = [180, 112, 92];
  const rad = (degrees * Math.PI) / 180;
  const [x, y] = [cx + r * Math.cos(rad), cy - r * Math.sin(rad)].map((n) => Math.round(n * 10) / 10);
  const [ax, ay] = [cx + 28 * Math.cos(rad), cy - 28 * Math.sin(rad)].map((n) => Math.round(n * 10) / 10);
  const [left, down] = [Math.cos(rad) < 0, Math.sin(rad) < 0];
  return svg(360, 224, `Círculo de radio 1 con el ángulo ${label}`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" class="ejes sin-relleno"/><path d="M ${cx - r - 14} ${cy} H ${cx + r + 14} M ${cx} ${cy - r - 14} V ${cy + r + 14}" class="ejes"/>
     <path d="M ${cx + 28} ${cy} A 28 28 0 ${degrees > 180 ? 1 : 0} 0 ${ax} ${ay}" class="trazo fino"/>
     <path d="M ${cx} ${cy} L ${x} ${y}" class="trazo"/><path d="M ${x} ${y} V ${cy}" class="trazo punteado"/><path d="M ${cx} ${cy} H ${x}" class="tramo"/>
     <circle cx="${x}" cy="${y}" r="7" class="punto"/>${text(cx + ((x - cx) / 2), cy + (down ? -12 : 22), 'coseno', 'fuerte')}
     <text x="${x + (left ? -12 : 12)}" y="${(y + cy) / 2 + 5}" text-anchor="${left ? 'end' : 'start'}" class="fuerte">seno</text>
     <text x="${x + (left ? -12 : 12)}" y="${y + (down ? 14 : -6)}" text-anchor="${left ? 'end' : 'start'}" class="fuerte">${label}</text>`);
}
