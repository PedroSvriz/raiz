import { makeRng } from '../engine/rng';
import { T, exercise, field, mix, num, par, polyTex } from './build';
import { plusX, poly, polyField } from './b05';
import { area } from './figures';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';
import { samePoly } from './verify';

/** (kx + a)² */
export function binomio(k: number, a: number, variant: 'binomio' | 'coeficiente', d: Difficulty, seed: number): Exercise {
  const inside = polyTex([k, a]);
  const expr = `(${inside})^2`;
  const middle = 2 * k * a;
  const kx = k === 1 ? 'x' : `${k}x`;
  const res: [number, number, number] = [k * k, middle, a * a];
  return exercise('B6', variant, d, seed, {
    prompt: T`Desarrollá: $${expr}$`,
    hint: 'Son tres partes: el primero al cuadrado, el doble del primero por el segundo, y el segundo al cuadrado.',
    fields: [polyField('', ...res)],
    steps: [
      {
        shown: T`El primero al cuadrado: $${k === 1 ? 'x^2' : `(${kx})^2 = ${k * k}x^2`}$`,
        simpler: k === 1 ? T`$x \cdot x$ es $x^2$.` : T`Al cuadrado va todo: $${k} \cdot ${k} = ${k * k}$ y también $x \cdot x = x^2$.`,
        uses: 'B5',
        ask: { prompt: T`¿Qué número acompaña a $x^2$?`, field: field('', num(k * k)) },
      },
      {
        shown: T`El doble producto: $2 \cdot ${kx} \cdot ${par(a)} = ${polyTex([middle, 0])}$`,
        simpler: T`$${expr}$ es $(${inside})(${inside})$. Al distribuir, el producto cruzado aparece dos veces.`,
        uses: 'B5',
        ask: { prompt: T`¿Cuánto da $2 \cdot ${k === 1 ? '' : T`${k} \cdot `}${par(a)}$?`, field: field('', num(middle)) },
      },
      {
        shown: T`El segundo al cuadrado: $${par(a)}^2 = ${a * a}$. Todo junto: $${polyTex(res)}$`,
        simpler: 'Un número al cuadrado siempre queda positivo, aunque sea negativo.',
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${par(a)}^2$?`, field: field('', num(a * a)) },
      },
    ],
    mistakes: [
      { id: 'sin-medio', given: [poly(k * k, 0, a * a)], message: T`Falta el del medio. $${expr}$ es el paréntesis por sí mismo: hay dos productos cruzados.` },
      { id: 'medio-sin-doble', given: [poly(k * k, k * a, a * a)], message: 'El del medio aparece dos veces, así que va el doble.' },
      { id: 'signo-medio', given: [poly(k * k, -middle, a * a)], message: T`Revisá el signo del medio: es $2 \cdot ${kx} \cdot ${par(a)}$.` },
      a < 0 && { id: 'signo-final', given: [poly(k * k, middle, -a * a)], message: T`El último va al cuadrado: $${par(a)}^2$ da positivo.` },
      k !== 1 && { id: 'coef-sin-cuadrado', given: [poly(k, middle, a * a)], message: T`El ${k} también va al cuadrado: $(${kx})^2 = ${k * k}x^2$.` },
    ],
  });
}

/** (kx + a)(kx - a), en cualquier orden. */
function conjugados(k: number, a: number, minusFirst: boolean, d: Difficulty, seed: number): Exercise {
  const [s, m] = [polyTex([k, a]), polyTex([k, -a])];
  const expr = minusFirst ? `(${m})(${s})` : `(${s})(${m})`;
  const kx = k === 1 ? 'x' : `${k}x`;
  return exercise('B6', 'conjugados', d, seed, {
    prompt: T`Multiplicá: $${expr}$`,
    hint: 'Son iguales salvo el signo del medio. Al distribuir, los dos productos cruzados se cancelan.',
    fields: [polyField('', k * k, 0, -a * a)],
    steps: [
      {
        shown: T`Los productos cruzados se cancelan: $${polyTex([k * a, 0])} ${plusX(-k * a)} = 0$`,
        simpler: T`Uno suma y el otro resta exactamente lo mismo. Por eso no queda ningún término con $x$ sola.`,
        uses: 'B5',
        ask: { prompt: T`¿Cuántas $x$ sueltas quedan?`, field: field('', num(0)) },
      },
      {
        shown: T`Quedan los cuadrados: $${k === 1 ? 'x^2' : `(${kx})^2`} - ${a}^2 = ${polyTex([k * k, 0, -a * a])}$`,
        simpler: T`Se llama diferencia de cuadrados: primero al cuadrado menos segundo al cuadrado.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${a} \cdot (-${a})$?`, field: field('', num(-a * a)) },
      },
    ],
    mistakes: [
      { id: 'signo-final', given: [poly(k * k, 0, a * a)], message: T`El último es $${a} \cdot (-${a})$: signos distintos, da negativo.` },
      { id: 'cuadrado-falso', given: [poly(k * k, -2 * k * a, a * a)], message: 'Lo resolviste como un binomio al cuadrado. Acá los signos son distintos y el del medio se cancela.' },
      k !== 1 && { id: 'coef-sin-cuadrado', given: [poly(k, 0, -a * a)], message: T`El ${k} también va al cuadrado: $(${kx})^2 = ${k * k}x^2$.` },
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'binomio', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B6', 'binomio', d));
      return binomio(1, d === 1 ? r.int(1, 9) : d === 2 ? -r.int(2, 10) : r.pick([-1, 1]) * r.int(6, 14), 'binomio', d, seed);
    },
  },
  {
    variant: 'conjugados', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B6', 'conjugados', d));
      return conjugados(d === 1 ? 1 : r.int(2, d === 2 ? 4 : 9), r.int(1, d === 1 ? 10 : 9), r.chance(0.5), d, seed);
    },
  },
  {
    variant: 'coeficiente', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B6', 'coeficiente', d));
      return binomio(r.int(2, d === 3 ? 7 : 4), d === 1 ? r.int(1, 5) : (d === 2 ? -1 : r.pick([-1, 1])) * r.int(2, 9), 'coeficiente', d, seed);
    },
  },
];

export const B6: SkillContent = {
  id: 'B6',
  cards: [
    { body: T`**Al cuadrado es el paréntesis por sí mismo.** El cuadrado grande tiene cuatro pedazos, no dos: $(x + 3)^2 = x^2 + 3x + 3x + 9 = x^2 + 6x + 9$.`, figure: area([['x', 5], ['3', 3]], [['x', 5], ['3', 3]], [['x²', '3x'], ['3x', '9']]) },
    { body: T`**La receta:** primero al cuadrado, el doble de primero por segundo, segundo al cuadrado. Con resta cambia solo el del medio: $(x - 3)^2 = x^2 - 6x + 9$.` },
    { body: T`**Suma por resta:** los del medio se cancelan. $(x + 3)(x - 3) = x^2 - 3x + 3x - 9 = x^2 - 9$. Quedan los dos cuadrados, restando.` },
  ],
  worked: [binomio(1, -5, 'binomio', 2, 0), binomio(3, 2, 'coeficiente', 2, 0)],
  generators,
  mistakeNames: {
    'sin-medio': 'Olvidarse del término del medio',
    'medio-sin-doble': 'Poner el del medio una sola vez',
    'signo-medio': 'Equivocar el signo del medio',
    'signo-final': 'Equivocar el signo del último',
    'cuadrado-falso': 'Confundir suma por resta con un cuadrado',
    'coef-sin-cuadrado': 'No elevar al cuadrado el número que acompaña a la x',
  },
};
