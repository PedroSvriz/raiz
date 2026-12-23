import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { rat } from '../math/rational';
import { near } from '../math/texeval';
import { QUAD, QUADS, SEN, cosTex, place, quadOf, refOf, sinTex, via } from './b14';
import { T, choose, exercise, field, frac, mix } from './build';
import { AXES, type Polar, type Surd, angleOf, arg, argVal, given, notable, sTex, sVal, sizeVal, size, surdZ, swapTex, value, wrong, zOf } from './complejos';
import { moduleMistakes, moduleSteps } from './c04';
import { circle, plane } from './figures';
import { piTex } from './show';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent, Step } from './types';
import { val } from './verify';

const deg = (g: number) => arg(rat(g, 180));
const degTex = (g: number) => piTex(rat(g, 180));
const onAxis = (z: Polar) => z.deg % 90 === 0;
const AXIS = { 0: 'A la derecha', 1: 'Arriba', 2: 'A la izquierda', 3: 'Abajo' };
const LIST = T`a la derecha $0$, arriba $\frac{\pi}{2}$, a la izquierda $\pi$, abajo $\frac{3\pi}{2}$`;

/** El último paso: del ángulo del primer cuadrante al que corresponde. */
export function placeStep(z: Polar, letter = 'z'): Step {
  const ref = refOf(z.deg);
  const q = quadOf(z.deg);
  const total = degTex(z.deg);
  if (q === 0) return { shown: T`Está en el primer cuadrante, así que es ese mismo: $\arg(${letter}) = ${total}$`, simpler: 'En el primer cuadrante no hay que mover nada.', uses: 'B14', ask: { prompt: T`Entonces, ¿cuánto es $\arg(${letter})$?`, field: field('', deg(z.deg)) } };
  return {
    shown: T`Está en el ${QUAD[q]} cuadrante. Lo llevamos ahí: $\arg(${letter}) = ${via(z.deg, ref)} = ${total}$`,
    simpler: ['', T`En el segundo le falta eso para media vuelta, que es $\pi$: se resta.`, T`En el tercero se pasó de media vuelta, que es $\pi$: se suma.`, T`En el cuarto le falta eso para la vuelta entera, que es $2\pi$: se resta.`][q],
    uses: 'B14', ask: { prompt: T`¿Cuánto da $${via(z.deg, ref)}$?`, field: field('', deg(z.deg)) },
  };
}
/** Todos los pasos para el argumento. Con `mod`, ya se calculó el módulo. */
export function argSteps(z: Polar, letter = 'z'): Step[] {
  const shown = zOf(z);
  const ref = refOf(z.deg);
  if (onAxis(z)) {
    const k = z.deg / 90;
    return [
      { shown: `Lo ubicamos: ${z.deg % 180 === 0 ? T`no tiene parte con $i$` : 'no tiene parte real'}, así que está justo en un eje, ${AXIS[k as 0].toLowerCase()}.`, simpler: T`La parte real va para los costados. La que tiene la $i$, para arriba o abajo.`, uses: 'C4', ask: { prompt: T`¿Para dónde queda $${shown}$?`, field: choose('', String(k), AXIS) } },
      { shown: T`En los ejes es directo: ${LIST}. Entonces $\arg(${letter}) = ${degTex(z.deg)}$`, simpler: T`Se gira desde la derecha para arriba, y cada eje suma un cuarto de vuelta, que es $\frac{\pi}{2}$.`, uses: 'B14', ask: { prompt: T`¿Cuánto es $\arg(${letter})$?`, field: field('', deg(z.deg)) } },
    ];
  }
  const where: Step = { shown: T`Lo ubicamos por los signos: $${shown}$ está en el ${place(z.deg)}.`, simpler: T`Parte real positiva es a la derecha. Parte con $i$ positiva es arriba. Negativas, para el otro lado.`, uses: 'C4', ask: { prompt: T`¿Dónde queda $${shown}$?`, field: choose('', String(quadOf(z.deg)), QUADS) } };
  if (ref === 45) return [where, { shown: T`Sin los signos, las dos partes miden lo mismo. Es la diagonal justa: forma $\frac{\pi}{4}$ con el eje.`, simpler: T`Igual para el costado que para arriba: es la mitad de un cuarto de vuelta, 45 grados.`, uses: 'B14' }, placeStep(z, letter)];
  const [c, s] = [cosTex(z.deg), sinTex(z.deg)];
  const over = (part: Surd, v: string) => { const f = frac(sTex(part), sTex(z.mod)); return f === v ? f : `${f} = ${v}`; };
  return [
    where,
    { shown: T`Dividimos cada parte por el módulo, $${sTex(z.mod)}$: $\cos \alpha = ${over(z.re, c)}$ y $${SEN} \alpha = ${over(z.im, s)}$`, simpler: T`Al dividir por el módulo, el punto cae en el círculo de radio 1. Ahí el costado es el coseno y la altura el seno.`, uses: 'B14' },
    { shown: T`Sin los signos, el ángulo que tiene seno $${sinTex(ref)}$ es $${degTex(ref)}$.`, simpler: T`De la lista: el seno vale $\frac{1}{2}$ en $\frac{\pi}{6}$, y $\frac{\sqrt{3}}{2}$ en $\frac{\pi}{3}$.`, uses: 'B14', ask: { prompt: T`En el primer cuadrante, ¿qué ángulo tiene seno $${sinTex(ref)}$?`, field: field('', deg(ref)) } },
    placeStep(z, letter),
  ];
}

/** En el primer cuadrante, el ángulo con el eje ya es el argumento: se ve un paso antes. */
export const seenAt = (z: Polar, steps: number): number => (z.deg % 90 !== 0 && z.deg < 90 ? steps - 2 : steps - 1);

/** Los argumentos equivocados más comunes para un número. */
export function argMistakes(z: Polar): { id: string; given: Answer; message: string }[] {
  if (onAxis(z)) return [0, 90, 180, 270].filter((g) => g !== z.deg).map((g) => ({ id: 'otro-lugar', given: deg(g), message: T`Ese es el de los que están ${AXIS[(g / 90) as 0].toLowerCase()}. En orden: ${LIST}.` }));
  const ref = refOf(z.deg);
  const in4 = (g: number) => [g, 180 - g, 180 + g, 360 - g];
  return [
    ...(z.deg > 90 ? [{ id: 'sin-mover', given: deg(ref), message: T`Ese es el ángulo con el eje. Falta llevarlo a su lugar: está en el ${place(z.deg)}.` }] : []),
    ...in4(ref).filter((g) => g !== z.deg && g !== ref).map((g) => ({ id: 'otro-lugar', given: deg(g), message: T`Ese queda en el ${place(g)}. Y $${zOf(z)}$ está en el ${place(z.deg)}.` })),
    { id: 'seno-por-coseno', given: deg(in4(90 - ref)[quadOf(z.deg)]), message: T`El cuadrante está bien, pero cruzaste seno con coseno. La parte real va con el coseno.` },
  ];
}

export function argumento(z: Polar, variant: 'ejes' | 'notables', withMod: boolean, d: Difficulty, seed: number, figure?: string): Exercise {
  const right = arg(angleOf(z));
  const hint = onAxis(z) ? 'El argumento es el ángulo desde la derecha, girando para arriba. Ubicá el número: está justo en un eje.'
    : refOf(z.deg) === 45 ? 'Ubicalo en el plano. Las dos partes miden lo mismo, así que está en una diagonal.'
      : 'Primero mirá en qué cuadrante está. Después dividí cada parte por el módulo: te quedan el coseno y el seno.';
  const steps = [...(withMod ? (onAxis(z) ? [{ shown: T`Está justo en un eje: el módulo es la distancia al centro, $${sTex(z.mod)}$.`, simpler: 'No hace falta Pitágoras: solo se mueve para un lado.', uses: 'C4' as const, ask: { prompt: '¿Cuál es el módulo?', field: field('', size(z.mod)) } }] : moduleSteps(z.re, z.im, z.mod)) : []), ...argSteps(z)];
  return exercise('C5', variant, d, seed, {
    prompt: withMod ? T`¿Qué módulo y qué argumento tiene $z = ${zOf(z)}$?` : T`¿Cuál es el argumento de $z = ${zOf(z)}$?`,
    hint,
    fields: [...(withMod ? [field('Módulo', size(z.mod))] : []), field('Argumento', right)],
    at: [{ z: value(z), alpha: (z.deg * Math.PI) / 180 }],
    ...(figure ? { figure } : {}),
    steps,
    reveals: seenAt(z, steps.length),
    mistakes: [
      ...argMistakes(z).map((m) => wrong(m.id, [...(withMod ? [size(z.mod)] : []), m.given], m.message)),
      ...(withMod && !onAxis(z) ? moduleMistakes(z.re, z.im, z.mod).filter((m) => m.id !== 'resta-cuadrados').map((m) => wrong(m.id, [m.given, right], `El argumento está bien. ${m.message}`)) : []),
    ],
  });
}

const BETWEEN = [T`Entre $0$ y $\frac{\pi}{2}$`, T`Entre $\frac{\pi}{2}$ y $\pi$`, T`Entre $\pi$ y $\frac{3\pi}{2}$`, T`Entre $\frac{3\pi}{2}$ y $2\pi$`];
function cuadrante(re: Surd, im: Surd, shown: string, d: Difficulty, seed: number): Exercise {
  const q = re[0] > 0 ? (im[0] > 0 ? 0 : 3) : im[0] > 0 ? 1 : 2;
  const f = choose('', String(q), Object.fromEntries(BETWEEN.map((t, i) => [i, t])));
  const names = QUADS as Record<number, string>;
  return exercise('C5', 'cuadrante', d, seed, {
    prompt: T`¿Entre qué valores está el argumento de $z = ${shown}$?`,
    hint: 'No hace falta calcular el ángulo. Alcanza con mirar los signos y ver en qué cuarto del plano cae.',
    fields: [f],
    at: [{ z: [sVal(re), sVal(im)] }],
    mode: 'elegir',
    steps: [
      { shown: T`Miramos los signos: la parte real es ${re[0] > 0 ? 'positiva' : 'negativa'} y la de la $i$ es ${im[0] > 0 ? 'positiva' : 'negativa'}. Queda ${names[q].toLowerCase()}.`, simpler: T`La real va para los costados y la de la $i$ para arriba o abajo. Positivo es derecha o arriba.`, uses: 'C4', ask: { prompt: T`¿Dónde queda $${shown}$?`, field: choose('', String(q), QUADS) } },
      { shown: `Es el ${QUAD[q]} cuadrante: ${BETWEEN[q].toLowerCase()}.`, simpler: T`Se arranca a la derecha en $0$ y se gira para arriba. Cada cuarto de vuelta suma $\frac{\pi}{2}$.`, uses: 'B14', ask: { prompt: `¿Entre qué valores están los del ${QUAD[q]} cuadrante?`, field: f } },
    ],
    mistakes: [0, 1, 2, 3].filter((i) => i !== q).map((i): Mistake => ({ id: 'otro-lugar', given: [{ kind: 'choice', id: String(i) }], message: T`Esos están ${names[i].toLowerCase()}. Por los signos, $${shown}$ queda ${names[q].toLowerCase()}.` })),
  });
}

const checks = (ex: Exercise) => {
  const z = given(ex, 'z');
  const t = val(argVal(ex.fields.at(-1)!.answer)) * Math.PI;
  const r = Math.hypot(...z);
  return near(r * Math.cos(t), z[0]) && near(r * Math.sin(t), z[1]) && (!ex.fields[1] || near(sizeVal(ex.fields[0].answer), r)) && t >= 0 && t < 2 * Math.PI;
};
const DIAGONAL = [45, 135, 225, 315];
const REST = [120, 150, 210, 240, 300, 330];

const generators: Generator[] = [
  {
    variant: 'ejes', verify: checks,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C5', 'ejes', d));
      const axis = r.pick([0, 90, 180, 270]);
      if (d === 1) { const z = notable(axis, r.int(1, 6)); return argumento(z, 'ejes', false, d, seed, plane([{ x: z.re[0], y: z.im[0], label: 'z' }], false, AXES)); }
      if (d === 2) return argumento(notable(r.pick(DIAGONAL), r.int(1, 9)), 'ejes', false, d, seed);
      return argumento(notable(r.chance(0.3) ? axis : r.pick(DIAGONAL), r.int(1, 9)), 'ejes', true, d, seed);
    },
  },
  {
    variant: 'cuadrante',
    verify: (ex) => {
      const z = given(ex, 'z');
      const t = (Math.atan2(z[1], z[0]) + 2 * Math.PI) % (2 * Math.PI);
      const a = ex.fields[0].answer;
      return a.kind === 'choice' && Number(a.id) === Math.floor(t / (Math.PI / 2));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C5', 'cuadrante', d));
      const n = (m = 9) => r.pick([-1, 1]) * r.int(1, m);
      const [a, b] = [n(), n()];
      if (d === 1) return cuadrante([a, 1], [b, 1], surdZ([a, 1], [b, 1]), d, seed);
      if (d === 2) return cuadrante([a, 1], [b, 1], swapTex(a, b), d, seed);
      const [re, im]: [Surd, Surd] = [[n(4), r.pick([2, 3, 5, 7])], [n(4), r.pick([1, 2, 3])]];
      return cuadrante(re, im, surdZ(re, im), d, seed);
    },
  },
  {
    variant: 'notables', verify: checks,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C5', 'notables', d));
      if (d === 1) return argumento(notable(r.pick([30, 60]), r.int(1, 6)), 'notables', false, d, seed);
      if (d === 2) return argumento(notable(r.pick(REST), r.int(1, 4)), 'notables', false, d, seed);
      return argumento(notable(r.pick([30, 60, ...REST]), r.int(1, 5)), 'notables', true, d, seed);
    },
  },
];

export const C5: SkillContent = {
  id: 'C5',
  cards: [
    { body: T`**El argumento es un ángulo.** Va desde el lado derecho hasta el número, girando para arriba. Se mide en radianes, de $0$ a $2\pi$.`, figure: circle(40, 'arg') },
    { body: T`**En los ejes es directo:** ${LIST}. Si las dos partes miden lo mismo, está en la diagonal: $\frac{\pi}{4}$ desde el eje.` },
    { body: T`**En los demás, dividí cada parte por el módulo.** Te quedan el coseno y el seno, y de ahí sale el ángulo. Los signos dicen en qué cuadrante está.` },
  ],
  worked: [argumento(notable(135, 3), 'ejes', false, 2, 0), argumento(notable(240, 1), 'notables', false, 2, 0)],
  generators,
  mistakeNames: {
    'otro-lugar': 'Ubicar mal el número en el plano',
    'sin-mover': 'Quedarse con el ángulo del primer cuadrante',
    'seno-por-coseno': 'Confundir seno con coseno',
    'suma-lados': 'Sumar las dos partes en vez de usar Pitágoras',
    'sin-raiz': 'Olvidarse de la raíz del módulo',
  },
};
