import { type Rng, makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { type Rat, rat, toTex } from '../math/rational';
import { evalTex, formulas, near } from '../math/texeval';
import { T, choose, exercise, field, mix, num } from './build';
import { circle } from './figures';
import { piTex } from './show';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent, Step } from './types';
import { val } from './verify';

const pi = (value: Rat, mod2 = false): Answer => ({ kind: 'pi', value, ...(mod2 ? { mod2 } : {}) });
const half = (degrees: number) => rat(degrees, 180);
export const SEN = T`\operatorname{sen}`;

/** Grados a radianes, o al revés. */
export function radianes(degrees: number, way: 'a-radianes' | 'a-grados', d: Difficulty, seed: number): Exercise {
  const r = half(degrees);
  const deg = T`${degrees}^\circ`;
  if (way === 'a-radianes') return exercise('B14', 'radianes', d, seed, {
    prompt: T`Pasá $${deg}$ a radianes.`,
    hint: T`La clave es una sola: $180^\circ = \pi$. Fijate qué parte de 180 es ${degrees}.`,
    fields: [field('En radianes', pi(r))],
    steps: [
      { shown: T`Vemos qué parte de $180^\circ$ es: $\frac{${degrees}}{180} = ${toTex(r)}$`, simpler: T`Es simplificar la fracción: dividir arriba y abajo por el mismo número.`, uses: 'B2', ask: { prompt: T`Simplificá $\frac{${degrees}}{180}$`, field: field('', num(r)) } },
      { shown: T`Como $180^\circ$ es $\pi$, queda $${deg} = ${piTex(r)}$`, simpler: T`Si 180 grados son un $\pi$ entero, esa parte de 180 es la misma parte de $\pi$.`, uses: 'B2', ask: { prompt: T`Entonces, ¿cuánto es $${deg}$ en radianes?`, field: field('', pi(r)) } },
    ],
    mistakes: [
      { id: 'invierte-factor', given: [pi(rat(180, degrees))], message: T`Diste vuelta la fracción. Va ${degrees} arriba y 180 abajo: es la parte de media vuelta que ocupa.` },
      { id: 'vuelta-entera', given: [pi(rat(degrees, 360))], message: T`Dividiste por 360. La vuelta entera es $2\pi$: el que vale $\pi$ es 180.` },
    ],
  });
  return exercise('B14', 'radianes', d, seed, {
    prompt: T`Pasá $${piTex(r)}$ a grados.`,
    hint: T`Donde dice $\pi$, poné $180^\circ$ y hacé la cuenta.`,
    fields: [field('En grados', num(degrees))],
    steps: [
      { shown: T`Cambiamos $\pi$ por 180: $${toTex(r)} \cdot 180$`, simpler: T`Son dos formas de medir el mismo ángulo: $\pi$ radianes es media vuelta, y media vuelta son 180 grados.`, uses: 'B2' },
      { shown: T`Hacemos la cuenta: $${toTex(r)} \cdot 180 = ${degrees}$`, simpler: r.d === 1 ? T`$${r.n} \cdot 180 = ${degrees}$` : T`Primero dividí: $180 \div ${r.d} = ${180 / r.d}$. Después multiplicá por ${r.n}.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $${toTex(r)} \cdot 180$?`, field: field('', num(degrees)) } },
    ],
    mistakes: [
      { id: 'invierte-factor', given: [num(rat(180 * r.d, r.n))], message: T`Diste vuelta la fracción: el ${r.n} va multiplicando y el ${r.d} dividiendo.` },
      { id: 'vuelta-entera', given: [num(degrees * 2)], message: T`Usaste 360 en lugar de $\pi$. La vuelta entera es $2\pi$: un $\pi$ solo son 180.` },
    ],
  });
}

/** Seno de 0, 30, 45, 60 y 90. El coseno es la misma lista al revés. */
const VALUES = ['0', T`\frac{1}{2}`, T`\frac{\sqrt{2}}{2}`, T`\frac{\sqrt{3}}{2}`, '1'];
const REFS = [0, 30, 45, 60, 90];
const minus = (t: string) => (t === '0' ? t : t.startsWith('-') ? t.slice(1) : `-${t}`);
/** El ángulo del primer cuadrante que tiene los mismos valores sin signo. */
export const refOf = (deg: number) => { const m = deg % 180; return m > 90 ? 180 - m : m; };
export const sinTex = (deg: number) => { const v = VALUES[REFS.indexOf(refOf(deg))]; return deg % 360 > 180 ? minus(v) : v; };
export const cosTex = (deg: number) => sinTex((deg + 90) % 360);
export const QUAD = ['primer', 'segundo', 'tercer', 'cuarto'];
export const quadOf = (deg: number) => Math.floor(deg / 90);
export const QUADS = { 0: 'Arriba a la derecha', 1: 'Arriba a la izquierda', 2: 'Abajo a la izquierda', 3: 'Abajo a la derecha' };
/** Cómo se llega al ángulo desde el del primer cuadrante. */
export const via = (deg: number, ref: number) => {
  const r = piTex(half(ref));
  return [r, T`\pi - ${r}`, T`\pi + ${r}`, T`2\pi - ${r}`][quadOf(deg)];
};
export const place = (deg: number) => `${QUAD[quadOf(deg)]} cuadrante, ${QUADS[quadOf(deg) as 0].toLowerCase()}`;

function notables(deg: number, fn: 'sen' | 'cos', radians: boolean, rng: Rng, d: Difficulty, seed: number): Exercise {
  const [right, other] = fn === 'sen' ? [sinTex(deg), cosTex(deg)] : [cosTex(deg), sinTex(deg)];
  const ref = refOf(deg);
  const angle = (g: number) => (radians ? piTex(half(g)) : T`${g}^\circ`);
  const f = fn === 'sen' ? SEN : T`\cos`;
  const call = T`${f}${radians ? T`\left(${angle(deg)}\right)` : T` ${angle(deg)}`}`;
  const first = deg <= 90;
  const spare = rng.shuffle([...VALUES, ...VALUES.slice(1).map(minus)]);
  const ids = [...new Set([right, other, minus(right), ...spare])].slice(0, 4);
  const id = (t: string) => t.replace(/[^\d-]/g, '');
  const options = Object.fromEntries(rng.shuffle(ids).map((t) => [`v${id(t)}`, T`$${t}$`]));
  const answer = choose('', `v${id(right)}`, options);
  const [name, axis] = fn === 'sen' ? ['El seno', 'la altura'] : ['El coseno', 'lo que avanza al costado'];
  const order = fn === 'sen' ? 'El seno crece' : 'El coseno baja';
  const list = (fn === 'sen' ? VALUES : [...VALUES].reverse()).map((v) => `$${v}$`).join(', ');
  const base = fn === 'sen' ? sinTex(ref) : cosTex(ref);
  const steps: Step[] = first
    ? [
      { shown: T`${name} es ${axis} en el círculo de radio 1. Para $${angle(deg)}$ miramos la lista de los ángulos conocidos.`, simpler: T`En el círculo de radio 1, el coseno va para el costado y el seno para arriba.`, uses: 'B13' },
      { shown: T`${order} de 0 a 90 grados: ${list}. Entonces $${call} = ${right}$`, simpler: T`Van en orden: para 0, 30, 45, 60 y 90 grados. ${radians ? T`Acá $${angle(deg)} = ${deg}^\circ$.` : 'Buscá el lugar que le toca.'}`, uses: 'B4', ask: { prompt: T`¿Cuánto vale $${call}$?`, field: answer } },
    ]
    : [
      { shown: T`$${angle(deg)}$ está en el ${place(deg)}.`, simpler: radians ? T`En grados es más fácil verlo: $${angle(deg)} = ${deg}^\circ$. De 0 a 90 es el primero, y así cada 90.` : 'De 0 a 90 es el primero, de 90 a 180 el segundo, hasta 270 el tercero y hasta 360 el cuarto.', uses: 'B13', ask: { prompt: T`¿Dónde queda $${angle(deg)}$?`, field: choose('', String(quadOf(deg)), QUADS) } },
      { shown: T`Sin el signo, vale lo mismo que en $${angle(ref)}$: $${base}$`, simpler: T`Medí cuánto le falta o le sobra para llegar a la línea horizontal: son $${angle(ref)}$. El dibujo es el mismo, reflejado.`, uses: 'B2' },
      { shown: T`${name} es ${axis}, y ahí es ${right.startsWith('-') ? 'negativo' : 'positivo'}: $${call} = ${right}$`, simpler: 'Arriba el seno es positivo. A la derecha el coseno es positivo. Para el otro lado, negativo.', uses: 'B13', ask: { prompt: T`¿Cuánto vale $${call}$?`, field: answer } },
    ];
  const wrong = (t: string, mistakeId: string, message: string): Mistake => ({ id: mistakeId, given: [{ kind: 'choice', id: `v${id(t)}` }], message });
  const [mine, his] = fn === 'sen' ? ['seno', 'coseno'] : ['coseno', 'seno'];
  return exercise('B14', 'notables', d, seed, {
    prompt: T`¿Cuánto vale $${call}$?`,
    hint: first ? T`El seno es la altura y el coseno lo que avanza al costado. ¿A $${angle(deg)}$ cuál es más grande?` : 'Primero ubicá el ángulo: ¿arriba o abajo, a la derecha o a la izquierda? Eso te da el signo.',
    fields: [answer],
    mode: 'elegir',
    ...(d === 1 ? { figure: circle(deg, `${deg}°`) } : {}),
    steps,
    mistakes: [
      wrong(minus(right), 'signo-cuadrante', T`El número está bien, el signo no. ${name} es ${axis}: fijate de qué lado queda $${angle(deg)}$.`),
      wrong(other, 'seno-por-coseno', T`Ese es el ${his}. El ${mine} es ${axis}.`),
      ...ids.filter((t) => ![right, other, minus(right)].includes(t)).map((t) => wrong(t, 'otro-angulo', `Ese valor es de otro ángulo. En orden, de 0 a 90 grados, el ${mine} vale ${list}.`)),
    ],
  });
}

/** ¿Qué ángulo tiene este seno y este coseno? Con `uno`, del coseno solo se sabe el signo. */
export function cuadrante(deg: number, variant: 'los-dos' | 'uno', d: Difficulty, seed: number): Exercise {
  const ref = refOf(deg);
  const [c, s] = [cosTex(deg), sinTex(deg)];
  const r = half(deg);
  const base = piTex(half(ref));
  const cosSays = variant === 'los-dos' ? T`$\cos \alpha = ${c}$` : `el coseno es ${c.startsWith('-') ? 'negativo' : 'positivo'}`;
  const where = `${c.startsWith('-') ? 'izquierda' : 'derecha'}`;
  const height = s.startsWith('-') ? 'abajo' : 'arriba';
  const others = [ref, 180 - ref, 180 + ref, 360 - ref].filter((g) => g !== deg);
  const swapped = 90 - ref;
  const swap = [swapped, 180 - swapped, 180 + swapped, 360 - swapped][quadOf(deg)];
  const steps: Step[] = [
    { shown: T`Los signos dicen dónde está: a la ${where} y ${height}. Es el ${QUAD[quadOf(deg)]} cuadrante.`, simpler: 'Coseno positivo es a la derecha, negativo a la izquierda. Seno positivo es arriba, negativo abajo.', uses: 'B13', ask: { prompt: T`Si $${SEN} \alpha = ${s}$ y ${cosSays}, ¿dónde está?`, field: choose('', String(quadOf(deg)), QUADS) } },
    { shown: T`Sin los signos, el seno $${sinTex(ref)}$ es el de $${ref}^\circ = ${base}$`, simpler: T`De la lista: el seno vale $\frac{1}{2}$ en 30 grados, $\frac{\sqrt{2}}{2}$ en 45 y $\frac{\sqrt{3}}{2}$ en 60.`, uses: 'B4', ask: { prompt: T`En el primer cuadrante, ¿qué ángulo tiene seno $${sinTex(ref)}$?`, field: field('En radianes', pi(half(ref))) } },
  ];
  steps.push(deg < 90
    ? { shown: T`Como está en el primer cuadrante, es ese mismo: $\alpha = ${piTex(r)}$`, simpler: 'En el primer cuadrante no hay que hacer nada más.', uses: 'B2' }
    : { shown: T`Lo llevamos a su lugar: $\alpha = ${via(deg, ref)} = ${piTex(r)}$`, simpler: ['', T`En el segundo, le falta eso para llegar a media vuelta, que es $\pi$: se resta.`, T`En el tercero, se pasó de media vuelta, que es $\pi$: se suma.`, T`En el cuarto, le falta eso para la vuelta entera, que es $2\pi$: se resta.`][quadOf(deg)], uses: 'B2', ask: { prompt: T`¿Cuánto da $${via(deg, ref)}$?`, field: field('', pi(r)) } });
  return exercise('B14', 'cuadrante', d, seed, {
    prompt: variant === 'los-dos' ? T`¿Qué ángulo $\alpha$ tiene ${cosSays} y $${SEN} \alpha = ${s}$?` : T`¿Qué ángulo $\alpha$ tiene $${SEN} \alpha = ${s}$, si ${cosSays}?`,
    hint: 'Primero los signos: te dicen en qué cuarto del círculo está. Después buscá el ángulo conocido y llevalo a ese cuarto.',
    fields: [field('En radianes', pi(r, true))],
    at: [{ alpha: (deg * Math.PI) / 180 }],
    ...(deg < 90 ? { reveals: 1 } : {}),
    steps,
    mistakes: [
      ...others.map((g): Mistake => ({ id: 'signo-cuadrante', given: [pi(half(g))], message: T`Ese queda en el ${place(g)}. Los signos dicen: a la ${where} y ${height}.` })),
      { id: 'seno-por-coseno', given: [pi(half(swap))], message: T`Está en el lugar correcto, pero cruzaste seno con coseno: ese ángulo tiene seno $${sinTex(swap)}$.` },
    ],
  });
}

const angleValue = (ex: Exercise) => {
  const a = ex.fields[0].answer;
  return a.kind === 'pi' ? val(a.value) * Math.PI : a.kind === 'rat' ? (val(a.value) * Math.PI) / 180 : NaN;
};
const SPECIAL = [30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330];

const generators: Generator[] = [
  {
    variant: 'radianes', verify: (ex) => near(evalTex(formulas(ex.prompt)[0]), angleValue(ex)),
    make(seed, d) {
      const r = makeRng(mix(seed, 'B14', 'radianes', d));
      if (d === 1) return radianes(r.pick([20, 30, 36, 45, 60, 90, 180, 360]), 'a-radianes', d, seed);
      if (d === 2) return radianes(r.pick([120, 135, 150, 210, 225, 240, 270, 300, 315, 330]), 'a-radianes', d, seed);
      return radianes(r.pick([30, 36, 45, 60, 72, 90, 120, 135, 150, 210, 225, 240, 270, 300, 315, 330]), 'a-grados', d, seed);
    },
  },
  {
    variant: 'notables',
    verify: (ex) => {
      const f = ex.fields[0];
      const chosen = f.options!.find((o) => f.answer.kind === 'choice' && o.id === f.answer.id)!;
      const value = evalTex(formulas(ex.prompt)[0]);
      const same = f.options!.filter((o) => Math.abs(evalTex(formulas(o.text)[0]) - value) < 1e-9);
      return same.length === 1 && same[0] === chosen;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B14', 'notables', d));
      const fn = r.pick(['sen', 'cos'] as const);
      if (d === 1) return notables(r.pick(REFS), fn, false, r, d, seed);
      if (d === 2) return notables(r.pick([30, 45, 60, 90, ...SPECIAL.slice(3, 6)]), fn, true, r, d, seed);
      return notables(r.pick(SPECIAL.slice(3)), fn, true, r, d, seed);
    },
  },
  {
    variant: 'cuadrante',
    verify: (ex) => {
      const t = angleValue(ex);
      const [sin, cos] = [/sen\} \\alpha = ([^$]+)\$/.exec(ex.prompt)!, /cos \\alpha = ([^$]+)\$/.exec(ex.prompt)];
      const okCos = cos ? Math.abs(Math.cos(t) - evalTex(cos[1])) < 1e-9 : Math.cos(t) < 0 === ex.prompt.includes('negativo');
      return okCos && Math.abs(Math.sin(t) - evalTex(sin[1])) < 1e-9 && t >= 0 && t < 2 * Math.PI;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B14', 'cuadrante', d));
      if (d === 1) return cuadrante(r.pick([30, 45, 60, 120, 135, 150, 300, 330]), 'los-dos', d, seed);
      return cuadrante(r.pick(SPECIAL.slice(d === 2 ? 3 : 0)), d === 2 ? 'los-dos' : 'uno', d, seed);
    },
  },
];

export const B14: SkillContent = {
  id: 'B14',
  cards: [
    { body: T`**Radianes es otra forma de medir ángulos.** Media vuelta son 180 grados, o $\pi$ radianes. Con eso sale todo: $60^\circ$ es un tercio de media vuelta, $\frac{\pi}{3}$.` },
    { body: T`**En un círculo de radio 1:** el coseno es cuánto vas al costado y el seno cuánto subís. A la izquierda el coseno es negativo; abajo, el seno.`, figure: circle(40, 'ángulo') },
    { body: T`**Truco para el seno** de 0, 30, 45, 60 y 90 grados: $\frac{\sqrt{0}}{2}$, $\frac{\sqrt{1}}{2}$, $\frac{\sqrt{2}}{2}$, $\frac{\sqrt{3}}{2}$, $\frac{\sqrt{4}}{2}$. El coseno es la misma lista al revés.` },
  ],
  worked: [radianes(150, 'a-radianes', 2, 0), cuadrante(240, 'los-dos', 2, 0)],
  generators,
  mistakeNames: {
    'invierte-factor': 'Dar vuelta la fracción al pasar de grados a radianes',
    'vuelta-entera': 'Usar 360 donde va 180',
    'seno-por-coseno': 'Confundir seno con coseno',
    'signo-cuadrante': 'Ubicar mal el ángulo según los signos',
    'otro-angulo': 'Usar el valor de otro ángulo',
  },
};
