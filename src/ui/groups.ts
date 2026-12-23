import type { SkillId } from '../engine/skills';

/** Los tramos del camino. El color de cada uno acompaña desde el camino hasta el ejercicio (theme.css, data-grupo). */
export const GROUPS: { id: string; name: string; skills: SkillId[] }[] = [
  { id: 'numeros', name: 'Números', skills: ['B1', 'B2'] },
  { id: 'potencias', name: 'Potencias y raíces', skills: ['B3', 'B4'] },
  { id: 'letras', name: 'Letras', skills: ['B5', 'B6', 'B7', 'B11'] },
  { id: 'ecuaciones', name: 'Ecuaciones', skills: ['B8', 'B9', 'B10', 'B12'] },
  { id: 'plano', name: 'Plano y ángulos', skills: ['B13', 'B14'] },
  { id: 'complejos', name: 'Números complejos', skills: ['C1', 'C2', 'C3', 'C4', 'C9'] },
  { id: 'giros', name: 'Complejos que giran', skills: ['C5', 'C6', 'C7', 'C8', 'C10'] },
];
export const groupOf = (id: SkillId): string => GROUPS.find((g) => g.skills.includes(id))!.id;

/** Lo que se ve adentro de cada parada. */
export const GLYPH: Record<SkillId, string> = {
  B1: '±', B2: '½', B3: '2³', B4: '√', B5: '2x', B6: '( )²', B7: '( )( )', B8: 'x =', B9: 'x/2', B10: 'x²', B11: 'aᵇ', B12: '≤', B13: '(x, y)', B14: 'π',
  C1: 'i', C2: 'z·w', C3: 'z/w', C4: '|z|', C9: '|z|<r', C5: 'arg', C6: 'eⁱᶿ', C7: 'zⁿ', C8: '√z', C10: 'z²',
};
