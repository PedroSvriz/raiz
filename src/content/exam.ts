import type { SkillId } from '../engine/skills';
import { REGISTRY } from './registry';
import type { Exercise, Generator } from './types';

export type ItemId = '1a' | '1b' | '1c' | '2a' | '2b' | '3a' | '3b' | '3c';
export interface ExamItem {
  id: ItemId;
  /** Qué pide, con palabras propias. */
  asks: string;
  /** Lo que hace falta saber; la última es la principal. */
  skills: string[];
  /** null si esa parte todavía no está en la app. */
  generator: Generator | null;
}

const from = (id: SkillId, variant: string): Generator => REGISTRY[id]!.generators.find((g) => g.variant === variant)!;

/** La forma del parcial modelo: 8 ítems, y con 4 se aprobaba. */
export const EXAM: { needed: 4; items: ExamItem[] } = {
  needed: 4,
  items: [
    { id: '1a', asks: 'Hallar un número para que una ecuación tenga cierta solución', skills: ['B2', 'B8', 'B9'], generator: from('B9', 'parametro') },
    { id: '1b', asks: 'Todas las soluciones de una cuadrática desordenada', skills: ['B5', 'B6', 'B10'], generator: from('B10', 'parcial') },
    { id: '1c', asks: 'Simplificar potencias con letras y decir para qué valores vale', skills: ['B3', 'B11'], generator: from('B11', 'parcial') },
    { id: '2a', asks: 'Pasar un número complejo a forma exponencial', skills: ['B14', 'C4', 'C5', 'C6'], generator: null },
    { id: '2b', asks: 'Dibujar una región del plano y ver si un número está adentro', skills: ['B12', 'C4', 'C9'], generator: null },
    { id: '3a', asks: 'Verdadero o falso: el argumento de un producto', skills: ['C2', 'C5', 'C7'], generator: null },
    { id: '3b', asks: 'Verdadero o falso: la solución de una ecuación con potencia', skills: ['C7', 'C8'], generator: null },
    { id: '3c', asks: 'Verdadero o falso: módulo y argumento de una potencia', skills: ['C4', 'C5', 'C7'], generator: null },
  ],
};
/** Los que ya se pueden practicar acá. */
export const READY_ITEMS = EXAM.items.filter((i): i is ExamItem & { generator: Generator } => i.generator !== null);
export const mainSkill = (i: ExamItem) => i.skills[i.skills.length - 1] as SkillId;

/** A qué ítem del parcial se parece un ejercicio. Solo cuenta entero y en su versión difícil. */
export function itemOf(ex: Exercise): ItemId | null {
  if (ex.difficulty !== 3 || !['escribir', 'papel'].includes(ex.mode)) return null;
  return READY_ITEMS.find((i) => mainSkill(i) === ex.skill && i.generator.variant === ex.variant)?.id ?? null;
}
