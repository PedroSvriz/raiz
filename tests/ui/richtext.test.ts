import { describe, expect, test } from 'vitest';
import { REGISTRY } from '../../src/content/registry';
import { parseRich, texToHtml } from '../../src/ui/rich';

describe('texto con fórmulas', () => {
  test('separa texto, negrita y fórmulas', () => {
    expect(parseRich('Da $\\frac{1}{2}$, **no** más.')).toEqual([
      { type: 'text', text: 'Da ' }, { type: 'tex', text: '\\frac{1}{2}' }, { type: 'text', text: ', ' }, { type: 'bold', text: 'no' }, { type: 'text', text: ' más.' },
    ]);
  });
  test('una negrita puede tener una fórmula adentro', () => {
    expect(parseRich('**Si $x = 2$, listo**')).toEqual([
      { type: 'bold', text: 'Si ' }, { type: 'tex', text: 'x = 2' }, { type: 'bold', text: ', listo' },
    ]);
  });
  test('todas las fórmulas del contenido se dibujan sin error', () => {
    const seen = new Set<string>();
    const add = (t: string) => parseRich(t).forEach((p) => p.type === 'tex' && seen.add(p.text));
    for (const c of Object.values(REGISTRY)) {
      c.cards.forEach((k) => add(k.body));
      for (const g of c.generators) for (const d of [1, 2, 3] as const) for (let seed = 1; seed <= 15; seed++) {
        const e = g.make(seed, d);
        [e.prompt, e.hint, ...e.steps.flatMap((s) => [s.shown, s.simpler, s.ask?.prompt ?? '']), ...e.mistakes.map((m) => m.message),
          ...e.fields.flatMap((f) => [f.label, ...(f.options ?? []).map((o) => o.text)])].forEach(add);
      }
    }
    expect(seen.size).toBeGreaterThan(100);
    for (const t of seen) expect(texToHtml(t, false), t).not.toContain('katex-error');
  });
});

test('una fórmula larga nunca se parte adentro de un paréntesis', () => {
  const pieces = (tex: string) => texToHtml(tex, false).split('class="katex-base"').length - 1;
  expect(pieces('(x + 2)')).toBe(1);
  expect(pieces('(x + 2)^2 = 9')).toBe(2);
  expect(pieces(String.raw`\cos\left(\frac{\pi}{3} + 1\right)`)).toBe(1);
  expect(texToHtml(String.raw`((x + 2)^2 - 1)`, false)).not.toContain('katex-error');
});
