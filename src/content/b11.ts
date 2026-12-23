import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { evalTex, formulas } from '../math/texeval';
import { rat } from '../math/rational';
import { T, choose, exercise, field, mix, notReal, num, par } from './build';
import { monoTex } from './show';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent, Step } from './types';
import { sameMono } from './verify';

type Exps = Record<string, number>;
type Mono = Extract<Answer, { kind: 'mono' }>;
const mono = (coef: number, exps: Exps): Mono => ({ kind: 'mono', coef: rat(coef), exps });
const tx = (coef: number, exps: Exps) => monoTex(rat(coef), exps);
const each = (exps: Exps, f: (l: string) => string) => Object.keys(exps).map(f).join(' y ');

/** (c₁aᵐbⁿ)·(c₂aᵖbᵠ) */
function producto(c1: number, e1: Exps, c2: number, e2: Exps, d: Difficulty, seed: number): Exercise {
  const letters = Object.keys(e1);
  const map = (f: (l: string) => number): Exps => Object.fromEntries(letters.map((l) => [l, f(l)]));
  const sum = map((l) => e1[l] + e2[l]);
  const expr = T`${tx(c1, e1)} \cdot ${c2 < 0 ? `(${tx(c2, e2)})` : tx(c2, e2)}`;
  return exercise('B11', 'producto', d, seed, {
    prompt: T`Escribilo lo más simple posible: $${expr}$`,
    hint: 'Números con números, y cada letra con la suya. Los exponentes de la misma letra se suman.',
    fields: [field('', mono(c1 * c2, sum))],
    steps: [
      { shown: T`Los números: $${c1} \cdot ${par(c2)} = ${c1 * c2}$`, simpler: 'El orden no importa en una multiplicación, así que agrupamos los números primero.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${c1} \cdot ${par(c2)}$?`, field: field('', num(c1 * c2)) } },
      {
        shown: `Cada letra suma sus exponentes: ${each(sum, (l) => T`en $${l}$, $${e1[l]} + ${par(e2[l])} = ${sum[l]}$`)}`,
        simpler: T`$a^2 \cdot a^3$ son 2 veces $a$ y 3 veces más: 5 en total.`,
        uses: 'B3',
        ask: { prompt: T`¿Qué exponente le queda a $a$?`, field: field('', num(sum.a)) },
      },
      { shown: T`Queda $${tx(c1 * c2, sum)}$`, simpler: 'Escribimos el número y después cada letra con su exponente.' },
    ],
    mistakes: [
      { id: 'multiplica-exp', given: [mono(c1 * c2, map((l) => e1[l] * e2[l]))], message: 'Multiplicaste los exponentes. Al multiplicar la misma letra, los exponentes se suman.' },
      { id: 'suma-coef', given: [mono(c1 + c2, sum)], message: 'Las letras están bien. Los números se multiplican, no se suman.' },
    ],
  });
}

/** (c·k)aᵐbⁿ / (k·aᵖbᵠ) */
function cociente(c: number, k: number, up: Exps, down: Exps, d: Difficulty, seed: number): Exercise {
  const letters = Object.keys(up);
  const map = (f: (l: string) => number): Exps => Object.fromEntries(letters.map((l) => [l, f(l)]));
  const res = map((l) => up[l] - down[l]);
  const expr = T`\frac{${tx(c * k, up)}}{${tx(k, down)}}`;
  const negative = letters.some((l) => down[l] < 0);
  return exercise('B11', 'cociente', d, seed, {
    prompt: T`Escribilo lo más simple posible: $${expr}$`,
    hint: 'Dividí los números. En cada letra, al exponente de arriba restale el de abajo.',
    fields: [field('', mono(c, res))],
    steps: [
      { shown: T`Los números: $${c * k} \div ${par(k)} = ${c}$`, simpler: 'Los números se dividen entre ellos, como siempre.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${c * k} \div ${par(k)}$?`, field: field('', num(c)) } },
      {
        shown: `En cada letra, arriba menos abajo: ${each(res, (l) => T`en $${l}$, $${up[l]} - ${par(down[l])} = ${res[l]}$`)}`,
        simpler: negative ? 'Restar un exponente negativo es sumar, igual que con cualquier número.' : 'Cada letra de abajo tacha una de arriba. Por eso se resta.',
        uses: 'B3',
        ask: { prompt: T`¿Qué exponente le queda a $a$? $${up.a} - ${par(down.a)}$`, field: field('', num(res.a)) },
      },
      { shown: T`Queda $${tx(c, res)}$`, simpler: 'Escribimos el número y después cada letra con su exponente.' },
    ],
    mistakes: [
      negative && { id: 'resta-negativo', given: [mono(c, map((l) => up[l] - Math.abs(down[l])))], message: 'Ojo con el exponente negativo de abajo: restar un negativo es sumar.' },
      !negative && { id: 'suma-al-dividir', given: [mono(c, map((l) => up[l] + down[l]))], message: 'Sumaste los exponentes. Eso es al multiplicar: al dividir se restan.' },
      { id: 'resta-coef', given: [mono(c * k - k, res)], message: 'Las letras están bien. Los números se dividen, no se restan.' },
      { id: 'abajo-menos-arriba', given: [mono(c, map((l) => down[l] - up[l]))], message: 'Restaste al revés. Es el exponente de arriba menos el de abajo.' },
    ],
  });
}

const DOMAIN = { ambas: T`$a \neq 0$ y $b \neq 0$`, a: T`Solo $a \neq 0$`, b: T`Solo $b \neq 0$`, libre: 'Para cualquier valor' };

export interface Shape { out: ['a' | 'b', number] | null; k: number; m: number; n: number; p: number; r: number; s: number; t: number }

/** La forma del ítem 1c: outᵠ·(k·aᵐ·bⁿ)ᵖ / (aʳ·bˢ)ᵗ, y para qué valores tiene sentido. */
export function parcial({ out, k, m, n, p, r, s, t }: Shape, d: Difficulty, seed: number): Exercise {
  const letters = [m !== 0 || r !== 0 || out?.[0] === 'a' ? 'a' : '', n !== 0 || s !== 0 || out?.[0] === 'b' ? 'b' : ''].filter(Boolean);
  const pick = (a: number, b: number): Exps => Object.fromEntries(letters.map((l) => [l, l === 'a' ? a : b]));
  const extra = pick(out?.[0] === 'a' ? out[1] : 0, out?.[0] === 'b' ? out[1] : 0);
  const up = pick(m * p, n * p);
  const down = pick(r * t, s * t);
  const add = (x: Exps, y: Exps, f = 1): Exps => Object.fromEntries(letters.map((l) => [l, x[l] + f * y[l]]));
  const top = add(up, extra);
  const res = add(top, down, -1);
  const coef = k ** p;
  const inner = tx(k, pick(m, n));
  const denominator = tx(1, pick(r, s));
  const outTex = out ? T`${out[0]}^{${out[1]}} \cdot ` : '';
  const bottom = t === 1 ? denominator : /^[a-z]$/.test(denominator) ? `${denominator}^{${t}}` : `(${denominator})^{${t}}`;
  const expr = T`\frac{${outTex}(${inner})^{${p}}}{${bottom}}`;
  // Una letra no puede ser cero si está dividiendo o tiene exponente negativo en algún lado.
  const banned = letters.filter((l) => (l === 'a' ? r !== 0 || m < 0 || (out?.[0] === 'a' && out[1] < 0) : s !== 0 || n < 0 || (out?.[0] === 'b' && out[1] < 0)));
  const domain = banned.length === 2 ? 'ambas' : banned.length === 1 ? banned[0] : 'libre';
  const why = domain === 'ambas' ? T`Las dos letras dividen en algún lado, así que ninguna puede ser cero.` : T`$${domain}$ está dividiendo, así que no puede ser cero.`;
  const options = letters.length === 2 ? DOMAIN : { a: DOMAIN.a.replace('Solo ', ''), libre: DOMAIN.libre, uno: T`$a \neq 1$` };
  const dom = choose('¿Para qué valores vale?', domain, options);
  const domAnswer = dom.answer;
  const steps: Step[] = [
    {
      shown: T`Arriba, el exponente les toca a todos: $(${inner})^{${p}} = ${tx(coef, up)}$`,
      simpler: T`También al ${k}: $${k}^{${p}} = ${coef}$. En las letras, los exponentes se multiplican.`,
      uses: 'B3',
      ask: { prompt: T`¿Cuánto da $${k}^{${p}}$?`, field: field('', num(coef)) },
    },
  ];
  if (t !== 1) steps.push({
    shown: T`Abajo, lo mismo: $${bottom} = ${tx(1, down)}$`,
    simpler: 'Potencia de potencia: los exponentes se multiplican, cuidando los signos.',
    uses: 'B3',
    ask: { prompt: T`¿Cuánto da $${r !== 0 ? r : s} \cdot ${t}$?`, field: field('', num((r !== 0 ? r : s) * t)) },
  });
  if (out) steps.push({
    shown: T`Juntamos lo de arriba: $${outTex}${tx(coef, up)} = ${tx(coef, top)}$`,
    simpler: 'Al multiplicar la misma letra, los exponentes se suman.',
    uses: 'B3',
    ask: { prompt: T`En $${out[0]}$, ¿cuánto da $${out[1]} + ${par(up[out[0]])}$?`, field: field('', num(top[out[0]])) },
  });
  const dividing = letters.filter((l) => down[l] !== 0);
  steps.push(
    {
      shown: `Arriba menos abajo: ${dividing.map((l) => T`en $${l}$, $${top[l]} - ${par(down[l])} = ${res[l]}$`).join(' y ')}. Queda $${tx(coef, res)}$`,
      simpler: 'Restar un exponente negativo es sumar. Lo que no está abajo queda igual.',
      uses: 'B1',
      ask: { prompt: T`En $${dividing[0]}$, ¿cuánto da $${top[dividing[0]]} - ${par(down[dividing[0]])}$?`, field: field('', num(res[dividing[0]])) },
    },
    { shown: why, simpler: 'Mirá el enunciado, no el resultado. Dividir por cero no existe, y un exponente negativo también es dividir.', ask: { prompt: '¿Para qué valores vale?', field: dom } },
  );
  const missing = (l: string) => ((l === 'a' ? r : s) !== 0 ? T`Falta la $${l}$: está abajo, y no se puede dividir por cero.` : T`Falta la $${l}$: un exponente negativo también es dividir.`);
  const right = mono(coef, res);
  const wrong = (id: string, a: Mono, message: string): Mistake => ({ id, given: [a, domAnswer], message });
  return exercise('B11', 'parcial', d, seed, {
    prompt: T`Simplificá y decí para qué valores vale: $${expr}$`,
    hint: 'Primero sacá los paréntesis, después juntá cada letra. Para los valores, mirá el enunciado original: nada puede dividir por cero.',
    fields: [field('', right), dom],
    steps,
    mistakes: [
      wrong('coef-sin-elevar', mono(k, res), T`Las letras están bien. El ${k} también está adentro del paréntesis: va elevado a la ${p}.`),
      wrong('coef-por-exp', mono(k * p, res), T`$${k}^{${p}}$ no es $${k} \cdot ${p}$: es ${k} multiplicado por sí mismo ${p} veces.`),
      Object.values(down).some((e) => e < 0) && wrong('resta-negativo', mono(coef, Object.fromEntries(letters.map((l) => [l, top[l] - Math.abs(down[l])]))), 'Ojo con el exponente negativo de abajo: restar un negativo es sumar.'),
      { id: 'dominio-libre', given: [right, { kind: 'choice', id: 'libre' }], message: 'La simplificación está perfecta. Pero en el enunciado hay letras dividiendo, y no se puede dividir por cero.' },
      ...(domain === 'ambas' ? (['a', 'b'] as const).map((id) => ({ id: 'dominio-parcial', given: [right, { kind: 'choice' as const, id }], message: `La simplificación está perfecta. ${missing(id === 'a' ? 'b' : 'a')}` })) : []),
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'producto', verify: sameMono,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B11', 'producto', d));
      const e = () => (d === 3 ? r.pick([-5, -4, -3, -2, 2, 3, 4, 5]) : r.int(2, d === 1 ? 5 : 6));
      const c = () => (d === 1 ? 1 : r.pick([-1, 1])) * r.int(2, 7);
      for (;;) {
        const [x, y] = d === 1 ? [{ a: e() }, { a: e() }] : [{ a: e(), b: e() }, { a: e(), b: e() }];
        if (Object.keys(x).every((l) => ![0, 1].includes((x as Exps)[l] + (y as Exps)[l]))) return producto(c(), x as Exps, c(), y as Exps, d, seed);
      }
    },
  },
  {
    variant: 'cociente', verify: sameMono,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B11', 'cociente', d));
      const c = (d === 3 ? r.pick([-1, 1]) : 1) * r.int(2, 6);
      const k = r.int(2, 6);
      for (;;) {
        const up: Exps = { a: r.int(2, 8), ...(d > 1 ? { b: r.int(2, 6) } : {}) };
        const down: Exps = d === 1 ? { a: r.int(2, 6) } : { a: -r.int(2, 5), b: d === 2 ? r.int(2, 5) : -r.int(2, 5) };
        if (d === 3) up.a = -up.a;
        if (Object.keys(up).every((l) => ![0, 1].includes(up[l] - down[l])) && (d !== 1 || up.a > down.a)) return cociente(c, k, up, down, d, seed);
      }
    },
  },
  notReal({
    variant: 'parcial',
    verify: (ex) => {
      const f = formulas(ex.prompt)[0];
      // El dominio se controla evaluando en cero: si divide por cero, esa letra está prohibida.
      const breaks = (v: Record<string, number>) => { try { evalTex(f, v); return false; } catch { return true; } };
      const bad = [breaks({ a: 0, b: 1.5 }) && 'a', f.includes('b') && breaks({ a: 1.5, b: 0 }) && 'b'].filter(Boolean);
      const domain = bad.length === 2 ? 'ambas' : bad[0] || 'libre';
      const a = ex.fields[1].answer;
      return sameMono(ex) && a.kind === 'choice' && a.id === domain;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B11', 'parcial', d));
      const nz = (...xs: number[]) => r.pick(xs);
      for (;;) {
        const p = r.int(2, 4);
        const k = r.int(2, p === 4 ? 4 : 5);
        const shape: Shape = d === 1 ? { out: null, k, m: r.int(2, 4), n: 0, p, r: nz(-5, -4, -3, -2, 2, 3), s: 0, t: 1 }
          : d === 2 ? { out: null, k, m: r.int(1, 3), n: r.int(1, 3), p, r: nz(-3, -2, 2, 3), s: nz(0, 2, 3, -2), t: 1 }
            : { out: [r.pick(['a', 'b'] as const), -r.int(1, 3)], k, m: r.int(1, 3), n: r.int(1, 3), p, r: nz(-4, -3, -2, 2), s: nz(1, 2, 3), t: r.int(2, 3) };
        const a = shape.m * p - shape.r * shape.t + (shape.out?.[0] === 'a' ? shape.out[1] : 0);
        const b = shape.n * p - shape.s * shape.t + (shape.out?.[0] === 'b' ? shape.out[1] : 0);
        const tops = [shape.m * p + (shape.out?.[0] === 'a' ? shape.out[1] : 0), shape.n * p + (shape.out?.[0] === 'b' ? shape.out[1] : 0)];
        if (![0, 1].includes(a) && (d === 1 || ![0, 1].includes(b)) && Math.max(Math.abs(a), Math.abs(b)) <= 16 && (d < 3 || tops.every((e) => e > 1))) return parcial(shape, d, seed);
      }
    },
  }),
];

export const B11: SkillContent = {
  id: 'B11',
  cards: [
    { body: T`**Cada uno con los suyos:** números con números, $a$ con $a$, $b$ con $b$. $3a^2 \cdot 5a^4 = 15a^6$. Los números se multiplican, los exponentes se suman.` },
    { body: T`**Al dividir se restan, y restar un negativo es sumar.** $\frac{a^4}{a^{-3}} = a^{4 - (-3)} = a^7$. Este signo es el que más se escapa.` },
    { body: T`**¿Para qué valores vale?** Mirá el enunciado original: ninguna letra que divida puede ser cero. Un exponente negativo también es dividir, porque $a^{-2} = \frac{1}{a^2}$.` },
  ],
  worked: [cociente(3, 2, { a: 5, b: 2 }, { a: -2, b: 4 }, 2, 0), parcial({ out: ['b', -2], k: 2, m: 3, n: 2, p: 3, r: 2, s: -1, t: 2 }, 3, 0)],
  generators,
  mistakeNames: {
    'multiplica-exp': 'Multiplicar los exponentes cuando se suman',
    'suma-coef': 'Sumar los números en vez de multiplicarlos',
    'suma-al-dividir': 'Sumar los exponentes al dividir',
    'resta-negativo': 'Equivocarse al restar un exponente negativo',
    'resta-coef': 'Restar los números en vez de dividirlos',
    'abajo-menos-arriba': 'Restar los exponentes al revés',
    'coef-sin-elevar': 'Olvidarse de elevar el número',
    'coef-por-exp': 'Multiplicar el número por el exponente',
    'dominio-libre': 'Creer que vale para cualquier valor',
    'dominio-parcial': 'Olvidarse una letra que no puede ser cero',
  },
};
