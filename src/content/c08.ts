import { makeRng } from '../engine/rng';
import { type Rat, add, mul, rat } from '../math/rational';
import { type Cx, evalCx, formulas, nearCx } from '../math/texeval';
import { T, exercise, field, mix, notReal, num } from './build';
import { arg, argVal, cx, cxVal, expTex, given, notable, polar, sizeVal, turn, wrong, zTex } from './complejos';
import { type Num, angleSum, argLine, binNum, expNum, says, verdict } from './c07';
import { piTex } from './show';
import type { Difficulty, Exercise, Generator, SkillContent, Step } from './types';
import { val } from './verify';

const NAMES: Record<number, string> = { 2: 'cuadrada', 3: 'cúbica', 4: 'cuarta', 5: 'quinta', 6: 'sexta' };
const PLURAL: Record<number, string> = { 2: 'cuadradas', 3: 'cúbicas', 4: 'cuartas', 5: 'quintas', 6: 'sextas' };
const rootTex = (n: number, v: number) => (n === 2 ? T`\sqrt{${v}}` : T`\sqrt[${n}]{${v}}`);
const divPi = (a: Rat, n: number) => T`${piTex(a)} \div ${n}`;

/** La primera raíz: raíz del módulo y argumento dividido por n. `s` es el módulo de la raíz. */
export function primera(w: Num, s: number, n: number, d: Difficulty, seed: number): Exercise {
  const a = mul(w.a, rat(1, n));
  const m = s ** n;
  const first: Step[] = w.from ? [
    { shown: T`El módulo de $w$ es ${m}: está justo en un eje.`, simpler: 'Es la distancia al centro, siempre positiva.', uses: 'C4', ask: { prompt: T`¿Cuál es el módulo de $w$?`, field: field('', num(m)) } },
    argLine(w, 'w'),
  ] : [];
  return exercise('C8', 'primera', d, seed, {
    prompt: T`¿Cuál es la primera raíz ${NAMES[n]} de $w = ${w.shown}$? Es la de menor argumento.`,
    hint: T`Es el camino al revés de elevar: raíz ${NAMES[n]} del módulo, y el argumento dividido por ${n}.`,
    fields: [field('Módulo', num(s)), field('Argumento', arg(a))],
    at: [{ w: w.z, z: polar(s, a) }],
    steps: [
      ...first,
      { shown: T`El módulo: $${rootTex(n, m)} = ${s}$`, simpler: T`¿Qué número a la ${n} da ${m}? $${s}^${n} = ${m}$`, uses: 'B4', ask: { prompt: T`¿Cuánto es $${rootTex(n, m)}$?`, field: field('', num(s)) } },
      { shown: T`El argumento se divide por ${n}: $${divPi(w.a, n)} = ${piTex(a)}$`, simpler: T`Al elevar a la ${n} se multiplica por ${n}. Para volver, se divide: el ${n} pasa abajo.`, uses: 'C7', ask: { prompt: T`¿Cuánto da $${divPi(w.a, n)}$?`, field: field('', arg(a)) } },
      { shown: T`La raíz es $z = ${expTex([s, 1], a)}$. Si la elevás a la ${n}, vuelve a dar $w$.`, simpler: T`Es el control: $${s}^${n} = ${m}$, y el ángulo por ${n} vuelve a ser $${piTex(w.a)}$.`, uses: 'C7' },
    ],
    reveals: first.length + 1,
    mistakes: [
      wrong('divide-modulo', [num(rat(m, n)), arg(a)], T`El argumento está bien. Al módulo se le hace la raíz ${NAMES[n]}: ¿qué número a la ${n} da ${m}?`),
      wrong('angulo-igual', [num(s), arg(w.a)], T`El módulo está bien. El argumento también cambia: se divide por ${n}.`),
      wrong('multiplica-angulo', [num(s), arg(mul(w.a, rat(n)))], T`El módulo está bien. Multiplicar es para elevar. Para la raíz, el argumento se divide por ${n}.`),
      wrong('sin-raiz', [num(m), arg(a)], T`El argumento está bien. Al módulo le falta la raíz ${NAMES[n]}.`),
    ],
  });
}

/** La raíz que sigue, o la que está `k` lugares después. */
export function siguiente(s: number, a: Rat, n: number, k: number, d: Difficulty, seed: number): Exercise {
  const gap = rat(2, n);
  const sum = angleSum(a, mul(gap, rat(k)), 1);
  const which = k === 1 ? 'la que sigue' : `la que está ${k} lugares después`;
  return exercise('C8', 'siguiente', d, seed, {
    prompt: T`Una de las ${n} raíces ${PLURAL[n]} de un número es $z = ${expTex([s, 1], a)}$. ¿Cuál es ${which}, girando para arriba?`,
    hint: T`Las ${n} raíces están en un mismo círculo y se reparten la vuelta entera en ${n} partes iguales.`,
    fields: [field('Módulo', num(s)), field('Argumento', arg(sum.total))],
    at: [{ z: polar(s, a) }],
    steps: [
      { shown: T`Todas tienen el mismo módulo: ${s}.`, simpler: T`Elevadas a la ${n} dan el mismo número, así que están a la misma distancia del centro.`, uses: 'C6', ask: { prompt: '¿Cuál es el módulo de la que buscamos?', field: field('', num(s)) } },
      { shown: T`Entre una y la siguiente hay $2\pi \div ${n} = ${piTex(gap)}$`, simpler: T`La vuelta entera es $2\pi$, repartida en ${n} partes iguales.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $2\pi \div ${n}$?`, field: field('', { kind: 'pi', value: gap }) } },
      { shown: T`${k === 1 ? 'Se lo sumamos' : `Lo sumamos ${k} veces`}: $${sum.tex}$`, simpler: sum.simpler, uses: 'B2', ask: { prompt: '¿Cuál es el argumento?', field: field('', arg(sum.total)) } },
    ],
    mistakes: [
      wrong('medio-salto', [num(s), arg(add(a, rat(k, n)))], T`Repartiste $\pi$ y no $2\pi$. La vuelta entera es $2\pi$: el salto es $${piTex(gap)}$.`),
      wrong('duplica-angulo', [num(s), arg(mul(a, rat(k + 1)))], T`Multiplicaste el argumento. Lo que se suma cada vez es siempre lo mismo: $${piTex(gap)}$.`),
      k > 1 && wrong('un-salto', [num(s), arg(add(a, gap))], T`Esa es la siguiente. Hay que saltar ${k} veces.`),
      wrong('eleva-modulo', [num(s ** 2), arg(sum.total)], T`El argumento está bien. El módulo no cambia: todas están en el mismo círculo.`),
    ],
  });
}

const AXIS: Cx[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const times = (m: number, q: number): [number, number] => [m * AXIS[q][0] + 0, m * AXIS[q][1] + 0];
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1];

/** La forma del ítem 3b: ¿es solución de z^n = algo? u^n cae siempre en un eje. */
export function verificar(s: number, a: Rat, n: number, claim: [number, number], d: Difficulty, seed: number): Exercise {
  const u = expNum([s, 1], a);
  const m = s ** n;
  const raw = mul(a, rat(n));
  const total = turn(raw);
  const q = (total.n * 2) / total.d;
  const real = times(m, q);
  const yes = same(real, claim);
  const z0: Cx = polar(Math.hypot(...claim) ** (1 / n), rat(AXIS.findIndex((x) => nearCx(x, [Math.sign(claim[0]), Math.sign(claim[1])])), 2 * n));
  const turns = Math.floor(val(raw) / 2);
  const right = cx(...real);
  const answers = (x: [number, number]) => [cx(...x), says(same(x, claim))];
  const un = T`u^${n}`;
  return exercise('C8', 'verificar', d, seed, {
    prompt: T`¿Es verdad que $u = ${u.shown}$ es solución de $z^${n} = ${zTex(...claim)}$?`,
    hint: T`No hace falta resolver la ecuación. Elevá $u$ a la ${n} y fijate si da lo que dice.`,
    fields: [field(T`$${un}$`, right), verdict(yes)],
    at: [{ u: u.z, z: z0 }],
    mode: d === 3 ? 'papel' : 'escribir',
    steps: [
      { shown: T`El módulo se eleva: $${s}^${n} = ${m}$`, simpler: T`Es ${s} por sí mismo ${n} veces. No es $${s} \cdot ${n}$.`, uses: 'C7', ask: { prompt: T`¿Cuánto da $${s}^${n}$?`, field: field('', num(m)) } },
      { shown: T`El argumento se multiplica: $${n} \cdot ${piTex(a)} = ${piTex(raw)}$${turns ? T`. Sin las vueltas enteras, $${piTex(total)}$` : ''}`, simpler: turns ? T`Cada vuelta son $2\pi$ y no cambia el lugar.` : 'El de arriba se multiplica y se simplifica con el de abajo.', uses: 'C7', ask: { prompt: T`¿Cuál es el argumento de $${un}$?`, field: field('', arg(total)) } },
      { shown: T`Ese ángulo queda ${['a la derecha', 'arriba', 'a la izquierda', 'abajo'][q]}, justo en el eje: $${un} = ${zTex(...real)}$`, simpler: T`En los ejes: $0$ es $1$, $\frac{\pi}{2}$ es $i$, $\pi$ es $-1$ y $\frac{3\pi}{2}$ es $-i$. Multiplicado por ${m}.`, uses: 'C6', ask: { prompt: T`¿Cuánto da $${un}$?`, field: field('', right) } },
      { shown: T`Tenía que dar $${zTex(...claim)}$: es ${yes ? 'verdadero' : 'falso'}.`, simpler: 'En el parcial, esta cuenta es la justificación: escribila siempre.', uses: 'C1', ask: { prompt: 'Entonces, ¿verdadero o falso?', field: verdict(yes, '') } },
    ],
    mistakes: [
      wrong('conclusion', [right, says(!yes)], T`La cuenta está bien. Compará: te dio $${zTex(...real)}$ y tenía que dar $${zTex(...claim)}$.`),
      wrong('signo-eje', answers([-real[0] + 0, -real[1] + 0]), T`El número está bien, el signo no. El argumento es $${piTex(total)}$: fijate para qué lado queda.`),
      wrong('cruza-ejes', answers([real[1], real[0]]), T`El argumento es $${piTex(total)}$. ${q % 2 ? T`Está arriba o abajo: lleva la $i$` : T`Está a los costados: no lleva $i$`}.`),
      wrong('modulo-por-n', answers(times(s * n, q)), T`El módulo se eleva, no se multiplica: $${s}^${n} = ${m}$.`),
    ],
  });
}

/** [n, módulo de la raíz] con números que no se van de tamaño. */
const SIZES: [number, number][] = [[2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [3, 2], [3, 3], [3, 4], [3, 5], [4, 2], [4, 3], [5, 2], [6, 2]];
const HARD = SIZES.filter(([n]) => n > 2);
const ANGLES = [rat(1, 2), rat(1, 3), rat(2, 3), rat(1, 4), rat(3, 4), rat(5, 4), rat(1), rat(3, 2), rat(4, 3), rat(5, 3)];
const chosen = (ex: Exercise) => { const a = ex.fields.at(-1)!.answer; return a.kind === 'choice' && a.id === 'si'; };
const power = (z: Cx, n: number): Cx => { let out: Cx = [1, 0]; for (let i = 0; i < n; i++) out = [out[0] * z[0] - out[1] * z[1], out[0] * z[1] + out[1] * z[0]]; return out; };
const root = (ex: Exercise) => polar(sizeVal(ex.fields[0].answer), argVal(ex.fields[1].answer));

const generators: Generator[] = [
  {
    variant: 'primera',
    verify: (ex) => {
      const n = Number(Object.keys(NAMES).find((k) => ex.prompt.includes(`raíz ${NAMES[Number(k)]}`)));
      // Es raíz, y ninguna otra tiene un argumento más chico.
      return nearCx(power(root(ex), n), given(ex, 'w')) && val(argVal(ex.fields[1].answer)) < 2 / n;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C8', 'primera', d));
      const [n, s] = r.pick(d === 1 ? SIZES.slice(0, 10) : d === 2 ? HARD : SIZES);
      if (d === 3) return primera(binNum(notable(r.pick([90, 180, 270]), s ** n)), s, n, d, seed);
      return primera(expNum([s ** n, 1], r.pick(ANGLES)), s, n, d, seed);
    },
  },
  {
    variant: 'siguiente',
    verify: (ex) => {
      const n = Number(/las (\d) raíces/.exec(ex.prompt)![1]);
      const k = Number(/está (\d) lugares/.exec(ex.prompt)?.[1] ?? 1);
      const z = given(ex, 'z');
      const t = (2 * Math.PI * k) / n;
      return nearCx(root(ex), [z[0] * Math.cos(t) - z[1] * Math.sin(t), z[0] * Math.sin(t) + z[1] * Math.cos(t)]);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C8', 'siguiente', d));
      const n = d === 1 ? r.pick([2, 3, 4]) : d === 2 ? r.pick([3, 4, 5, 6]) : r.pick([4, 5, 6]);
      const a = r.pick([rat(1, 6), rat(1, 4), rat(1, 3), rat(1, 5), rat(1, 2), rat(1, 8), rat(1, 10)].filter((x) => val(x) < 2 / n && add(x, rat(2, n)).d <= 24));
      return siguiente(r.int(2, 9), a, n, d === 3 ? r.int(2, n - 1) : 1, d, seed);
    },
  },
  notReal({
    variant: 'verificar',
    verify: (ex) => {
      const f = formulas(ex.prompt);
      const [, n, claim] = /^z\^(\d) = (.*)$/.exec(f[1])!;
      const real = power(given(ex, 'u'), Number(n));
      return nearCx(cxVal(ex.fields[0].answer), real) && nearCx(evalCx(claim), real) === chosen(ex);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C8', 'verificar', d));
      for (;;) {
        const [n, s] = r.pick(d === 1 ? SIZES.slice(0, 8) : d === 2 ? HARD.slice(0, 4) : HARD);
        const q = r.int(0, 3);
        const a = rat(q + 4 * r.int(0, n - 1), 2 * n);
        // Un argumento de vuelta entera o de eje se ve a ojo: no sirve para practicar.
        if (a.n === 0 || (d > 1 && a.d <= 2)) continue;
        const real = times(s ** n, turn(mul(a, rat(n))).n * (turn(mul(a, rat(n))).d === 1 ? 2 : 1));
        const lies: [number, number][] = [[-real[0] + 0, -real[1] + 0], [real[1], real[0]]];
        if (s * n !== s ** n) lies.push([Math.sign(real[0]) * s * n + 0, Math.sign(real[1]) * s * n + 0]);
        return verificar(s, a, n, r.chance(0.5) ? real : r.pick(lies), d, seed);
      }
    },
  }),
];

export const C8: SkillContent = {
  id: 'C8',
  cards: [
    { body: T`**La raíz es elevar al revés:** al módulo le hacés la raíz y al argumento lo dividís. La primera raíz cúbica de $8e^{\frac{\pi}{2}i}$ es $2e^{\frac{\pi}{6}i}$.` },
    { body: T`**Pero hay más de una.** Un número tiene 2 raíces cuadradas, 3 cúbicas, 4 cuartas. Todas en un mismo círculo, repartidas en partes iguales.` },
    { body: T`**De una a la siguiente** sumás la vuelta entera dividida por la cantidad. Con 3 raíces, cada salto es $2\pi \div 3 = \frac{2\pi}{3}$.` },
  ],
  worked: [primera(expNum([27, 1], rat(3, 4)), 3, 3, 2, 0), siguiente(2, rat(1, 4), 3, 1, 1, 0)],
  generators,
  mistakeNames: {
    'divide-modulo': 'Dividir el módulo en vez de hacerle la raíz',
    'angulo-igual': 'Olvidarse de dividir el argumento',
    'multiplica-angulo': 'Multiplicar el argumento en vez de dividirlo',
    'sin-raiz': 'Olvidarse de la raíz del módulo',
    'medio-salto': 'Repartir media vuelta en vez de la vuelta entera',
    'duplica-angulo': 'Multiplicar el argumento en vez de sumar el salto',
    'un-salto': 'Saltar una sola vez',
    'eleva-modulo': 'Cambiar el módulo al pasar a otra raíz',
    'conclusion': 'Hacer bien las cuentas y comparar mal',
    'signo-eje': 'Equivocarse el signo al ubicar el resultado',
    'cruza-ejes': 'Poner o sacar la i donde no va',
    'modulo-por-n': 'Multiplicar el módulo por el exponente en vez de elevarlo',
  },
};
