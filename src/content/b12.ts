import { makeRng } from '../engine/rng';
import type { Answer, Op } from '../math/answer';
import { type Rat, neg, rat, toTex } from '../math/rational';
import { evalTex, formulas } from '../math/texeval';
import { T, exercise, field, mix, num, par, polyTex } from './build';
import { type Span, span } from './figures';
import { opTex } from './show';
import type { Difficulty, Exercise, Generator, Mistake, Option, SkillContent, Step } from './types';
import { val } from './verify';

const FLIP: Record<Op, Op> = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
const EDGE: Record<Op, Op> = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };
const line = (a: number, b: number) => polyTex([a, b]);
const ineq = (op: Op, value: Rat): Answer => ({ kind: 'ineq', op, value });
const solved = (op: Op, v: Rat) => T`x ${opTex[op]} ${toTex(v)}`;
const holdsAt = (op: Op, l: number, r: number) => (op === '<' ? l < r - 1e-9 : op === '>' ? l > r + 1e-9 : op === '<=' ? l <= r + 1e-9 : l >= r - 1e-9);
const NEGATIVO = 'Al dividir por un negativo, el signo se da vuelta. Como en $2 < 5$: con los signos cambiados queda $-2 > -5$.';

/** ax + b (op) cx + d, paso a paso. */
function solveSteps(a: number, b: number, op: Op, c: number, d: number): { steps: Step[]; op: Op; value: Rat } {
  const steps: Step[] = [];
  const o = opTex[op];
  const [k, v] = [a - c, d - b];
  const value = rat(v, k);
  const last = k < 0 ? FLIP[op] : op;
  if (c !== 0) steps.push({
    shown: T`Las $x$ de un solo lado: $${line(k, b)} ${o} ${d}$`,
    simpler: T`${c > 0 ? T`Restamos $${line(c, 0)}$` : T`Sumamos $${line(-c, 0)}$`} en los dos lados. Sumar o restar no cambia el sentido del signo.`, uses: 'B8',
    ask: { prompt: T`¿Cuántas $x$ quedan? $${a} - ${par(c)}$`, field: field('', num(k)) },
  });
  if (b !== 0) steps.push({
    shown: T`${b > 0 ? `Restamos ${b}` : `Sumamos ${-b}`} en los dos lados: $${line(k, 0)} ${o} ${v}$`,
    simpler: 'Hasta acá es igual que una ecuación: sumar o restar no cambia el sentido del signo.', uses: 'B8',
    ask: { prompt: T`¿Cuánto da $${d} ${b > 0 ? '-' : '+'} ${Math.abs(b)}$?`, field: field('', num(v)) },
  });
  if (k < 0) steps.push({
    shown: T`Dividimos por $${k}$, que es negativo: el signo se da vuelta. Queda $${solved(last, value)}$`,
    simpler: NEGATIVO, uses: 'B1',
    ask: { prompt: T`¿Cuánto da $${v} \div (${k})$?`, field: field('', num(value)) },
  });
  else if (k > 1) steps.push({
    shown: T`Dividimos por ${k}, que es positivo: el signo queda igual. $${solved(last, value)}$`,
    simpler: T`Solo se da vuelta al multiplicar o dividir por un negativo. El ${k} es positivo.`, uses: 'B2',
    ask: { prompt: T`¿Cuánto da $${v} \div ${k}$?`, field: field('', num(value)) },
  });
  const test = Math.floor(val(value)) + (['<', '<='].includes(last) ? -2 : 3);
  steps.push({
    shown: T`Controlamos con un número que debería servir, el $${test}$: $${a} \cdot ${par(test)} ${b === 0 ? '' : b < 0 ? `- ${-b}` : `+ ${b}`} ${o} ${c === 0 ? d : T`${c} \cdot ${par(test)} ${d < 0 ? `- ${-d}` : `+ ${d}`}`}$. Se cumple.`.replace(/ {2,}/g, ' '),
    simpler: T`Elegí cualquier número de la zona y ponelo en lugar de la $x$. Si no se cumple, revisá el sentido.`,
  });
  return { steps, op: last, value };
}

function resolver(variant: 'simple' | 'divide-negativo', a: number, b: number, op: Op, c: number, d: number, diff: Difficulty, seed: number): Exercise {
  const s = solveSteps(a, b, op, c, d);
  const flipped = a - c < 0;
  const wrongSide = rat(d + b, a - c);
  return exercise('B12', variant, diff, seed, {
    prompt: T`Resolvé: $${line(a, b)} ${opTex[op]} ${c === 0 ? d : line(c, d)}$`,
    hint: flipped ? T`Se resuelve como una ecuación, con un cuidado: al dividir por un negativo, el signo se da vuelta.` : T`Se resuelve igual que una ecuación. El signo solo se da vuelta al dividir por un negativo.`,
    fields: [field('', ineq(s.op, s.value))],
    steps: s.steps,
    // El último es el control: el resultado sale en el anterior.
    reveals: s.steps.length - 2,
    mistakes: [
      flipped
        ? { id: 'no-invierte', given: [ineq(FLIP[s.op], s.value)], message: `El número está bien. ${NEGATIVO}` }
        : { id: 'sentido', given: [ineq(FLIP[s.op], s.value)], message: 'El número está bien, pero el signo apunta para el otro lado. Acá no dividiste por ningún negativo, así que no cambia.' },
      { id: 'borde', given: [ineq(EDGE[s.op], s.value)], message: T`Casi. Fijate si el signo del enunciado tiene la rayita de «o igual»: se mantiene hasta el final.` },
      flipped && { id: 'no-invierte', given: [ineq(FLIP[s.op], neg(s.value))], message: T`Al dividir por $${a - c}$ cambian dos cosas: el signo del número y el sentido de la desigualdad.` },
      flipped && { id: 'signo-division', given: [ineq(s.op, neg(s.value))], message: T`El sentido está bien. Revisá el signo de la división por $${a - c}$.` },
      b !== 0 && { id: 'pasa-sin-cambiar', given: [ineq(s.op, wrongSide)], message: 'Al pasar un número al otro lado se hace la cuenta contraria: si suma, pasa restando.' },
    ],
  });
}

const drawing = (op: Op, v: number): Span => (op === '<' || op === '<=' ? { from: null, to: v, closedTo: op === '<=' } : { from: v, to: null, closedFrom: op === '>=' });
/** Opciones con dibujo. La primera es la correcta; el orden lo decide `shuffle`. */
function drawings(list: [string, Span][], shuffle: (xs: Option[]) => Option[]) {
  const options = shuffle(list.map(([id, s]) => ({ id, text: '', figure: span(s) })));
  return { label: '', answer: { kind: 'choice' as const, id: 'bien' }, options: options.map((o, i) => ({ ...o, text: `Dibujo ${'ABCD'[i]}` })) };
}

/** Elegir el dibujo de una desigualdad de una punta. */
function recta(a: number, b: number, op: Op, d: number, diff: Difficulty, seed: number, shuffle: (xs: Option[]) => Option[]): Exercise {
  const s = solveSteps(a, b, op, 0, d);
  const v = val(s.value);
  const direct = a === 1 && b === 0;
  const f = drawings([['bien', drawing(s.op, v)], ['sentido', drawing(FLIP[s.op], v)], ['borde', drawing(EDGE[s.op], v)], ['opuesto', drawing(s.op, -v)]], shuffle);
  const closed = s.op === '<=' || s.op === '>=';
  const left = s.op === '<' || s.op === '<=';
  const pick = (id: string, error: string, message: string): Mistake => ({ id: error, given: [{ kind: 'choice', id }], message });
  return exercise('B12', 'recta', diff, seed, {
    prompt: T`¿Qué dibujo muestra $${line(a, b)} ${opTex[op]} ${d}$?`,
    hint: direct ? 'Mirá dos cosas: para qué lado va, y si el borde está incluido. Bolita llena: incluido. Bolita vacía: no.' : T`Primero dejá sola a la $x$. Después buscá el dibujo: bolita llena si dice «o igual», vacía si no.`,
    fields: [f],
    mode: 'elegir',
    steps: [
      ...(direct ? [] : s.steps.slice(0, -1)),
      { shown: T`Los que cumplen $${solved(s.op, s.value)}$ están a la ${left ? 'izquierda' : 'derecha'} del $${v}$.`, simpler: T`En la recta, los más chicos están a la izquierda y los más grandes a la derecha.`, uses: 'B1' },
      { shown: `El signo ${closed ? 'dice «o igual»: el borde entra y la bolita va llena.' : 'no dice «o igual»: el borde no entra y la bolita va vacía.'}`, simpler: T`Probá con el $${v}$ justo en lugar de la $x$: ${closed ? 'se cumple, por eso entra.' : 'no se cumple, por eso queda afuera.'}`, ask: { prompt: '¿Cuál es el dibujo?', field: f } },
    ],
    mistakes: [
      pick('sentido', a < 0 ? 'no-invierte' : 'sentido', a < 0 ? NEGATIVO : T`El borde está bien, el lado no. Probá un número pintado en lugar de la $x$ y fijate si se cumple.`),
      pick('borde', 'borde', T`El lado está bien. Bolita llena es «incluido» y va con $\le$ o $\ge$. Bolita vacía va con $<$ o $>$.`),
      pick('opuesto', 'signo-division', T`Revisá el signo del borde: es $${v}$.`),
    ],
  });
}

/** Un tramo entre dos números. */
function tramo(lo: number, hi: number, closedLo: boolean, closedHi: boolean, diff: Difficulty, seed: number, shuffle: (xs: Option[]) => Option[]): Exercise {
  const base = { from: lo, to: hi, closedFrom: closedLo, closedTo: closedHi };
  const f = drawings([['bien', base], ['borde', { ...base, closedFrom: !closedLo, closedTo: !closedHi }], ['borde2', { ...base, closedTo: !closedHi }], ['sentido', { ...base, from: -hi, to: -lo }]], shuffle);
  const [o1, o2] = [closedLo ? T`\le` : '<', closedHi ? T`\le` : '<'];
  const ball = (n: number, closed: boolean) => T`En el $${n}$ ${closed ? 'dice «o igual»: bolita llena.' : 'no dice «o igual»: bolita vacía.'}`;
  return exercise('B12', 'recta', diff, seed, {
    prompt: T`¿Qué dibujo muestra $${lo} ${o1} x ${o2} ${hi}$?`,
    hint: T`La $x$ está entre los dos números. Mirá cada punta por separado: ¿ese borde entra o no?`,
    fields: [f],
    mode: 'elegir',
    steps: [
      { shown: T`La $x$ está entre $${lo}$ y $${hi}$: el tramo pintado va de uno al otro.`, simpler: T`Son dos condiciones juntas: más grande que $${lo}$ y más chica que $${hi}$.`, uses: 'B1' },
      { shown: `${ball(lo, closedLo)} ${ball(hi, closedHi)}`, simpler: 'Cada punta se mira sola. La rayita debajo del signo quiere decir que ese número también entra.', ask: { prompt: '¿Cuál es el dibujo?', field: f } },
    ],
    mistakes: [
      { id: 'borde', given: [{ kind: 'choice', id: 'borde' }], message: 'El tramo está bien, los bordes están al revés. «O igual» es bolita llena.' },
      { id: 'borde', given: [{ kind: 'choice', id: 'borde2' }], message: T`Revisá el borde del $${hi}$: «o igual» es bolita llena, y sin eso va vacía.` },
      { id: 'sentido', given: [{ kind: 'choice', id: 'sentido' }], message: T`Los bordes de ese dibujo son otros. El tramo empieza en $${lo}$ y termina en $${hi}$.` },
    ],
  });
}

const OPS: Op[] = ['<', '<=', '>', '>='];
const SIGNS = /\\le|\\ge|<|>/;
const toOp = (s: string) => (s === T`\le` ? '<=' : s === T`\ge` ? '>=' : s) as Op;
/** Lee una expresión de primer grado: cuánto vale en 0 y cuánto sube por cada x. */
function slope(side: string): [number, number] {
  const f = (x: number) => evalTex(side, { x });
  const [m, k] = [f(0), f(1) - f(0)];
  if (Math.abs(f(3) - (m + 3 * k)) > 1e-9) throw new Error(`no es de primer grado: ${side}`);
  return [m, k];
}
const edge = (op: string, v: number) => `${op}${Math.round(v * 1e6) / 1e6 || 0}`;
/** La zona donde se cumple una desigualdad escrita: «>-2», o «<4 >=1» si tiene dos puntas. */
function region(f: string): string {
  const ops = f.match(new RegExp(SIGNS, 'g'))!.map(toOp);
  const sides = f.split(SIGNS).map(slope);
  return ops.map((op, i) => {
    const [m, k] = [sides[i][0] - sides[i + 1][0], sides[i][1] - sides[i + 1][1]];
    if (Math.abs(k) < 1e-9) return holdsAt(op, m, 0) ? 'siempre' : 'nunca';
    return edge(k < 0 ? FLIP[op] : op, -m / k);
  }).sort().join(' ');
}
/** El enunciado y todas las desigualdades de los pasos dicen lo mismo. */
const sameEverywhere = (ex: Exercise, want: string) =>
  ex.steps.flatMap((s) => formulas(s.shown)).filter((f) => SIGNS.test(f)).every((f) => region(f) === (f.includes('x') ? want : 'siempre'));
const verifyIneq = (ex: Exercise) => {
  const a = ex.fields[0].answer;
  const want = region(formulas(ex.prompt)[0]);
  return a.kind === 'ineq' && region(solved(a.op, a.value)) === want && sameEverywhere(ex, want);
};
/** Lee el dibujo elegido y lo compara con el enunciado. */
const verifyDrawing = (ex: Exercise) => {
  const good = ex.fields[0].options!.find((o) => o.id === 'bien')!.figure!;
  const from = /desde (-?\d+) (incluido|sin)/.exec(good);
  const to = /hasta (-?\d+) (incluido|sin)/.exec(good);
  const drawn = [from && edge(from[2] === 'incluido' ? '>=' : '>', Number(from[1])), to && edge(to[2] === 'incluido' ? '<=' : '<', Number(to[1]))];
  const want = region(formulas(ex.prompt)[0]);
  return drawn.filter(Boolean).sort().join(' ') === want && sameEverywhere(ex, want);
};

const generators: Generator[] = [
  {
    variant: 'simple', verify: verifyIneq,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B12', 'simple', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const [a, b, c, e] = [r.int(2, 8), s() * r.int(1, 12), d === 1 ? 0 : s() * r.int(1, 5), s() * r.int(1, 24)];
        if (a <= c) continue;
        const v = rat(e - b, a - c);
        if (e !== b && Math.abs(val(v)) <= 20 && (d === 3 ? v.d > 1 && v.d <= 6 : v.d === 1)) return resolver('simple', a, b, r.pick(OPS), c, e, d, seed);
      }
    },
  },
  {
    variant: 'divide-negativo', verify: verifyIneq,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B12', 'negativo', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const [a, b, c, e] = [d === 3 ? s() * r.int(1, 6) : -r.int(2, 8), d === 1 ? 0 : s() * r.int(1, 12), d === 3 ? r.int(1, 8) : 0, s() * r.int(1, 30)];
        if (a - c >= -1) continue;
        const v = rat(e - b, a - c);
        if (e !== b && v.d === 1 && Math.abs(v.n) <= 20) return resolver('divide-negativo', a, b, r.pick(OPS), c, e, d, seed);
      }
    },
  },
  {
    variant: 'recta', verify: verifyDrawing,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B12', 'recta', d));
      const s = () => r.pick([-1, 1]);
      const shuffle = (xs: Option[]) => r.shuffle(xs);
      if (d === 1) return recta(1, 0, r.pick(OPS), s() * r.int(1, 9), d, seed, shuffle);
      if (d === 3 && r.chance(0.5)) for (;;) {
        const [lo, hi] = [r.int(-9, 6), r.int(-5, 9)];
        if (hi - lo >= 2 && lo + hi !== 0) return tramo(lo, hi, r.chance(0.5), r.chance(0.5), d, seed, shuffle);
      }
      const a = (d === 2 ? 1 : -1) * r.int(2, 6);
      const [v, b] = [s() * r.int(1, 8), s() * r.int(1, 9)];
      const e = a * v + b;
      return recta(a, b, r.pick(OPS), e, d, seed, shuffle);
    },
  },
];

export const B12: SkillContent = {
  id: 'B12',
  cards: [
    { body: T`**Una desigualdad tiene muchas soluciones.** $x > 2$ son todos los más grandes que 2. En la recta es un tramo. Bolita vacía: el 2 no entra. Llena: entra.`, figure: span({ from: 2, to: null }) },
    { body: T`**Se resuelve como una ecuación.** Sumar, restar, o dividir por un positivo no cambia el sentido: de $2x + 1 < 9$ sale $2x < 8$, y $x < 4$.` },
    { body: T`**La única trampa: dividir por un negativo da vuelta el signo.** $2 < 5$ es cierto. Con los signos cambiados, $-2 > -5$. Por eso $-3x < 12$ es $x > -4$.` },
  ],
  worked: [resolver('simple', 3, -4, '<=', 0, 11, 1, 0), resolver('divide-negativo', -2, 3, '<', 0, 13, 2, 0)],
  generators,
  mistakeNames: {
    'no-invierte': 'No dar vuelta el signo al dividir por un negativo',
    'sentido': 'Poner el signo para el otro lado',
    'borde': 'Confundir si el borde entra o no',
    'signo-division': 'Equivocar el signo del número',
    'pasa-sin-cambiar': 'Pasar de lado sin hacer la cuenta contraria',
  },
};
