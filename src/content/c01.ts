import { makeRng } from '../engine/rng';
import { rat, toTex } from '../math/rational';
import { evalCx, formulas, near, nearCx } from '../math/texeval';
import { T, choose, exercise, field, frac, mix, num, par } from './build';
import { cx, given, plusI, rootOf, sameCx, size, sizeLike, sizeVal, surdZ, swapTex, wrong, zTex } from './complejos';
import type { Difficulty, Exercise, Generator, SkillContent, Step } from './types';
import { val } from './verify';

/** Parte real e imaginaria de (a + bi)/k. */
function partes(a: number, b: number, k: number, swapped: boolean, d: Difficulty, seed: number): Exercise {
  const [re, im] = [rat(a, k), rat(b, k)];
  const top = swapped ? swapTex(a, b) : zTex(a, b);
  const shown = k === 1 ? top : frac(top, k);
  const real: Step = a === 0
    ? { shown: T`No hay ningún número sin la $i$: la parte real es $0$.`, simpler: T`Que no se vea quiere decir que vale cero, como en $0 + 5$.`, uses: 'B1', ask: { prompt: T`En $${top}$, ¿cuál es la parte real?`, field: field('', num(0)) } }
    : { shown: T`La parte real es el número que va sin la $i$: $${toTex(re)}$.`, simpler: 'Buscá el número suelto, con el signo que tiene adelante.', uses: 'B1', ask: { prompt: T`¿Cuál es el número que va sin la $i$?`, field: field('', num(re)) } };
  const why = b === 0 ? T`Si no hay ninguna $i$, es porque la multiplica un cero.` : Math.abs(b) === 1 && k === 1 ? T`Cuando la $i$ va sola, la multiplica un 1. Si tiene un menos adelante, es $-1$.` : T`Va el número solo, con su signo. La $i$ no se escribe.`;
  return exercise('C1', 'partes', d, seed, {
    prompt: T`¿Cuál es la parte real y cuál la imaginaria de $z = ${shown}$?`,
    hint: T`La real va sola. La imaginaria es el número que multiplica a la $i$, sin la $i$.${k > 1 ? ' Antes, dividí las dos partes.' : ''}`,
    fields: [field('Parte real', num(re)), field('Parte imaginaria', num(im))],
    at: [{ z: [val(re), val(im)] }],
    steps: [
      ...(k > 1 ? [{ shown: T`El ${k} de abajo divide a las dos partes: $${shown} = ${zTex(re, im)}$`, simpler: T`$${frac(a, k)} = ${toTex(re)}$ y $${frac(b, k)} = ${toTex(im)}$.`, uses: 'B2' as const, ask: { prompt: T`¿Cuánto da $${frac(b, k)}$?`, field: field('', num(im)) } }] : []),
      real,
      { shown: T`La parte imaginaria es el número que multiplica a la $i$: $${toTex(im)}$.`, simpler: why, uses: 'B5', ask: { prompt: T`¿Qué número multiplica a la $i$?`, field: field('', num(im)) } },
    ],
    mistakes: [
      wrong('invierte-partes', [num(im), num(re)], T`Están cambiadas de lugar. La imaginaria es la que acompaña a la $i$; la real va sola.`),
      wrong('signo-parte', [num(re), num(-b / k === 0 ? 0 : rat(-b, k))], 'La parte real está bien. En la imaginaria, el signo de adelante también cuenta.'),
      a !== 0 && wrong('signo-parte', [num(rat(-a, k)), num(im)], 'La imaginaria está bien. En la real, el signo de adelante también cuenta.'),
      k > 1 && wrong('sin-dividir', [num(a), num(b)], T`Falta dividir por ${k}: divide a las dos partes.`),
      k > 1 && wrong('sin-dividir', [num(re), num(b)], T`El ${k} de abajo también divide a la parte que tiene la $i$.`),
    ],
  });
}

/** Raíz de un negativo. */
export function raiz(n: number, d: Difficulty, seed: number): Exercise {
  const s = rootOf(n);
  const whole = s[1] === 1;
  const f = field(T`Número que acompaña a la $i$`, size(s));
  return exercise('C1', 'raiz-negativa', d, seed, {
    prompt: T`Escribí $\sqrt{-${n}}$ con la $i$. ¿Qué número la acompaña?`,
    hint: T`Separá el menos: $-${n}$ es $${n} \cdot (-1)$, y la raíz de $-1$ es $i$.`,
    fields: [f],
    steps: [
      { shown: T`Separamos el menos: $\sqrt{-${n}} = \sqrt{${n}} \cdot \sqrt{-1}$`, simpler: T`Adentro hay un producto: $-${n} = ${n} \cdot (-1)$. Cada parte tiene su raíz.`, uses: 'B4' },
      { shown: T`$\sqrt{-1}$ es $i$, y la otra es una raíz común. Queda $\sqrt{-${n}} = ${surdZ([0, 1], s)}$`, simpler: whole ? T`$${s[0]} \cdot ${s[0]} = ${n}$, así que $\sqrt{${n}} = ${s[0]}$.` : s[0] > 1 ? T`$${n} = ${s[0] ** 2} \cdot ${s[1]}$, y el ${s[0] ** 2} sale como ${s[0]}.` : T`Ningún cuadrado divide a ${n}, así que $\sqrt{${n}}$ queda como está.`, uses: 'B4', ask: { prompt: s[0] > 1 && !whole ? T`Simplificá $\sqrt{${n}}$` : T`¿Cuánto es $\sqrt{${n}}$?`, field: field('', size(s)) } },
    ],
    mistakes: [
      wrong('menos-afuera', [size([-s[0], s[1]])], T`El menos no sale como menos: sale como $i$. Ya está contado en la $i$.`),
      wrong('sin-raiz', [sizeLike(s, [n, 1])], T`Sacaste bien el menos, pero falta hacer la raíz de ${n}.`),
      n % 2 === 0 && n > 4 && wrong('mitad', [sizeLike(s, [n / 2, 1])], T`La raíz no es la mitad: es el número que por sí mismo da ${n}.`),
    ],
  });
}

/** (a ± √(-k²)) / q, la forma en que aparece al resolver cuadráticas. */
function conRaiz(a: number, k: number, q: number, sign: 1 | -1, d: Difficulty, seed: number): Exercise {
  const [re, im] = [a / q, (sign * k) / q];
  const s = sign < 0 ? '-' : '+';
  return exercise('C1', 'raiz-negativa', d, seed, {
    prompt: T`Escribilo como parte real más parte imaginaria: $\frac{${a} ${s} \sqrt{-${k * k}}}{${q}}$`,
    hint: T`Primero la raíz: la del negativo sale con una $i$. Después, el ${q} divide a las dos partes.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: T`La raíz: $\sqrt{-${k * k}} = ${zTex(0, k)}$`, simpler: T`$\sqrt{${k * k}} = ${k}$ y $\sqrt{-1} = i$.`, uses: 'B4', ask: { prompt: T`¿Qué número acompaña a la $i$ en $\sqrt{-${k * k}}$?`, field: field('', num(k)) } },
      { shown: T`La ponemos en su lugar: $\frac{${zTex(a, sign * k)}}{${q}}$`, simpler: 'Es la misma cuenta, con la raíz ya resuelta.', uses: 'B4' },
      { shown: T`Dividimos las dos partes por ${q}: $\frac{${zTex(a, sign * k)}}{${q}} = ${zTex(re, im)}$`, simpler: T`$${frac(a, q)} = ${re}$ y $${frac(sign * k, q)} = ${im}$.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $\frac{${zTex(a, sign * k)}}{${q}}$?`, field: field('', cx(re, im)) } },
    ],
    mistakes: [
      wrong('sin-dividir', [cx(re, sign * k)], T`Dividiste la parte real, y el ${q} también divide a la que tiene la $i$.`),
      wrong('sin-dividir', [cx(a, sign * k)], T`La raíz está bien. Falta dividir las dos partes por ${q}.`),
      wrong('menos-afuera', [cx(rat(a - sign * k, q), 0)], T`$\sqrt{-${k * k}}$ no es $-${k}$: es $${k}i$. No se junta con el otro número.`),
    ],
  });
}

const CYCLE = ['1', 'i', '-1', '-i'];
const IDS = ['uno', 'i', 'menos-uno', 'menos-i'];
const OPTIONS = Object.fromEntries(IDS.map((id, r) => [id, `$${CYCLE[r]}$`]));
/** i^e contado con el ciclo de a cuatro. */
const rest = (e: number) => (e % 4 === 0 ? T`$${e} = 4 \cdot ${e / 4}$, no sobra nada` : T`$${e} = 4 \cdot ${Math.floor(e / 4)} + ${e % 4}$, ${e % 4 === 1 ? 'sobra' : 'sobran'} ${e % 4}`);
const reach = (e: number) => (e % 4 < 2 ? T`i^{${e}} = ${CYCLE[e % 4]}` : T`i^{${e}} = i^${e % 4} = ${CYCLE[e % 4]}`);

export function potencia(e: number, d: Difficulty, seed: number): Exercise {
  const r = e % 4;
  const f = choose('', IDS[r], OPTIONS);
  return exercise('C1', 'potencias', d, seed, {
    prompt: T`¿Cuánto da $i^{${e}}$?`,
    hint: T`Las potencias de $i$ se repiten de a cuatro. Dividí ${e} por 4 y mirá cuánto sobra.`,
    fields: [f],
    mode: 'elegir',
    steps: [
      { shown: `Cada 4 vuelve a empezar. Dividimos: ${rest(e)}.`, simpler: T`Es que $i^4 = 1$: cada grupo de cuatro no cambia nada. Solo importa lo que sobra.`, uses: 'B3', ask: { prompt: T`Al dividir ${e} por 4, ¿cuánto sobra?`, field: field('Resto', num(r)) } },
      { shown: T`Entonces $${reach(e)}$`, simpler: T`La lista es: $i$, $-1$, $-i$, $1$. Sobra ${r}: ${r === 0 ? 'es el último, el que cierra el ciclo' : `es el número ${r} de la lista`}.`, uses: 'B3', ask: { prompt: T`¿Cuánto da $i^{${e}}$?`, field: f } },
    ],
    mistakes: IDS.map((id, k) => (k === r ? null : (k + 2) % 4 === r
      ? wrong('signo-ciclo', [{ kind: 'choice', id }], T`Es el mismo con el signo contrario. Acordate: $i^2 = -1$ y $i^4 = 1$.`)
      : wrong('cuenta-ciclo', [{ kind: 'choice', id }], T`Contá de nuevo lo que sobra: al dividir ${e} por 4 ${r === 1 ? 'sobra' : 'sobran'} ${r}.`))),
  });
}

/** a·i^m + b·i^n, con m par y n impar. */
function combo(a: number, m: number, b: number, n: number, d: Difficulty, seed: number): Exercise {
  const [s, t] = [m % 4 === 0 ? 1 : -1, n % 4 === 1 ? 1 : -1];
  const [re, im] = [a * s, b * t];
  return exercise('C1', 'potencias', d, seed, {
    prompt: T`Calculá: $${a}i^{${m}} ${plusI(b, `i^{${n}}`)}$`,
    hint: T`Resolvé cada potencia por separado, viendo cuánto sobra al dividir por 4. Después multiplicá por el número de adelante.`,
    fields: [field('', cx(re, im))],
    steps: [
      { shown: `La primera: ${rest(m)}. Entonces $${reach(m)}$`, simpler: T`Los grupos de cuatro valen 1, así que solo importa el resto.`, uses: 'B3', ask: { prompt: T`¿Cuánto da $i^{${m}}$?`, field: field('', num(s)) } },
      { shown: `La segunda: ${rest(n)}. Entonces $${reach(n)}$`, simpler: T`La lista es: $i$, $-1$, $-i$, $1$.`, uses: 'B3', ask: { prompt: T`¿Cuánto da $i^{${n}}$?`, field: choose('', IDS[n % 4], OPTIONS) } },
      { shown: T`Multiplicamos: $${a} \cdot ${par(s)} = ${re}$ y $${par(b)} \cdot ${t < 0 ? '(-i)' : 'i'} = ${zTex(0, im)}$. Queda $${zTex(re, im)}$`, simpler: T`El que no tiene $i$ es la parte real. El que la tiene es la imaginaria.`, uses: 'B1', ask: { prompt: T`¿Cuánto queda en total?`, field: field('', cx(re, im)) } },
    ],
    mistakes: [
      wrong('signo-ciclo', [cx(-re, im)], T`La parte con $i$ está bien. En la otra, revisá si $i^{${m}}$ es $1$ o $-1$.`),
      wrong('signo-ciclo', [cx(re, -im)], T`La parte real está bien. En la otra, revisá si $i^{${n}}$ es $i$ o $-i$.`),
      wrong('invierte-partes', [cx(im, re)], T`Los números están cambiados de lugar. La parte imaginaria es la que quedó con la $i$.`),
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'partes',
    verify: (ex) => {
      const z = given(ex, 'z');
      const [re, im] = ex.fields.map((f) => sizeVal(f.answer));
      return near(z[0], re) && near(z[1], im);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C1', 'partes', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const [a, b] = [s() * r.int(1, 9), s() * r.int(1, 9)];
        if (a === b) continue;
        if (d === 1) return partes(a, b, 1, false, d, seed);
        if (d === 2) { const kind = r.int(1, 4); return partes(kind === 1 ? 0 : a, kind === 2 ? 0 : b, 1, true, d, seed); }
        const k = r.int(2, 5);
        if (r.chance(0.6)) return partes(a * k, b * k, k, false, d, seed);
        if (rat(a, k).d > 1 || rat(b, k).d > 1) return partes(a, b, k, false, d, seed);
      }
    },
  },
  {
    variant: 'raiz-negativa',
    verify: (ex) => {
      const f = ex.fields[0].answer;
      if (f.kind === 'cx') return sameCx(ex);
      return nearCx(evalCx(formulas(ex.prompt)[0]), [0, sizeVal(f)]);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C1', 'raiz-negativa', d));
      if (d === 1) return raiz(r.int(2, 12) ** 2, d, seed);
      if (d === 2) for (;;) { const n = r.int(2, 50); if (rootOf(n)[1] !== 1) return raiz(n, d, seed); }
      const q = r.int(2, 4);
      return conRaiz(q * r.pick([-1, 1]) * r.int(1, 6), q * r.int(1, 4), q, r.pick([1, -1]), d, seed);
    },
  },
  {
    variant: 'potencias',
    verify: (ex) => {
      const f = ex.fields[0];
      if (f.answer.kind === 'cx') return sameCx(ex);
      const text = f.options!.find((o) => f.answer.kind === 'choice' && o.id === f.answer.id)!.text;
      return nearCx(evalCx(formulas(ex.prompt)[0]), evalCx(formulas(text)[0]));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C1', 'potencias', d));
      if (d === 1) return potencia(r.int(5, 16), d, seed);
      if (d === 2) return potencia(r.int(17, 90), d, seed);
      return combo(r.int(2, 9), 2 * r.int(2, 20), r.pick([-1, 1]) * r.int(2, 9), 2 * r.int(2, 20) + 1, d, seed);
    },
  },
];

export const C1: SkillContent = {
  id: 'C1',
  cards: [
    { body: T`**Ningún número real al cuadrado da $-1$.** Para poder seguir, se inventó uno que sí: se llama $i$ y cumple $i^2 = -1$. Con eso alcanza para todo lo que viene.` },
    { body: T`**Un número complejo tiene dos partes.** En $3 + 2i$, la parte real es 3 y la imaginaria es 2: el número que acompaña a la $i$, sin la $i$.` },
    { body: T`**Las potencias de $i$ se repiten de a cuatro:** $i$, $-1$, $-i$, $1$, y otra vez. Por eso solo importa lo que sobra al dividir el exponente por 4.` },
  ],
  worked: [raiz(12, 2, 0), potencia(23, 2, 0)],
  generators,
  mistakeNames: {
    'invierte-partes': 'Cambiar de lugar la parte real y la imaginaria',
    'signo-parte': 'Olvidarse del signo de una de las partes',
    'sin-dividir': 'No dividir las dos partes',
    'menos-afuera': 'Sacar el menos de la raíz como si fuera un menos común',
    'sin-raiz': 'Sacar el menos pero no hacer la raíz',
    'mitad': 'Hacer la mitad en vez de la raíz',
    'signo-ciclo': 'Equivocarse el signo en una potencia de i',
    'cuenta-ciclo': 'Contar mal el ciclo de las potencias de i',
  },
};
