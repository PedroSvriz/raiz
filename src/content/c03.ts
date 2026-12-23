import { makeRng } from '../engine/rng';
import { rat, toTex } from '../math/rational';
import { near } from '../math/texeval';
import { T, exercise, field, frac, mix, num, par } from './build';
import { cx, given, sameCx, sizeVal, swapTex, wrong, zTex } from './complejos';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';

type Z = readonly [re: number, im: number];
const zp = ([a, b]: Z) => `(${zTex(a, b)})`;

export function conjugado([a, b]: Z, swapped: boolean, d: Difficulty, seed: number): Exercise {
  const shown = swapped ? swapTex(a, b) : zTex(a, b);
  return exercise('C3', 'conjugado', d, seed, {
    prompt: T`¿Cuál es el conjugado de $z = ${shown}$?`,
    hint: T`El conjugado se escribe $\overline{z}$. Se cambia un solo signo: el de la parte que tiene la $i$.`,
    fields: [field('', cx(a, -b))],
    at: [{ z: [a, b] }],
    steps: [
      { shown: a === 0 ? T`La parte real es $0$ y sigue siendo $0$.` : T`La parte real queda igual: $${a}$.`, simpler: T`La real es la que no tiene $i$. Al conjugar no se toca.`, uses: 'C1', ask: { prompt: T`¿Cuál es la parte real del conjugado?`, field: field('', num(a)) } },
      { shown: T`A la imaginaria se le cambia el signo: $\overline{z} = ${zTex(a, -b)}$`, simpler: T`Acompaña a la $i$ el $${b}$: pasa a ser $${-b}$.`, uses: 'C1', ask: { prompt: T`¿Qué número acompaña ahora a la $i$?`, field: field('', num(-b)) } },
    ],
    mistakes: [
      wrong('cambia-real', [cx(-a, b)], T`Cambiaste el signo de la parte real. El que cambia es el de la parte con $i$.`),
      wrong('opuesto', [cx(-a, -b)], T`Cambiaste los dos signos: ese es el opuesto. En el conjugado cambia solo el de la $i$.`),
    ],
  });
}

function porConjugado([a, b]: Z, d: Difficulty, seed: number): Exercise {
  const n = a * a + b * b;
  return exercise('C3', 'conjugado', d, seed, {
    prompt: T`Si $z = ${zTex(a, b)}$, ¿cuánto da $z \cdot \overline{z}$?`,
    hint: T`Es $${zp([a, b])}${zp([a, -b])}$. Las cuentas cruzadas se cancelan y no queda ninguna $i$.`,
    fields: [field('', num(n))],
    at: [{ z: [a, b] }],
    steps: [
      { shown: T`El conjugado cambia el signo de la $i$: $\overline{z} = ${zTex(a, -b)}$`, simpler: 'La parte real no se toca.', uses: 'C1', ask: { prompt: T`¿Cuál es $\overline{z}$?`, field: field('', cx(a, -b)) } },
      { shown: T`Al multiplicar, las cuentas con $i$ se cancelan y quedan los cuadrados sumados: $${par(a)}^2 + ${par(b)}^2 = ${n}$`, simpler: T`La última cuenta es $-${b * b === 1 ? '' : b * b}i^2$, y como $i^2 = -1$ queda $+${b * b}$: por eso se suman.`, uses: 'C2', ask: { prompt: T`¿Cuánto da $${par(a)}^2 + ${par(b)}^2$?`, field: field('', num(n)) } },
    ],
    mistakes: [
      wrong('norma-resta', [num(a * a - b * b)], T`Los cuadrados se suman: el menos del conjugado y el de $i^2 = -1$ se cancelan.`),
      wrong('sin-cuadrado', [num(Math.abs(a) + Math.abs(b))], 'Sumaste las partes. Lo que se suma son sus cuadrados.'),
    ],
  });
}

export function cociente(z: Z, w: Z, d: Difficulty, seed: number): Exercise {
  const [[a, b], [c, e]] = [z, w];
  const n = c * c + e * e;
  const [p, q] = [a * c + b * e, b * c - a * e];
  const [re, im] = [rat(p, n), rat(q, n)];
  const minus = c * c - e * e;
  const conj: Z = [c, -e];
  const top = `${zTex(a, b)}`;
  const quotient = frac(top, zTex(c, e));
  const upper = b === 0 || a === 0 ? (b === 0 ? `${a}${zp(conj)}` : `${zTex(0, b)}${zp(conj)}`) : `${zp(z)}${zp(conj)}`;
  return exercise('C3', 'cociente', d, seed, {
    prompt: T`Calculá: $${quotient}$`,
    hint: T`Multiplicá arriba y abajo por el conjugado del de abajo, que es $${zTex(...conj)}$. Así abajo desaparece la $i$.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`Multiplicamos arriba y abajo por el conjugado del de abajo: $${zTex(...conj)}$.`, simpler: T`Es multiplicar por 1, así que no cambia el resultado. Sirve para sacar la $i$ de abajo.`, uses: 'B2', ask: { prompt: T`¿Cuál es el conjugado de $${zTex(c, e)}$?`, field: field('', cx(c, -e)) } },
      { shown: T`Abajo: $${zp(w)}${zp(conj)} = ${par(c)}^2 + ${par(e)}^2 = ${n}$`, simpler: T`Un número por su conjugado siempre da la suma de los cuadrados, sin $i$.`, uses: 'C2', ask: { prompt: T`¿Cuánto da $${zp(w)}${zp(conj)}$?`, field: field('', num(n)) } },
      { shown: T`Arriba: $${upper} = ${zTex(p, q)}$`, simpler: T`Todos con todos, y $i^2 = -1$.`, uses: 'C2', ask: { prompt: T`¿Cuánto da $${upper}$?`, field: field('', cx(p, q)) } },
      { shown: T`Dividimos cada parte por ${n}: $${frac(zTex(p, q), n)} = ${zTex(re, im)}$`, simpler: T`$${frac(p, n)} = ${toTex(re)}$ y $${frac(q, n)} = ${toTex(im)}$.`, uses: 'B2', ask: { prompt: T`¿Cómo queda?`, field: field('', cx(re, im)) } },
    ],
    // Si abajo da 1, el producto de arriba ya es el resultado.
    ...(n === 1 ? { reveals: 2 } : {}),
    mistakes: [
      wrong('parte-a-parte', [cx(rat(a, c), rat(b, e))], 'Dividiste parte por parte. Con complejos eso no vale: hay que multiplicar por el conjugado.'),
      wrong('solo-abajo', [cx(rat(a, n), rat(b, n))], T`Abajo está bien: da ${n}. Pero arriba también hay que multiplicar por el conjugado.`),
      minus !== 0 && wrong('norma-resta', [cx(rat(p, minus), rat(q, minus))], T`Arriba está bien. Abajo los cuadrados se suman: $${c * c} + ${e * e} = ${n}$.`),
      wrong('sin-dividir', [cx(p, q)], T`Esa es la cuenta de arriba. Falta dividir las dos partes por ${n}.`),
    ],
  });
}

/** (a + bi) / ki */
export function porI([a, b]: Z, k: number, d: Difficulty, seed: number): Exercise {
  const [re, im] = [rat(b, k), rat(-a, k)];
  const ki = zTex(0, k);
  return exercise('C3', 'por-i', d, seed, {
    prompt: T`Calculá: $${frac(zTex(a, b), ki)}$`,
    hint: T`Multiplicá arriba y abajo por $i$. Abajo queda $i^2$, que es $-1$, y ya no hay $i$.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`Arriba y abajo por $i$. Abajo queda $${ki} \cdot i = ${-k}$`, simpler: T`$i \cdot i = i^2 = -1$: la $i$ de abajo desaparece y cambia el signo.`, uses: 'C1', ask: { prompt: T`¿Cuánto da $${ki} \cdot i$?`, field: field('', num(-k)) } },
      { shown: T`Arriba: $${zp([a, b])} \cdot i = ${zTex(-b, a)}$`, simpler: T`$${a} \cdot i$ es la parte imaginaria, y $${zTex(0, b)} \cdot i$ pierde la $i$ y cambia de signo.`, uses: 'C2', ask: { prompt: T`¿Cuánto da $${zp([a, b])} \cdot i$?`, field: field('', cx(-b, a)) } },
      { shown: T`Dividimos cada parte por $${-k}$: $${frac(zTex(-b, a), -k)} = ${zTex(re, im)}$`, simpler: T`${k > 0 ? 'Dividir por un negativo cambia los dos signos.' : 'Se divide cada parte por el mismo número.'}`, uses: 'B2', ask: { prompt: T`¿Cómo queda?`, field: field('', cx(re, im)) } },
    ],
    ...(k === -1 ? { reveals: 1 } : {}),
    mistakes: [
      wrong('i-abajo', [cx(rat(-b, k), rat(a, k))], T`Los signos quedaron al revés. Abajo da $${-k}$ y no $${k}$, porque $i^2 = -1$.`),
      wrong('borra-i', [cx(rat(a, k), rat(b, k))], T`Dividiste solo por $${k}$. La $i$ de abajo también divide: multiplicá arriba y abajo por $i$.`),
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'conjugado',
    verify: (ex) => {
      const z = given(ex, 'z');
      const a = ex.fields[0].answer;
      if (a.kind === 'cx') return near(z[0], a.re.n / a.re.d) && near(z[1], -a.im.n / a.im.d);
      return near(z[0] ** 2 + z[1] ** 2, sizeVal(a));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C3', 'conjugado', d));
      const n = (m = 9) => r.pick([-1, 1]) * r.int(1, m);
      if (d === 1) return conjugado([n(), n()], false, d, seed);
      if (d === 2) return r.chance(0.5) ? conjugado([r.chance(0.3) ? 0 : n(), n()], true, d, seed) : porConjugado([r.int(1, 6), n(6)], d, seed);
      return porConjugado([n(10), n(10)], d, seed);
    },
  },
  {
    variant: 'cociente', verify: sameCx,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C3', 'cociente', d));
      const n = (m: number) => r.pick([-1, 1]) * r.int(1, m);
      for (;;) {
        const w: Z = [r.int(1, d === 1 ? 2 : 4), n(d === 1 ? 2 : 4)];
        if (d === 1) {
          const q: Z = [n(3), n(3)];
          const z: Z = [q[0] * w[0] - q[1] * w[1], q[0] * w[1] + q[1] * w[0]];
          if (z[0] !== 0 && z[1] !== 0) return cociente(z, w, d, seed);
          continue;
        }
        const pure = d === 3 && r.chance(0.5);
        const z: Z = pure ? (r.chance(0.5) ? [r.int(2, 10), 0] : [0, r.int(1, 5)]) : [n(6), n(6)];
        const m = w[0] ** 2 + w[1] ** 2;
        const parts = [rat(z[0] * w[0] + z[1] * w[1], m), rat(z[1] * w[0] - z[0] * w[1], m)];
        if (parts.every((x) => x.n !== 0) && (d === 3 || parts.some((x) => x.d > 1))) return cociente(z, w, d, seed);
      }
    },
  },
  {
    variant: 'por-i', verify: sameCx,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C3', 'por-i', d));
      const n = (m: number) => r.pick([-1, 1]) * r.int(1, m);
      if (d === 1) return porI([n(9), n(9)], 1, d, seed);
      const k = r.int(2, 5);
      if (d === 2) return porI([k * n(4), k * n(4)], k, d, seed);
      for (;;) { const z: Z = [n(9), n(9)]; const m = -r.int(1, 5); if (m === -1 || rat(z[0], m).d > 1 || rat(z[1], m).d > 1) return porI(z, m, d, seed); }
    },
  },
];

export const C3: SkillContent = {
  id: 'C3',
  cards: [
    { body: T`**El conjugado cambia un solo signo:** el de la $i$. El de $3 + 2i$ es $3 - 2i$. Se escribe con una rayita arriba: $\overline{z}$.` },
    { body: T`**Un número por su conjugado pierde la $i$:** $(3 + 2i)(3 - 2i) = 9 + 4 = 13$. Queda la suma de los cuadrados.` },
    { body: T`**Por eso sirve para dividir.** En $\frac{5}{2 - i}$ multiplicás arriba y abajo por $2 + i$. Abajo queda $5$, y el resultado es $2 + i$.` },
  ],
  worked: [cociente([7, 1], [1, 3], 1, 0), porI([4, 6], 2, 2, 0)],
  generators,
  mistakeNames: {
    'cambia-real': 'Cambiar el signo de la parte real al conjugar',
    'opuesto': 'Cambiar los dos signos al conjugar',
    'norma-resta': 'Restar los cuadrados en vez de sumarlos',
    'sin-cuadrado': 'Sumar las partes sin elevarlas al cuadrado',
    'parte-a-parte': 'Dividir parte por parte',
    'solo-abajo': 'Multiplicar por el conjugado solo abajo',
    'sin-dividir': 'Olvidarse de dividir al final',
    'i-abajo': 'Equivocarse el signo al sacar la i de abajo',
    'borra-i': 'Dividir por el número y olvidarse de la i de abajo',
  },
};
