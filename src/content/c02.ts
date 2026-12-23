import { makeRng } from '../engine/rng';
import { T, exercise, field, mix, num, par } from './build';
import { cx, plusI, sameCx, wrong, zTex } from './complejos';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';

type Z = readonly [re: number, im: number];
const zp = ([a, b]: Z) => `(${zTex(a, b)})`;
const plusN = (n: number) => `${n < 0 ? '-' : '+'} ${Math.abs(n)}`;

/** m·z ± n·w. Con m = n = 1, una suma o una resta. */
export function suma(z: Z, w: Z, sign: 1 | -1, m: number, n: number, d: Difficulty, seed: number): Exercise {
  const s = sign < 0 ? '-' : '+';
  const [a, b, c, e] = [m * z[0], m * z[1], n * w[0], n * w[1]];
  const [re, im] = [a + sign * c, b + sign * e];
  const times = (k: number) => (k === 1 ? '' : k);
  return exercise('C2', 'suma', d, seed, {
    prompt: T`Calculá: $${times(m)}${zp(z)} ${s} ${times(n)}${zp(w)}$`,
    hint: T`Los que no tienen $i$ se juntan entre ellos, y los que tienen $i$ también.${m > 1 ? ' Antes, multiplicá cada paréntesis.' : sign < 0 ? ' El menos les toca a los dos números del segundo paréntesis.' : ''}`,
    fields: [field('', cx(re, im))],
    steps: [
      ...(m > 1 ? [{ shown: T`Multiplicamos cada paréntesis: $${m}${zp(z)} = ${zTex(a, b)}$ y $${n}${zp(w)} = ${zTex(c, e)}$`, simpler: T`El número de afuera multiplica a las dos partes: la real y la que tiene la $i$.`, uses: 'B5' as const, ask: { prompt: T`¿Cuánto da $${n}${zp(w)}$?`, field: field('', cx(c, e)) } }] : []),
      { shown: T`Los que no tienen $i$: $${a} ${s} ${par(c)} = ${re}$`, simpler: 'Es una cuenta común entre las dos partes reales.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${a} ${s} ${par(c)}$?`, field: field('', num(re)) } },
      { shown: T`Los que tienen $i$: $${b} ${s} ${par(e)} = ${im}$. Queda $${zTex(re, im)}$`, simpler: T`La $i$ se trata como una letra: ${sign < 0 ? 'se restan' : 'se suman'} los números que la acompañan.`, uses: 'B5', ask: { prompt: T`¿Cuánto da $${b} ${s} ${par(e)}$?`, field: field('', num(im)) } },
    ],
    mistakes: [
      sign < 0 && wrong('signo-resta', [cx(re, b + e)], T`La parte real está bien. El menos también le cambia el signo a la que tiene la $i$.`),
      m > 1 && wrong('sin-multiplicar', [cx(re, z[1] + sign * w[1])], T`La parte real está bien. El número de afuera también multiplica a la que tiene la $i$.`),
      wrong('junta-todo', [cx(0, re + im)], T`Juntaste todo. Un número sin $i$ y uno con $i$ no se suman: quedan separados.`),
      wrong('junta-todo', [cx(re + im, 0)], T`Juntaste todo. Un número sin $i$ y uno con $i$ no se suman: quedan separados.`),
    ],
  });
}

/** ki·(c + ei) */
function porMonomio(k: number, [c, e]: Z, d: Difficulty, seed: number): Exercise {
  const [re, im] = [-k * e, k * c];
  const ki = zTex(0, k);
  return exercise('C2', 'producto', d, seed, {
    prompt: T`Calculá: $${ki}${zp([c, e])}$`,
    hint: T`El de afuera multiplica a los dos. Cuando aparece $i \cdot i$, eso es $i^2$, que vale $-1$.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`Por el primero: $${ki} \cdot ${par(c)} = ${zTex(0, im)}$`, simpler: T`Se multiplican los números y queda la $i$: es la parte imaginaria.`, uses: 'B5', ask: { prompt: T`En $${ki} \cdot ${par(c)}$, ¿qué número acompaña a la $i$?`, field: field('', num(im)) } },
      { shown: T`Por el segundo: $${ki} \cdot (${zTex(0, e)}) = ${k * e === 1 ? '' : k * e === -1 ? '-' : k * e}i^2 = ${re}$`, simpler: T`$i \cdot i = i^2$, y eso es $-1$: se va la $i$ y cambia el signo.`, uses: 'C1', ask: { prompt: T`¿Cuánto da $${ki} \cdot (${zTex(0, e)})$?`, field: field('', num(re)) } },
      { shown: T`Juntamos, primero la parte real: $${zTex(re, im)}$`, simpler: T`El que quedó sin $i$ es la parte real.`, uses: 'C1', ask: { prompt: T`¿Cómo queda?`, field: field('', cx(re, im)) } },
    ],
    // Con los dos productos ya está todo a la vista.
    reveals: 1,
    mistakes: [
      wrong('i-cuadrado', [cx(-re, im)], T`Revisá el signo: $i \cdot i = i^2 = -1$.`),
      wrong('parte-a-parte', [cx(c, k * e)], T`El $${ki}$ multiplica a los dos números del paréntesis, no solo al que tiene la $i$.`),
      wrong('invierte-partes', [cx(im, re)], T`Los números están bien, pero cambiados de lugar. El que tiene la $i$ es la parte imaginaria.`),
    ],
  });
}

export function producto(z: Z, w: Z, d: Difficulty, seed: number): Exercise {
  const [[a, b], [c, e]] = [z, w];
  const [ac, ae, bc, be] = [a * c, a * e, b * c, b * e];
  const [re, im] = [ac - be, ae + bc];
  return exercise('C2', 'producto', d, seed, {
    prompt: T`Calculá: $${zp(z)}${zp(w)}$`,
    hint: T`Cada uno del primero multiplica a cada uno del segundo: son cuatro cuentas. Y acordate de que $i^2 = -1$.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`Las cuatro cuentas: $${zp(z)}${zp(w)} = ${ac} ${plusI(ae)} ${plusI(bc)} ${plusI(be, 'i^2')}$`, simpler: T`$${a} \cdot ${par(c)}$, $${a} \cdot (${zTex(0, e)})$, $${zTex(0, b)} \cdot ${par(c)}$ y $${zTex(0, b)} \cdot (${zTex(0, e)})$.`, uses: 'B5', ask: { prompt: T`¿Qué número acompaña a $i^2$?`, field: field('', num(be)) } },
      { shown: T`Como $i^2 = -1$, el último queda $${plusI(be, 'i^2').replace('+ ', '').replace('- ', '-')} = ${-be}$`, simpler: T`Multiplicar por $-1$ cambia el signo, y ya no hay $i$: pasa a ser parte real.`, uses: 'C1', ask: { prompt: T`Entonces, ¿cuánto vale ese término?`, field: field('', num(-be)) } },
      { shown: T`Juntamos: $${ac} ${plusN(-be)} = ${re}$ sin $i$, y $${ae} ${plusN(bc)} = ${im}$ con $i$. Queda $${zTex(re, im)}$`, simpler: 'Los que no tienen i, entre ellos. Los que tienen i, entre ellos.', uses: 'B5', ask: { prompt: T`¿Cómo queda?`, field: field('', cx(re, im)) } },
    ],
    mistakes: [
      wrong('i-cuadrado', [cx(ac + be, im)], T`La parte con $i$ está bien. En la otra, $i^2$ vale $-1$: cambia el signo de $${be}$.`),
      wrong('parte-a-parte', [cx(ac, be)], 'Multiplicaste real con real e imaginaria con imaginaria. Faltan las cuentas cruzadas: son cuatro.'),
      wrong('parte-a-parte', [cx(re, 0)], T`Faltan las dos cuentas cruzadas, que son las que dejan la $i$.`),
      wrong('signo-cruzado', [cx(re, ae - bc)], T`La parte real está bien. Las dos cuentas cruzadas se suman, cada una con su signo.`),
      wrong('signo-cruzado', [cx(re, bc - ae)], T`La parte real está bien. Las dos cuentas cruzadas se suman, cada una con su signo.`),
    ],
  });
}

export function cuadrado([a, b]: Z, d: Difficulty, seed: number): Exercise {
  const [re, im] = [a * a - b * b, 2 * a * b];
  const bi = b < 0 || Math.abs(b) !== 1 ? `(${zTex(0, b)})` : 'i';
  return exercise('C2', 'cuadrado', d, seed, {
    prompt: T`Calculá: $${zp([a, b])}^2$`,
    hint: T`Es un binomio al cuadrado: tres partes, con el doble producto en el medio. Y $i^2 = -1$.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`Las tres partes: $${zp([a, b])}^2 = ${par(a)}^2 + 2 \cdot ${par(a)} \cdot ${bi} + ${bi}^2$`, simpler: 'El primero al cuadrado, el doble del primero por el segundo, y el segundo al cuadrado.', uses: 'B6', ask: { prompt: T`¿Cuánto da $2 \cdot ${par(a)} \cdot ${par(b)}$?`, field: field('', num(im)) } },
      { shown: T`El último: $${bi}^2 = ${b * b === 1 ? '' : b * b}i^2 = ${-b * b}$`, simpler: T`El número al cuadrado da positivo, y el $i^2$ le pone el menos.`, uses: 'C1', ask: { prompt: T`¿Cuánto da $${bi}^2$?`, field: field('', num(-b * b)) } },
      { shown: T`Juntamos: $${a * a} - ${b * b} = ${re}$ sin $i$. Queda $${zTex(re, im)}$`, simpler: T`El doble producto es el único que lleva $i$: es la parte imaginaria.`, uses: 'B5', ask: { prompt: T`¿Cómo queda?`, field: field('', cx(re, im)) } },
    ],
    mistakes: [
      wrong('sin-medio', [cx(re, 0)], T`Falta el doble producto, el término del medio. Es el que lleva la $i$.`),
      wrong('sin-medio', [cx(a * a + b * b, 0)], T`Falta el doble producto, y además $i^2$ es $-1$: el segundo cuadrado resta.`),
      wrong('i-cuadrado', [cx(a * a + b * b, im)], T`El término con $i$ está bien. Pero $${bi}^2$ da negativo, porque $i^2 = -1$.`),
      wrong('medio-simple', [cx(re, a * b)], T`La parte real está bien. En el medio va el doble: $2 \cdot ${par(a)} \cdot ${par(b)}$.`),
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'suma', verify: sameCx,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C2', 'suma', d));
      const n = (m = 9) => r.pick([-1, 1]) * r.int(1, m);
      if (d === 3) for (;;) { const [m, k] = [r.int(2, 4), r.int(2, 4)]; if (m !== k) return suma([n(5), n(5)], [n(5), n(5)], r.pick([1, -1]), m, k, d, seed); }
      for (;;) {
        const [z, w, sign] = [[n(), n()] as Z, [n(), n()] as Z, d === 1 ? 1 : -1] as const;
        // Si se va la parte con i, el resultado ya está en el primer paso.
        if (z[1] + sign * w[1] !== 0) return suma(z, w, sign, 1, 1, d, seed);
      }
    },
  },
  {
    variant: 'producto', verify: sameCx,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C2', 'producto', d));
      const n = (m: number) => r.pick([-1, 1]) * r.int(1, m);
      if (d === 1) return porMonomio(n(5), [n(6), n(6)], d, seed);
      if (d === 2) return producto([r.int(1, 5), n(4)], [n(4), n(4)], d, seed);
      return producto([n(9), n(7)], [n(7), n(9)], d, seed);
    },
  },
  {
    variant: 'cuadrado', verify: sameCx,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C2', 'cuadrado', d));
      const s = () => r.pick([-1, 1]);
      if (d === 1) return cuadrado([r.int(1, 5), r.int(1, 5)], d, seed);
      if (d === 2) return cuadrado([r.int(1, 6), -r.int(1, 6)], d, seed);
      return cuadrado([s() * r.int(2, 10), s() * r.int(2, 9)], d, seed);
    },
  },
];

export const C2: SkillContent = {
  id: 'C2',
  cards: [
    { body: T`**Para sumar o restar, cada uno con los suyos:** $(3 + 2i) + (1 - 5i) = 4 - 3i$. Los que no tienen $i$ por un lado, los que la tienen por el otro.` },
    { body: T`**Para multiplicar, todos con todos,** como con las letras. Lo único nuevo: cuando aparece $i^2$, lo cambiás por $-1$.` },
    { body: T`**Mirá uno:** $(2 + i)(3 + i) = 6 + 2i + 3i + i^2$. Como $i^2 = -1$, queda $5 + 5i$.` },
  ],
  worked: [producto([2, 3], [4, -1], 2, 0), cuadrado([3, -2], 2, 0)],
  generators,
  mistakeNames: {
    'signo-resta': 'No cambiar el signo de la parte con i al restar',
    'sin-multiplicar': 'Multiplicar solo la parte real por el número de afuera',
    'junta-todo': 'Juntar números con i y sin i',
    'i-cuadrado': 'Tomar i al cuadrado como 1 en vez de -1',
    'parte-a-parte': 'Multiplicar parte por parte, sin las cuentas cruzadas',
    'signo-cruzado': 'Equivocarse un signo en las cuentas cruzadas',
    'invierte-partes': 'Cambiar de lugar la parte real y la imaginaria',
    'sin-medio': 'Olvidarse del término del medio al elevar al cuadrado',
    'medio-simple': 'Olvidarse de duplicar el término del medio',
  },
};
