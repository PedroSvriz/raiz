import type { SkillId } from '../engine/skills';
import type { Answer } from '../math/answer';
import type { Vars } from '../math/texeval';

/** Texto con fórmulas entre $…$ y negritas entre **…**. */
export type Rich = string;
export type Difficulty = 1 | 2 | 3;
export type Mode = 'escribir' | 'papel' | 'elegir' | 'ordenar' | 'tocar';

export interface Option { id: string; text: Rich; figure?: string }

export interface Field {
  label: Rich;
  answer: Answer;
  /** Solo para elegir u ordenar. */
  options?: Option[];
  /** Solo para polinomios: lo que acompaña a cada casillero, por ejemplo ['x^2', 'x', '']. */
  terms?: string[];
  /** Solo para tocar un punto: cómo se llaman los ejes. Sin esto, x e y. */
  axes?: [string, string];
  /** Solo para elegir entre dibujos cuadrados: van de a dos. */
  pairs?: boolean;
  /** Solo para dos números: hacen falta los dos, aunque sean iguales. */
  both?: boolean;
}

export interface Step {
  shown: Rich;
  simpler: Rich;
  /** Habilidad previa en la que se apoya: se puede tocar y ver. */
  uses?: SkillId;
  ask?: { prompt: Rich; field: Field };
}

/** Una respuesta equivocada conocida, un valor por casillero. */
export interface Mistake {
  id: string;
  given: Answer[];
  message: Rich;
  /** Otros errores que en este ejercicio dan lo mismo. */
  also?: string[];
}

export interface Exercise {
  key: string;
  skill: SkillId;
  variant: string;
  difficulty: Difficulty;
  seed: number;
  prompt: Rich;
  hint: Rich;
  figure?: string;
  fields: Field[];
  steps: Step[];
  /** El paso que ya deja ver el resultado, cuando no es el último. La lección tapa desde ahí. */
  reveals?: number;
  mistakes: Mistake[];
  mode: Mode;
  /** Valores de las letras para los que valen las ecuaciones escritas. Sin esto, tienen que valer siempre. */
  at?: Vars[];
}

export interface Generator {
  variant: string;
  make(seed: number, difficulty: Difficulty): Exercise;
  /** Comprueba el resultado por un camino distinto al de `make`. */
  verify(ex: Exercise): boolean;
}

export interface Card { body: Rich; figure?: string; at?: Vars[] }

export interface SkillContent {
  id: SkillId;
  cards: Card[];
  worked: [Exercise, Exercise];
  generators: Generator[];
  mistakeNames: Record<string, string>;
}
