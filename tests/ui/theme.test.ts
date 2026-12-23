import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const css = readFileSync('src/ui/theme.css', 'utf8');
const vars = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`falta ${selector}`);
  return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6})/g)].map((m) => [m[1], m[2]]));
};
const light = (hex: string) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const GROUPS = ['numeros', 'potencias', 'letras', 'ecuaciones', 'plano', 'complejos', 'giros'];
const COLORS = ['coral', 'cielo', 'lila', 'miel', 'rosa'];

describe.each([['claro', ':root', ''], ['oscuro', "[data-tema='oscuro']", "[data-tema='oscuro']"]])('tema %s: todo se lee', (_, base, prefix) => {
  const v = vars(base);
  test('textos comunes', () => {
    for (const text of ['tinta', 'suave', 'acento', 'error', 'ayuda']) for (const back of ['fondo', 'panel']) expect(contrast(v[text], v[back]), `${text} sobre ${back}`).toBeGreaterThan(4.5);
    expect(contrast(v['sobre-acento'], v.acento)).toBeGreaterThan(4.5);
  });
  test.each(GROUPS)('grupo %s', (g) => {
    for (const back of ['fondo', 'panel']) expect(contrast(v[`g-${g}`], v[back])).toBeGreaterThan(4.5);
    expect(contrast(v['sobre-tono'], v[`g-${g}`])).toBeGreaterThan(4.5);
  });
  test.each(COLORS)('sorpresa %s', (c) => {
    const s = vars(`${prefix}[data-color='${c}']`);
    expect(contrast(s.acento, v.fondo)).toBeGreaterThan(4.5);
    expect(contrast(s['sobre-acento'], s.acento)).toBeGreaterThan(4.5);
  });
});
