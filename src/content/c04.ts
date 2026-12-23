import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { near } from '../math/texeval';
import { T, choose, exercise, field, mix, num } from './build';
import { AXES, type Surd, cx, cxVal, given, rootOf, sPar, sSquare, sTex, sVal, size, sizeLike, sizeVal, surdZ, swapTex, wrong, zTex } from './complejos';
import { plane, triangle } from './figures';
import type { Difficulty, Exercise, Field, Generator, SkillContent, Step } from './types';

type Z = readonly [re: number, im: number];
const SIDES = { derecha: 'Derecha', izquierda: 'Izquierda' };
const side = (n: number) => (n < 0 ? 'izquierda' : 'derecha');
const height = (n: number) => (n < 0 ? 'abajo' : 'arriba');
const point = ([x, y]: Z): Answer => ({ kind: 'point', x, y });
const touch = (z: Z): Field => ({ label: '', answer: point(z), axes: AXES });

function ubicar(z: Z, swapped: boolean, d: Difficulty, seed: number): Exercise {
  const [a, b] = z;
  const shown = swapped ? swapTex(a, b) : zTex(a, b);
  return exercise('C4', 'ubicar', d, seed, {
    prompt: T`Tocá en el plano el número $z = ${shown}$.`,
    hint: T`La parte real te lleva a los costados. La que tiene la $i$, para arriba o para abajo.`,
    fields: [touch(z)],
    at: [{ z }],
    mode: 'tocar',
    steps: [
      { shown: a === 0 ? 'No hay parte real: no te movés para los costados.' : `La parte real es para los costados: ${Math.abs(a)} a la ${side(a)}.`, simpler: T`La real es la que va sin la $i$. Positiva es a la derecha, negativa a la izquierda.`, uses: 'C1', ...(a === 0 ? {} : { ask: { prompt: T`En $${shown}$, ¿para qué costado vas?`, field: choose('', side(a), SIDES) } }) },
      { shown: b === 0 ? T`No hay ninguna $i$: te quedás en la línea del medio.` : `La parte imaginaria es para arriba o abajo: ${Math.abs(b)} para ${height(b)}.`, simpler: T`Es el número que acompaña a la $i$. Positivo es para arriba, negativo para abajo.`, uses: 'B13', ask: { prompt: T`Tocá el número $${shown}$.`, field: touch(z) } },
    ],
    mistakes: [
      wrong('invierte-ejes', [point([b, a])], T`Están cambiadas. La parte real va para los costados, y la que tiene la $i$ para arriba o abajo.`),
      wrong('signo-lado', [point([-a, b])], T`La parte con $i$ está bien. En la real, positivo es a la derecha y negativo a la izquierda.`),
      wrong('signo-lado', [point([a, -b])], T`La parte real está bien. En la que tiene la $i$, positivo es para arriba y negativo para abajo.`),
    ],
  });
}

/** Los pasos de Pitágoras para |z|. */
export function moduleSteps(re: Surd, im: Surd, mod: Surd): [Step, Step] {
  const [p, q] = [sSquare(re), sSquare(im)];
  const n = p + q;
  const root = mod[1] === 1 ? T`\sqrt{${n}} = ${mod[0]}` : mod[0] === 1 ? T`\sqrt{${n}}` : T`\sqrt{${n}} = ${sTex(mod)}`;
  return [
    { shown: T`Pitágoras con las dos partes: $|z|^2 = ${sPar(re)}^2 + ${sPar(im)}^2 = ${p} + ${q} = ${n}$`, simpler: T`Los dos cuadrados dan positivo y se suman. La $i$ no entra en la cuenta: solo los números.`, uses: 'B13', ask: { prompt: T`¿Cuánto da $${sPar(re)}^2 + ${sPar(im)}^2$?`, field: field('', num(n)) } },
    { shown: T`Falta la raíz: $|z| = ${root}$`, simpler: mod[1] === 1 ? T`¿Qué número por sí mismo da ${n}? $${mod[0]} \cdot ${mod[0]} = ${n}$` : mod[0] > 1 ? T`$${n} = ${mod[0] ** 2} \cdot ${mod[1]}$, y la raíz de ${mod[0] ** 2} es ${mod[0]}: sale afuera.` : 'Esta raíz no da justa y no se puede simplificar: queda así.', uses: 'B4', ask: { prompt: T`Si $|z|^2 = ${n}$, ¿cuánto vale $|z|$?`, field: field('', size(mod)) } },
  ];
}
/** Los errores de módulo que comparten varios temas. */
export function moduleMistakes(re: Surd, im: Surd, mod: Surd): { id: string; given: Answer | null; message: string }[] {
  const n = sSquare(re) + sSquare(im);
  const less = Math.abs(sSquare(re) - sSquare(im));
  const whole = re[1] === 1 && im[1] === 1;
  return [
    { id: 'suma-lados', given: whole ? sizeLike(mod, [Math.abs(re[0]) + Math.abs(im[0]), 1]) : null, message: 'Sumaste las dos partes. El módulo va derecho desde el centro, en diagonal: sale con Pitágoras.' },
    { id: 'sin-raiz', given: sizeLike(mod, [n, 1]), message: T`Llegaste a $|z|^2 = ${n}$. Falta hacer la raíz.` },
    { id: 'resta-cuadrados', given: less > 0 ? sizeLike(mod, rootOf(less)) : null, message: T`Los cuadrados se suman siempre. La $i$ no entra en la cuenta, así que no hay ningún $i^2$.` },
  ];
}

export function modulo(re: Surd, im: Surd, d: Difficulty, seed: number): Exercise {
  const mod = rootOf(sSquare(re) + sSquare(im));
  return exercise('C4', 'modulo', d, seed, {
    prompt: T`¿Cuál es el módulo de $z = ${surdZ(re, im)}$?`,
    hint: T`El módulo es la distancia del centro al punto. Las dos partes son los lados de un triángulo: Pitágoras.`,
    fields: [field(T`$|z|$`, size(mod))],
    at: [{ z: [sVal(re), sVal(im)] }],
    ...(d === 1 ? { figure: triangle(Math.abs(re[0]), Math.abs(im[0]), '|z|') } : {}),
    steps: moduleSteps(re, im, mod),
    mistakes: moduleMistakes(re, im, mod).map((m) => wrong(m.id, [m.given], m.message)),
  });
}

function leer(z: Z, withMod: boolean, d: Difficulty, seed: number): Exercise {
  const [a, b] = z;
  const mod = rootOf(a * a + b * b);
  const f = cx(a, b);
  const rest = (x: Answer | null) => (withMod ? [x] : []);
  return exercise('C4', 'leer', d, seed, {
    prompt: withMod ? T`¿Qué número $z$ está marcado, y cuál es su módulo?` : T`¿Qué número $z$ está marcado?`,
    hint: T`Contá los cuadraditos desde el centro. Para los costados es la parte real; para arriba o abajo, la que lleva la $i$.`,
    figure: plane([{ x: a, y: b, label: 'z' }], false, AXES),
    fields: [field(T`$z$`, f), ...(withMod ? [field(T`$|z|$`, size(mod))] : [])],
    at: [{ z }],
    steps: [
      { shown: a === 0 ? 'No se mueve para los costados: la parte real es 0.' : `Para los costados: ${Math.abs(a)} a la ${side(a)}. La parte real es $${a}$.`, simpler: 'Desde el centro, contá cuántos cuadraditos hay hasta quedar justo arriba o abajo del punto.', uses: 'B13', ask: { prompt: '¿Cuál es la parte real?', field: field('', num(a)) } },
      { shown: `${b === 0 ? 'No sube ni baja: la parte imaginaria es 0.' : `Para arriba o abajo: ${Math.abs(b)} para ${height(b)}.`} Entonces $z = ${zTex(a, b)}$`, simpler: T`Para arriba es positivo y para abajo negativo. Ese número va con la $i$.`, uses: 'C1', ask: { prompt: T`¿Qué número es $z$?`, field: field('', f) } },
      ...(withMod ? moduleSteps([a, 1], [b, 1], mod) : []),
    ],
    mistakes: [
      wrong('invierte-ejes', [cx(b, a), ...rest(size(mod))], T`Están cambiadas. Lo que va para los costados es la parte real; para arriba o abajo, la que lleva la $i$.`),
      wrong('signo-lado', [cx(-a, b), ...rest(size(mod))], 'Fijate el signo de la parte real: a la izquierda del centro es negativo.'),
      wrong('signo-lado', [cx(a, -b), ...rest(size(mod))], T`Fijate el signo de la parte con $i$: abajo del centro es negativo.`),
      ...(withMod ? moduleMistakes([a, 1], [b, 1], mod).map((m) => wrong(m.id, [f, m.given], m.message)) : []),
    ],
  });
}

const TRIPLES: Z[] = [[3, 4], [4, 3], [6, 8], [8, 6], [5, 12], [12, 5], [9, 12], [12, 9], [8, 15], [15, 8]];
const generators: Generator[] = [
  {
    variant: 'ubicar',
    verify: (ex) => { const [z, a] = [given(ex, 'z'), ex.fields[0].answer]; return a.kind === 'point' && near(a.x, z[0]) && near(a.y, z[1]) && Math.max(Math.abs(a.x), Math.abs(a.y)) <= 6; },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C4', 'ubicar', d));
      const n = () => r.pick([-1, 1]) * r.int(1, 6);
      if (d === 3 && r.chance(0.5)) { const v = n(); return ubicar(r.chance(0.5) ? [0, v] : [v, 0], false, d, seed); }
      for (;;) {
        const z: Z = d === 1 ? [r.int(1, 6), r.int(1, 6)] : [n(), n()];
        if (z[0] !== z[1] && (d === 1 || z[0] < 0 || z[1] < 0)) return ubicar(z, d === 3, d, seed);
      }
    },
  },
  {
    variant: 'modulo',
    verify: (ex) => near(Math.hypot(...given(ex, 'z')), sizeVal(ex.fields[0].answer)),
    make(seed, d) {
      const r = makeRng(mix(seed, 'C4', 'modulo', d));
      const s = () => r.pick([-1, 1]);
      if (d === 1) { const [a, b] = r.pick(TRIPLES); return modulo([a, 1], [b, 1], d, seed); }
      // Con raíces adentro, como los que aparecen en los parciales.
      if (d === 3 && r.chance(0.5)) {
        const [p, q]: [Surd, Surd] = [[s() * r.int(1, 3), r.pick([2, 3, 5, 7])], [s() * r.int(1, 4), 1]];
        return r.chance(0.5) ? modulo(p, q, d, seed) : modulo(q, p, d, seed);
      }
      for (;;) {
        const [a, b] = [s() * r.int(1, 9), s() * r.int(1, 9)];
        const mod = rootOf(a * a + b * b);
        if (mod[1] > 1 && mod[0] > 1 === (d === 3)) return modulo([a, 1], [b, 1], d, seed);
      }
    },
  },
  {
    variant: 'leer',
    verify: (ex) => {
      const [, px, py] = /<circle cx="([\d.]+)" cy="([\d.]+)"/.exec(ex.figure!)!.map(Number);
      const seen: Z = [(px - 169) / 26, (169 - py) / 26];
      const z = cxVal(ex.fields[0].answer);
      return near(z[0], seen[0]) && near(z[1], seen[1]) && (!ex.fields[1] || near(sizeVal(ex.fields[1].answer), Math.hypot(...seen)));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C4', 'leer', d));
      const n = () => r.pick([-1, 1]) * r.int(1, 6);
      for (;;) {
        const z: Z = d === 1 ? [r.int(1, 6), r.int(1, 6)] : [n(), n()];
        if (z[0] !== z[1] && (d === 1 || z[0] < 0 || z[1] < 0)) return leer(z, d === 3, d, seed);
      }
    },
  },
];

export const C4: SkillContent = {
  id: 'C4',
  cards: [
    { body: T`**Cada complejo es un punto del plano.** En $3 - 2i$ vas 3 a la derecha, que es la parte real, y 2 para abajo, que es la imaginaria.`, figure: plane([{ x: 3, y: -2, label: '3 – 2i' }], true, AXES) },
    { body: T`**El módulo es la distancia al centro.** Se escribe $|z|$ y sale con Pitágoras: $|4 + 3i| = \sqrt{16 + 9} = 5$.`, figure: triangle(4, 3, '5') },
    { body: T`**La $i$ no entra en la cuenta.** En $|2 - 5i|$ se usan el 2 y el $-5$: $\sqrt{4 + 25} = \sqrt{29}$. Los cuadrados siempre se suman.` },
  ],
  worked: [modulo([6, 1], [-8, 1], 2, 0), modulo([1, 3], [-1, 1], 3, 0)],
  generators,
  mistakeNames: {
    'invierte-ejes': 'Cambiar de lugar la parte real y la imaginaria en el plano',
    'signo-lado': 'Ir para el lado contrario por el signo',
    'suma-lados': 'Sumar las dos partes en vez de usar Pitágoras',
    'sin-raiz': 'Olvidarse de la raíz al final',
    'resta-cuadrados': 'Restar los cuadrados por culpa de la i',
  },
};
