import { describe, expect, test } from 'vitest';
import { type Cond, condTex, inside, region } from '../../src/content/region';

const disk = (op: Cond['op'], r: number, x = 0, y = 0): Cond => ({ kind: 'disco', op, x, y, r });
/** ¿El dibujo pinta ese punto? Se cuenta con los contornos del propio dibujo (regla par-impar). */
function painted(svg: string, [x, y]: [number, number]): boolean {
  const d = /class="zona"[^>]* d="([^"]*)"|d="([^"]*)"[^>]* class="zona"/.exec(svg)!;
  const [px, py] = [90 + 16 * x, 90 - 16 * y];
  let odd = false;
  for (const ring of (d[1] ?? d[2]).split('Z').filter((s) => s.trim())) {
    const pts = [...ring.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length];
      if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) odd = !odd;
    });
  }
  return odd;
}

describe('regiones del plano', () => {
  test('cómo se escriben', () => {
    expect(condTex(disk('<', 3))).toBe('|z| < 3');
    expect(condTex(disk('>=', 2, 1, -3))).toBe(String.raw`|z - 1 + 3i| \ge 2`);
    expect(condTex({ kind: 're', op: '>', v: 1 })).toBe(String.raw`\operatorname{Re}(z) > 1`);
    expect(condTex({ kind: 'im', op: '<=', v: -2 })).toBe(String.raw`\operatorname{Im}(z) \le -2`);
  });
  test('el borde solo entra con «o igual»', () => {
    expect(inside([disk('<', 5)], [3, 4])).toBe(false);
    expect(inside([disk('<=', 5)], [3, 4])).toBe(true);
    expect(inside([disk('<', 5), { kind: 're', op: '>', v: 3 }], [3, 1])).toBe(false);
  });
  const cases: Cond[][] = [
    [disk('<', 3)], [disk('>=', 2)], [disk('<=', 2, 1, -2)], [{ kind: 're', op: '>', v: 1 }], [{ kind: 'im', op: '<=', v: -2 }],
    [disk('<', 4), { kind: 're', op: '<', v: -1 }], [disk('>', 3), { kind: 'im', op: '>=', v: 1 }], [disk('<=', 4), disk('>', 2)], [disk('<', 3), { kind: 'im', op: '>', v: 0 }],
  ];
  test.each(cases.map((c) => [c.map(condTex).join(' y '), c] as const))('el dibujo de %s pinta justo lo que cumple', (_, conds) => {
    const svg = region(conds);
    for (let x = -4.63; x < 5; x += 0.71) for (let y = -4.57; y < 5; y += 0.67) expect(painted(svg, [x, y]), `${x} ${y}`).toBe(inside(conds, [x, y]));
  });
  test('línea cortada si el borde no entra', () => {
    expect(region([disk('<', 3)])).toContain('punteado');
    expect(region([disk('<=', 3)])).not.toContain('punteado');
  });
});
