import type { SkillId } from '../engine/skills';
import { type Answer, check } from '../math/answer';
import { type Rat, rat, toTex } from '../math/rational';
import { type Vars, formulas } from '../math/texeval';
import type { Difficulty, Exercise, Field, Generator, Mistake, Mode, Rich, Step } from './types';

/** Plantilla que deja las barras de LaTeX como están. */
export const T = String.raw;

export const num = (value: Rat | number, simplest = false): Answer => ({
  kind: 'rat', value: typeof value === 'number' ? rat(value) : value, ...(simplest ? { simplest } : {}),
});
export const field = (label: Rich, answer: Answer): Field => ({ label, answer });
export const choose = (label: Rich, id: string, options: Record<string, Rich>): Field => ({
  label, answer: { kind: 'choice', id }, options: Object.entries(options).map(([k, text]) => ({ id: k, text })),
});

/** Un número entre paréntesis si es negativo. */
export const par = (n: number): string => (n < 0 ? `(${n})` : String(n));
/** Un término que sigue a otro: «+ 3» o «- 3». */
export const plus = (n: number): string => (n < 0 ? `- ${-n}` : `+ ${n}`);
/** Fracción escrita tal cual, sin simplificar. */
export const frac = (n: number | string, d: number | string): string => T`\frac{${n}}{${d}}`;
export const tex = toTex;

/** Polinomio de mayor a menor grado, sin ceros ni unos de más. */
export function polyTex(coefs: (number | Rat)[], letter = 'x'): string {
  const parts: string[] = [];
  coefs.forEach((c, i) => {
    const r = typeof c === 'number' ? rat(c) : c;
    if (r.n === 0) return;
    const deg = coefs.length - 1 - i;
    const abs = toTex(rat(Math.abs(r.n), r.d));
    const body = deg === 0 ? abs : `${abs === '1' ? '' : abs}${letter}${deg > 1 ? `^{${deg}}` : ''}`;
    parts.push(parts.length === 0 ? `${r.n < 0 ? '-' : ''}${body}` : `${r.n < 0 ? '-' : '+'} ${body}`);
  });
  return parts.length ? parts.join(' ') : '0';
}

export interface Parts {
  prompt: Rich;
  hint: Rich;
  fields: Field[];
  steps: Step[];
  /** null: ese error no se puede cometer con estos números. */
  mistakes: (Mistake | null | false)[];
  mode?: Mode;
  /** Paso que ya deja ver el resultado, si no es el último. */
  reveals?: number;
  figure?: string;
  at?: Vars[];
}

/** Arma el ejercicio y descarta los errores que darían bien de casualidad o repetirían a otro. */
export function exercise(skill: SkillId, variant: string, difficulty: Difficulty, seed: number, p: Parts): Exercise {
  const same = (a: Answer[], b: Answer[]) => a.every((x, i) => check(x, b[i]) !== 'mal');
  const right = p.fields.map((f) => f.answer);
  const mistakes: Mistake[] = [];
  for (const m of p.mistakes) {
    if (!m || same(right, m.given)) continue;
    const twin = mistakes.find((o) => same(o.given, m.given));
    if (!twin) mistakes.push({ ...m });
    else if (twin.id !== m.id) twin.also = [...(twin.also ?? []), m.id];
  }
  return {
    key: `${skill}/${variant}/${difficulty}/${seed}`, skill, variant, difficulty, seed,
    prompt: p.prompt, hint: p.hint, fields: p.fields, steps: p.steps, mistakes, mode: p.mode ?? 'escribir',
    ...(p.reveals === undefined ? {} : { reveals: p.reveals }),
    ...(p.figure ? { figure: p.figure } : {}), ...(p.at ? { at: p.at } : {}),
  };
}

/** Semilla propia de cada variante y dificultad, para que no salgan ejercicios hermanados. */
export const mix = (seed: number, ...salt: (string | number)[]): number => {
  let h = seed ^ 0x9e3779b9;
  for (const ch of salt.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h >>> 0;
};

/** Huella corta de un enunciado: permite reconocerlo sin tenerlo escrito. */
export const fingerprint = (text: string): string => {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(16);
};
/** Huella de los datos: las dos primeras fórmulas, sin las letras sueltas. No mira qué se pregunta con ellos. */
export const dataPrint = (text: string): string => fingerprint(formulas(text).filter((f) => f.length > 1).slice(0, 2).join());
/** Enunciados, o sus datos, de parciales reales que el sorteo podría repetir justo. */
export const REAL: string[] = [
  '8a4e895f', 'e9073407', 'fc8180c7',
  '3168c254', 'a0ff7d45', 'c7731c89', '2d531d21', 'c898b95a', 'a1d71858', 'fb6b8b49', 'e802316a',
];

/** Si sale justo un enunciado real, sortea otro. */
export const notReal = (g: Generator, real = REAL): Generator => ({
  ...g,
  make(seed, d) {
    const first = g.make(seed, d);
    let ex = first;
    const known = ({ prompt }: Exercise) => real.includes(fingerprint(prompt)) || real.includes(dataPrint(prompt));
    for (let i = 1; known(ex); i++) ex = g.make(mix(seed, 'otro', i), d);
    return { ...ex, seed, key: first.key };
  },
});
