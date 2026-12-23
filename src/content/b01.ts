import { makeRng } from '../engine/rng';
import { evalTex, formulas, near } from '../math/texeval';
import { T, choose, exercise, field, mix, num, par, plus } from './build';
import { jump } from './figures';
import type { Difficulty, Exercise, Generator, SkillContent, Step } from './types';

const HINT_SIGNS = 'Primero sacá los paréntesis: restar un negativo es sumar. Después avanzá de izquierda a derecha.';
const menosMenos = (b: number) => T`Ojo con $- (-${b})$: sacar una deuda te deja mejor. Restar un negativo es sumar, así que queda $+ ${b}$.`;

/** El resultado del ejercicio es el valor de la primera fórmula del enunciado. */
const verify = (ex: Exercise) => {
  const a = ex.fields[0].answer;
  return a.kind === 'rat' && near(evalTex(formulas(ex.prompt)[0]), a.value.n / a.value.d);
};

/** a - (-b) + c, o solo a - (-b) si c es 0. */
function signos(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const total = a + b + c;
  const tail = c === 0 ? '' : ` ${plus(c)}`;
  const steps: Step[] = [
    {
      shown: T`$${a} - (-${b})${tail}$ es lo mismo que $${a} + ${b}${tail}$`,
      simpler: T`Tenés una deuda de ${b} y te la perdonan: eso es ganar ${b}. Por eso $- (-${b})$ se escribe $+ ${b}$.`,
      ask: { prompt: T`¿Cómo queda $- (-${b})$?`, field: choose('', 'mas', { mas: T`$+ ${b}$`, menos: T`$- ${b}$` }) },
    },
    {
      shown: T`$${a} + ${b} = ${a + b}$`,
      simpler: T`Parate en $${a}$ y avanzá ${b} lugares a la derecha.`,
      ask: { prompt: T`¿Cuánto da $${a} + ${b}$?`, field: field('', num(a + b)) },
    },
  ];
  if (c !== 0) steps.push({
    shown: T`$${a + b} ${plus(c)} = ${total}$`,
    simpler: T`Parate en $${a + b}$ y movete ${Math.abs(c)} lugares a la ${c > 0 ? 'derecha' : 'izquierda'}.`,
    ask: { prompt: T`¿Cuánto da $${a + b} ${plus(c)}$?`, field: field('', num(total)) },
  });
  return exercise('B1', 'signos', d, seed, {
    prompt: T`¿Cuánto da $${a} - (-${b})${tail}$?`,
    hint: HINT_SIGNS,
    fields: [field('Resultado', num(total))],
    steps,
    mistakes: [
      { id: 'menos-menos', given: [num(a - b + c)], message: menosMenos(b) },
      { id: 'signo-final', given: [num(-total)], message: 'El número está bien, pero el signo no. Fijate de qué lado del cero quedás.' },
      c !== 0 && { id: 'signo-final', given: [num(a + b - c)], message: T`Hasta $${a + b}$ venías bien. Revisá para qué lado te movés en el último paso.` },
    ],
  });
}

function producto(nums: number[], divisor: number | null, d: Difficulty, seed: number): Exercise {
  const prod = nums.reduce((x, y) => x * y, 1);
  const total = divisor === null ? prod : prod / divisor;
  const all = divisor === null ? nums : [...nums, divisor];
  const negatives = all.filter((n) => n < 0).length;
  const expr = nums.map((n, i) => (i === 0 ? String(n) : par(n))).join(T` \cdot `) + (divisor === null ? '' : T` \div ${par(divisor)}`);
  const plain = nums.map(Math.abs).join(T` \cdot `) + (divisor === null ? '' : T` \div ${Math.abs(divisor)}`);
  const sign = negatives % 2 === 0;
  return exercise('B1', 'producto', d, seed, {
    prompt: T`¿Cuánto da $${expr}$?`,
    hint: 'Hacelo en dos partes: primero decidí el signo contando los negativos, después hacé la cuenta sin signos.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: `Hay ${negatives} ${negatives === 1 ? 'número negativo' : 'números negativos'}, así que el resultado es ${sign ? 'positivo' : 'negativo'}.`,
        simpler: 'Cada par de negativos se cancela y da positivo. Si sobra uno sin pareja, el resultado es negativo.',
        ask: { prompt: `Hay ${negatives} negativos en la cuenta. ¿Qué signo tiene el resultado?`, field: choose('', sign ? 'pos' : 'neg', { pos: 'Positivo', neg: 'Negativo' }) },
      },
      {
        shown: T`Sin signos: $${plain} = ${Math.abs(total)}$`,
        simpler: 'Olvidate de los signos por un momento y hacé la cuenta de izquierda a derecha.',
        ask: { prompt: T`Sin mirar signos, ¿cuánto da $${plain}$?`, field: field('', num(Math.abs(total))) },
      },
      { shown: T`Juntando todo: $${expr} = ${total}$`, simpler: 'Es el número que calculaste, con el signo que decidiste al principio.' },
    ],
    mistakes: [
      { id: negatives >= 2 ? 'neg-por-neg' : 'signo-final', given: [num(-total)],
        message: negatives >= 2 ? 'El número está bien, el signo no. Dos negativos multiplicados dan positivo: contá cuántos pares hay.' : 'El número está bien, el signo no. Con un solo negativo, el resultado es negativo.' },
      { id: 'suma-en-vez', given: [num(nums.reduce((x, y) => x + y, 0))], message: 'Parece que sumaste. Acá los números se multiplican.' },
    ],
  });
}

/** a + b·c */
function ordenSimple(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const p = b * c;
  const op = b < 0 ? T`- ${-b}` : T`+ ${b}`;
  return exercise('B1', 'orden', d, seed, {
    prompt: T`¿Cuánto da $${a} ${op} \cdot ${par(c)}$?`,
    hint: 'La multiplicación va antes que la suma y la resta, aunque esté escrita después.',
    fields: [field('Resultado', num(a + p))],
    steps: [
      {
        shown: T`Primero la multiplicación: $${b} \cdot ${par(c)} = ${p}$`,
        simpler: 'Multiplicar y dividir van primero. Pensá que esos dos números están pegados.',
        ask: { prompt: T`¿Cuánto da $${b} \cdot ${par(c)}$?`, field: field('', num(p)) },
      },
      {
        shown: T`Después la suma: $${a} ${plus(p)} = ${a + p}$`,
        simpler: T`Parate en $${a}$ y movete ${Math.abs(p)} lugares a la ${p > 0 ? 'derecha' : 'izquierda'}.`,
        ask: { prompt: T`Ahora sí: ¿cuánto da $${a} ${plus(p)}$?`, field: field('', num(a + p)) },
      },
    ],
    mistakes: [
      { id: 'izq-a-der', given: [num((a + b) * c)], message: T`Hiciste primero $${a} ${plus(b)}$. La multiplicación tiene prioridad: calculala antes.` },
      { id: 'signo-final', given: [num(a - p)], message: T`Vas bien con el orden. Revisá el signo de $${b} \cdot ${par(c)}$.` },
    ],
  });
}

/** a - (b - c)·d */
function ordenParentesis(a: number, b: number, c: number, k: number, d: Difficulty, seed: number): Exercise {
  const inside = b - c;
  const p = inside * k;
  const total = a - p;
  return exercise('B1', 'orden', d, seed, {
    prompt: T`¿Cuánto da $${a} - (${b} - ${c}) \cdot ${k}$?`,
    hint: 'El orden es: paréntesis, después multiplicación, y la resta al final.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: T`Primero el paréntesis: $${b} - ${c} = ${inside}$`,
        simpler: 'El paréntesis dice «esto va primero». Resolvé solo lo de adentro.',
        ask: { prompt: T`¿Cuánto da $${b} - ${c}$?`, field: field('', num(inside)) },
      },
      {
        shown: T`Después la multiplicación: $${par(inside)} \cdot ${k} = ${p}$`,
        simpler: 'Todavía no restes. Primero multiplicá lo que dio el paréntesis.',
        ask: { prompt: T`¿Cuánto da $${par(inside)} \cdot ${k}$?`, field: field('', num(p)) },
      },
      {
        shown: T`Al final la resta: $${a} - ${par(p)} = ${total}$`,
        simpler: p < 0 ? 'Restar un negativo es sumar.' : T`Parate en $${a}$ y movete ${p} lugares a la izquierda.`,
        ask: { prompt: T`¿Cuánto da $${a} - ${par(p)}$?`, field: field('', num(total)) },
      },
    ],
    mistakes: [
      { id: 'izq-a-der', given: [num((a - inside) * k)], message: 'Restaste antes de multiplicar. Después del paréntesis va la multiplicación.' },
      p < 0 && { id: 'menos-menos', given: [num(a + p)], message: menosMenos(-p) },
      { id: 'izq-a-der', given: [num(a - b - c * k)], message: 'El paréntesis se resuelve entero antes de tocar lo de afuera.' },
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'signos', verify,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B1', 'signos', d));
      if (d === 1) return signos(r.int(-9, 9) || 4, r.int(1, 9), 0, d, seed);
      const top = d === 2 ? 9 : 25;
      return signos(r.int(-top, top) || -3, r.int(2, top), r.pick([-1, 1]) * r.int(2, top), d, seed);
    },
  },
  {
    variant: 'producto', verify,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B1', 'producto', d));
      const s = (lo: number, hi: number) => r.pick([-1, 1]) * r.int(lo, hi);
      if (d === 1) return producto([-r.int(2, 9), s(2, 9)], null, d, seed);
      if (d === 2) return producto([s(2, 5), -r.int(2, 5), s(2, 6)], null, d, seed);
      const div = s(2, 6);
      return producto([Math.abs(div) * s(1, 4), -r.int(2, 7)], div, d, seed);
    },
  },
  {
    variant: 'orden', verify,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B1', 'orden', d));
      if (d === 1) return ordenSimple(r.int(1, 9), r.int(2, 6), r.int(2, 6), d, seed);
      if (d === 2) return ordenSimple(r.int(-9, 9), r.pick([-1, 1]) * r.int(2, 6), r.pick([-1, 1]) * r.int(2, 6), d, seed);
      const [b, c] = r.shuffle([r.int(1, 5), r.int(6, 11)]);
      return ordenParentesis(r.int(1, 12), b, c, r.int(2, 5), d, seed);
    },
  },
];

export const B1: SkillContent = {
  id: 'B1',
  cards: [
    { body: T`**Sumar** es ir a la derecha y **restar** es ir a la izquierda. Si estás en $2$ y restás $5$, pasás el cero: $2 - 5 = -3$.`, figure: jump(2, -3, -5, 5) },
    { body: T`**Restar un negativo es sumar.** Si te perdonan una deuda de 3, quedás mejor que antes: $5 - (-3) = 5 + 3 = 8$.`, figure: jump(5, 8, 0, 10) },
    { body: T`**Al multiplicar**, signos iguales dan positivo y distintos dan negativo: $(-4) \cdot (-2) = 8$ y $(-4) \cdot 2 = -8$. En una cuenta larga: paréntesis, después $\cdot$ y $\div$, al final $+$ y $-$.` },
  ],
  worked: [signos(3, 5, -10, 2, 0), ordenParentesis(4, 2, 5, 3, 3, 0)],
  generators,
  mistakeNames: {
    'menos-menos': 'Restar un negativo como si fuera restar',
    'neg-por-neg': 'Pensar que negativo por negativo da negativo',
    'izq-a-der': 'Hacer la suma antes que la multiplicación',
    'signo-final': 'Equivocar el signo del resultado',
    'suma-en-vez': 'Sumar cuando había que multiplicar',
  },
};
