export type SkillId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7' | 'B8' | 'B9' | 'B10' | 'B11' | 'B12' | 'B13' | 'B14';
export interface Skill { id: SkillId; name: string; needs: SkillId[] }

export const SKILLS: Skill[] = [
  { id: 'B1', name: 'Números con signo y orden de las cuentas', needs: [] },
  { id: 'B2', name: 'Fracciones', needs: ['B1'] },
  { id: 'B3', name: 'Potencias', needs: ['B2'] },
  { id: 'B4', name: 'Raíces', needs: ['B3'] },
  { id: 'B5', name: 'Juntar términos y distribuir', needs: ['B1'] },
  { id: 'B6', name: 'Cuadrado de un binomio', needs: ['B5'] },
  { id: 'B7', name: 'Factorear', needs: ['B6'] },
  { id: 'B8', name: 'Ecuaciones lineales', needs: ['B2', 'B5'] },
  { id: 'B9', name: 'Ecuaciones con fracciones', needs: ['B8'] },
  { id: 'B10', name: 'Ecuaciones cuadráticas', needs: ['B4', 'B6'] },
  { id: 'B11', name: 'Simplificar con letras', needs: ['B3', 'B5'] },
  { id: 'B12', name: 'Desigualdades e intervalos', needs: ['B8'] },
  { id: 'B13', name: 'Plano y distancias', needs: ['B4'] },
  { id: 'B14', name: 'Radianes, seno y coseno', needs: ['B2', 'B13'] },
];

const byId = new Map(SKILLS.map((s) => [s.id, s]));
export const skill = (id: SkillId): Skill => byId.get(id)!;

/** Todo lo que hace falta antes, directo e indirecto. */
export function needsAll(id: SkillId): SkillId[] {
  const out = new Set<SkillId>();
  const visit = (s: SkillId) => skill(s).needs.forEach((n) => { if (!out.has(n)) { out.add(n); visit(n); } });
  visit(id);
  return [...out];
}
