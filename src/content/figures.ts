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
