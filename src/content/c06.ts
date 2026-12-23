import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { type Rat, add, rat } from '../math/rational';
import { evalCx, formulas, near, nearCx } from '../math/texeval';
import { QUADS, SEN, cosTex, place, quadOf, sinTex } from './b14';
import { T, choose, exercise, field, mix, notReal, num } from './build';
import { type Polar, type Surd, angleOf, arg, argVal, expTex, given, notable, polar, sTex, size, sizeVal, trigTex, turn, value, wrong, zOf } from './complejos';
import { moduleMistakes, moduleSteps } from './c04';
import { argMistakes, argSteps, seenAt } from './c05';
import { piTex } from './show';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';
import { val } from './verify';

/** La forma del ítem 2a: de a + bi a exponencial. */
export function aExponencial(z: Polar, d: Difficulty, seed: number): Exercise {
  const a = angleOf(z);
  const axis = z.deg % 90 === 0;
  const steps = [
    ...(axis ? [{ shown: T`Está justo en un eje: el módulo es la distancia al centro, $${sTex(z.mod)}$.`, simpler: 'No hace falta Pitágoras: solo se mueve para un lado.', uses: 'C4' as const, ask: { prompt: '¿Cuál es el módulo?', field: field('', size(z.mod)) } }] : moduleSteps(z.re, z.im, z.mod)),
    ...argSteps(z),
  ];
  return exercise('C6', 'a-exponencial', d, seed, {
    prompt: T`Escribí $z = ${zOf(z)}$ en forma exponencial: ¿qué módulo y qué argumento lleva?`,
    hint: T`La forma exponencial es el módulo por $e$ elevado al argumento por $i$. Hacen falta esas dos cosas.`,
    fields: [field('Módulo', size(z.mod)), field('Argumento', arg(a))],
    at: [{ z: value(z), alpha: val(a) * Math.PI }],
    mode: d === 3 ? 'papel' : 'escribir',
    steps: [...steps, { shown: T`Lo armamos: $z = ${expTex(z.mod, a)}$`, simpler: T`Adelante va el módulo. Arriba de la $e$, el argumento con la $i$.`, uses: 'C5' }],
    // El argumento ya sale en el anterior: el último solo lo arma.
    reveals: seenAt(z, steps.length),
    mistakes: [
      ...argMistakes(z).map((m) => wrong(m.id, [size(z.mod), m.given], `El módulo está bien. ${m.message}`)),
      ...(axis ? [] : moduleMistakes(z.re, z.im, z.mod).filter((m) => m.id !== 'resta-cuadrados').map((m) => wrong(m.id, [m.given, arg(a)], `El argumento está bien. ${m.message}`))),
    ],
  });
}

/** Un valor con el mismo casillero que el correcto, dividido por el módulo. */
function perUnit(part: Surd, mod: Surd): Answer | null {
  if (mod[1] !== 1) return null;
  return part[1] === 1 ? num(rat(part[0], mod[0])) : { kind: 'surd', coef: rat(part[0], mod[0]), rad: part[1] };
}
const minus = (s: Surd): Surd => [s[0] === 0 ? 0 : -s[0], s[1]];

export function aBinomica(z: Polar, trig: boolean, d: Difficulty, seed: number): Exercise {
  const a = angleOf(z);
  const [c, s] = [cosTex(z.deg), sinTex(z.deg)];
  const m = sTex(z.mod);
  const axis = z.deg % 90 === 0;
  const by = (t: string) => (t.startsWith('-') ? T`\left(${t}\right)` : t);
  const shown = trig ? trigTex(z.mod, a) : expTex(z.mod, a);
  const right = [size(z.re), size(z.im)];
  const pair = (re: Surd, im: Surd) => (re[1] === z.re[1] && im[1] === z.im[1] ? [size(re), size(im)] : [null]);
  return exercise('C6', 'a-binomica', d, seed, {
    prompt: T`Escribí $${shown}$ en la forma $a + bi$.`,
    hint: T`La parte real es el módulo por el coseno. La imaginaria, el módulo por el seno.`,
    fields: [field('Parte real', right[0]), field('Parte imaginaria', right[1])],
    at: [{ a: value(z)[0], b: value(z)[1] }],
    steps: [
      { shown: T`El módulo es $${m}$ y el argumento $${piTex(a)}$. ${axis ? 'Está justo en un eje.' : `Está en el ${place(z.deg)}.`}`, simpler: trig ? T`Lo de adelante es el módulo. El ángulo está adentro del coseno y del seno.` : T`Lo de adelante es el módulo. Arriba de la $e$, lo que acompaña a la $i$ es el argumento.`, uses: 'C5', ...(axis ? { ask: { prompt: '¿Cuál es el argumento?', field: field('', arg(a)) } } : { ask: { prompt: T`¿Dónde queda $${piTex(a)}$?`, field: choose('', String(quadOf(z.deg)), QUADS) } }) },
      { shown: T`Buscamos los dos valores: $\cos ${piTex(a)} = ${c}$ y $${SEN} ${piTex(a)} = ${s}$`, simpler: 'De la lista de ángulos conocidos, con el signo que toca por el cuadrante.', uses: 'B14' },
      { shown: T`Multiplicamos por el módulo: $${m} \cdot ${by(c)} = ${sTex(z.re)}$ y $${m} \cdot ${by(s)} = ${sTex(z.im)}$. Queda $${zOf(z)}$`, simpler: T`El que sale del coseno va solo. El que sale del seno va con la $i$.`, uses: 'B4', ask: { prompt: T`¿Cuánto da $${m} \cdot ${by(c)}$?`, field: field('Parte real', right[0]) } },
    ],
    // Con módulo 1, el coseno y el seno ya son las dos partes.
    ...(m === '1' ? { reveals: 1 } : {}),
    mistakes: [
      wrong('signo-cuadrante', pair(minus(z.re), z.im), T`Los números están bien. Revisá el signo de la parte real: ${axis ? 'mirá para qué lado queda' : `está en el ${place(z.deg)}`}.`),
      wrong('signo-cuadrante', pair(z.re, minus(z.im)), T`Los números están bien. Revisá el signo de la parte con $i$: ${axis ? 'mirá para qué lado queda' : `está en el ${place(z.deg)}`}.`),
      wrong('signo-cuadrante', pair(minus(z.re), minus(z.im)), `Los números están bien, pero los dos signos son al revés: ${axis ? 'mirá para qué lado queda' : `está en el ${place(z.deg)}`}.`),
      axis && wrong('cruza-ejes', [right[1], right[0]], T`Están cruzadas. En los ejes: ${z.deg % 180 === 0 ? T`a los costados no hay parte con $i$` : 'arriba o abajo no hay parte real'}.`),
      !axis && wrong('sin-modulo', [perUnit(z.re, z.mod), perUnit(z.im, z.mod)], T`Esos son el coseno y el seno. Falta multiplicar los dos por el módulo, $${m}$.`),
    ],
  });
}

/** Un número escrito con un menos adelante, o en forma trigonométrica. */
function leer(mod: Surd, a: Rat, form: 'exp' | 'trig' | 'menos', d: Difficulty, seed: number): Exercise {
  const right = form === 'menos' ? turn(add(a, rat(1))) : a;
  const shown = form === 'trig' ? trigTex(mod, a) : `${form === 'menos' ? '-' : ''}${expTex(mod, a)}`;
  const m = sTex(mod);
  const swapped = mod[1] === 1 && a.d === 1;
  return exercise('C6', 'leer', d, seed, {
    prompt: T`¿Qué módulo y qué argumento tiene $z = ${shown}$?`,
    hint: form === 'menos' ? 'El módulo es una distancia: nunca es negativo. El menos te manda para el otro lado, media vuelta.' : form === 'trig' ? 'El módulo es lo de adelante. El argumento es el ángulo que está adentro del coseno y del seno.' : T`El módulo es lo que está adelante. El argumento, lo que acompaña a la $i$ arriba de la $e$.`,
    fields: [field('Módulo', size(mod)), field('Argumento', arg(right))],
    at: [{ z: polar(sizeVal(size(mod)), right) }],
    steps: form === 'menos' ? [
      { shown: T`El módulo es una distancia, siempre positiva: $${m}$. El menos no forma parte.`, simpler: T`El número y su opuesto están a la misma distancia del centro, uno enfrente del otro.`, uses: 'C4', ask: { prompt: '¿Cuál es el módulo?', field: field('', size(mod)) } },
      { shown: T`El menos manda el punto justo enfrente: media vuelta más. $\arg(z) = ${piTex(a)} + \pi${val(a) >= 1 ? T` - 2\pi` : ''} = ${piTex(right)}$`, simpler: T`Media vuelta es $\pi$.${val(a) >= 1 ? T` Como se pasa de la vuelta entera, le sacamos $2\pi$: es el mismo lugar.` : T` Es lo mismo que multiplicar por $e^{\pi i}$, que vale $-1$.`}`, uses: 'B14', ask: { prompt: T`¿Cuánto da $${piTex(a)} + \pi$?`, field: field('', arg(right)) } },
    ] : [
      { shown: T`Lo de adelante es el módulo: $${m}$.`, simpler: 'Es la distancia al centro.', uses: 'C4', ask: { prompt: '¿Cuál es el módulo?', field: field('', size(mod)) } },
      { shown: form === 'trig' ? T`El ángulo del coseno y del seno es el argumento: $${piTex(a)}$. Es $z = ${expTex(mod, a)}$` : T`Lo que acompaña a la $i$ arriba es el argumento: $${piTex(a)}$.`, simpler: form === 'trig' ? 'Son dos formas de escribir lo mismo: la exponencial es la corta.' : T`La $i$ no se pone en la respuesta: es solo parte de la escritura.`, uses: 'C5', ask: { prompt: '¿Cuál es el argumento?', field: field('', arg(right)) } },
    ],
    mistakes: [
      form === 'menos' && mod[1] === 1 && wrong('modulo-negativo', [num(-mod[0]), arg(a)], T`El módulo es una distancia: no puede ser negativo. El menos se cuenta en el ángulo, sumando $\pi$.`),
      form === 'menos' && mod[1] === 1 && wrong('modulo-negativo', [num(-mod[0]), arg(right)], T`El argumento está bien. El módulo es una distancia: nunca es negativo.`),
      form === 'menos' && wrong('menos-borrado', [size(mod), arg(a)], T`Te olvidaste del menos de adelante: manda el punto justo enfrente. Al argumento se le suma $\pi$.`),
      form !== 'menos' && mod[1] === 1 && !swapped && wrong('cruza-ejes', [num(a), arg(rat(mod[0]))], T`Están cambiados de lugar. El módulo va adelante y el argumento es el ángulo, el que tiene $\pi$.`),
    ],
  });
}

const [FIRST, REST] = [[30, 45, 60], [120, 135, 150, 210, 225, 240, 300, 315, 330]];
const AXIS = [90, 180, 270];
const fits = (ex: Exercise) => {
  const a = argVal(ex.fields[1].answer);
  return nearCx(polar(sizeVal(ex.fields[0].answer), a), given(ex, 'z')) && val(a) >= 0 && val(a) < 2;
};

const generators: Generator[] = [
  notReal({
    variant: 'a-exponencial', verify: fits,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C6', 'a-exponencial', d));
      if (d === 1) return aExponencial(notable(r.pick([...FIRST, 90]), r.int(1, 4)), d, seed);
      return aExponencial(notable(r.pick(d === 2 ? [...REST, ...AXIS] : REST), r.int(1, d === 2 ? 3 : 4)), d, seed);
    },
  }),
  {
    variant: 'a-binomica',
    verify: (ex) => {
      const z = evalCx(formulas(ex.prompt)[0]);
      return near(z[0], sizeVal(ex.fields[0].answer)) && near(z[1], sizeVal(ex.fields[1].answer));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C6', 'a-binomica', d));
      if (d === 1) return aBinomica(notable(r.pick([...FIRST, ...AXIS]), r.int(1, 5)), false, d, seed);
      return aBinomica(notable(r.pick(REST), r.int(1, d === 2 ? 3 : 5)), d === 3 && r.chance(0.5), d, seed);
    },
  },
  {
    variant: 'leer', verify: fits,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C6', 'leer', d));
      const mod: Surd = r.chance(0.2) ? [r.int(1, 3), r.pick([2, 3, 5])] : [r.int(2, 9), 1];
      const den = r.pick([3, 4, 5, 6, 8]);
      const a = rat(r.int(1, 2 * den - 1), den);
      return leer(mod, a, d === 1 ? 'exp' : d === 2 ? 'trig' : 'menos', d, seed);
    },
  },
];

export const C6: SkillContent = {
  id: 'C6',
  cards: [
    { body: T`**Otra forma de escribir el mismo número.** En vez de decir cuánto al costado y cuánto arriba, decís la distancia y el ángulo: $2e^{\frac{\pi}{3}i}$ tiene módulo 2 y argumento $\frac{\pi}{3}$.` },
    { body: T`**Para llegar, dos cuentas que ya sabés:** el módulo con Pitágoras y el argumento mirando el cuadrante. Después lo armás: $1 + i = \sqrt{2}e^{\frac{\pi}{4}i}$.` },
    { body: T`**Para volver, coseno y seno.** $2e^{\frac{\pi}{3}i} = 2\left(\cos \frac{\pi}{3} + i \operatorname{sen} \frac{\pi}{3}\right) = 1 + \sqrt{3}\,i$. El coseno da la parte real.` },
  ],
  worked: [aExponencial(notable(135, 2), 2, 0), aBinomica(notable(330, 2), false, 2, 0)],
  generators,
  mistakeNames: {
    'otro-lugar': 'Ubicar mal el número en el plano',
    'sin-mover': 'Quedarse con el ángulo del primer cuadrante',
    'seno-por-coseno': 'Confundir seno con coseno',
    'suma-lados': 'Sumar las dos partes en vez de usar Pitágoras',
    'sin-raiz': 'Olvidarse de la raíz del módulo',
    'signo-cuadrante': 'Poner mal los signos según el cuadrante',
    'cruza-ejes': 'Cambiar de lugar los dos valores',
    'sin-modulo': 'Olvidarse de multiplicar por el módulo',
    'modulo-negativo': 'Poner un módulo negativo',
    'menos-borrado': 'Olvidarse del menos de adelante',
  },
};
