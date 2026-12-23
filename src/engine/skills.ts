export type SkillId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7' | 'B8' | 'B9' | 'B10' | 'B11' | 'B12' | 'B13' | 'B14'
  | 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9' | 'C10';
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
  { id: 'C1', name: 'El número i', needs: ['B4', 'B5'] },
  { id: 'C2', name: 'Sumar y multiplicar complejos', needs: ['C1', 'B6'] },
  { id: 'C3', name: 'Conjugado y división', needs: ['C2'] },
  { id: 'C4', name: 'El plano complejo y el módulo', needs: ['C1', 'B13'] },
  { id: 'C9', name: 'Regiones del plano', needs: ['C4', 'B12'] },
  { id: 'C5', name: 'El argumento', needs: ['C4', 'B14'] },
  { id: 'C6', name: 'Forma exponencial', needs: ['C5'] },
  { id: 'C7', name: 'Multiplicar y elevar en forma exponencial', needs: ['C2', 'C6'] },
  { id: 'C8', name: 'Raíces de un complejo', needs: ['C7'] },
  { id: 'C10', name: 'Ecuaciones con solución compleja', needs: ['C2', 'B10'] },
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
