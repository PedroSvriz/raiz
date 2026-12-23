import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SKILLS, skill } from '../../src/engine/skills';
import { GLYPH, GROUPS, groupOf } from '../../src/ui/groups';

const order = GROUPS.flatMap((g) => g.skills);

test('cada tema está en un solo grupo y tiene su símbolo', () => {
  expect([...order].sort()).toEqual(SKILLS.map((s) => s.id).sort());
  for (const id of order) expect(GLYPH[id].length).toBeGreaterThan(0);
  expect(groupOf('B11')).toBe('letras');
});
test('cada grupo tiene su tono', () => {
  const css = readFileSync('src/ui/theme.css', 'utf8');
  for (const g of GROUPS) expect(css).toContain(`[data-grupo='${g.id}'] { --tono: var(--g-${g.id}); }`);
});
test('en el camino, ningún tema aparece antes que los que necesita', () => {
  for (const [i, id] of order.entries()) for (const n of skill(id).needs) expect(order.indexOf(n), `${id} necesita ${n}`).toBeLessThan(i);
});
