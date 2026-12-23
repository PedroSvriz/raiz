import { makeRng } from '../engine/rng';
import { add, div, mul, rat, sub } from '../math/rational';
import { evalTex, formulas, near } from '../math/texeval';
import { T, choose, exercise, field, frac, mix, num, tex } from './build';
import { bars } from './figures';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);

const verify = (ex: Exercise) => {
  const a = ex.fields[0].answer;
  return a.kind === 'rat' && near(evalTex(formulas(ex.prompt)[0]), a.value.n / a.value.d);
};

function simplificar(p: number, q: number, k: number, d: Difficulty, seed: number): Exercise {
  const [n, m] = [p * k, q * k];
  return exercise('B2', 'simplificar', d, seed, {
    prompt: T`Simplificá todo lo posible: $${frac(n, m)}$`,
    hint: 'Buscá un número que divida justo a los dos, y dividí arriba y abajo por ese mismo número.',
    fields: [field('Fracción simplificada', num(rat(p, q), true))],
    steps: [
      {
        shown: T`El número más grande que divide justo a ${n} y a ${m} es ${k}.`,
        simpler: T`Probá con 2, 3, 5 y 7. Si dividís justo los dos por uno, seguí probando con lo que quedó.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuál es el número más grande que divide justo a ${n} y a ${m}?`, field: field('', num(k)) },
      },
      {
        shown: T`Dividiendo arriba y abajo por ${k}: $${frac(n, m)} = ${tex(rat(p, q))}$`,
        simpler: 'La fracción vale lo mismo: son menos pedazos, pero más grandes.',
        ask: { prompt: T`¿Cuánto queda arriba? $${n} \div ${k}$`, field: field('', num(p)) },
      },
    ],
    mistakes: [
      { id: 'solo-arriba', given: [num(rat(p, m))], message: 'Dividiste solo arriba. Para que la fracción valga lo mismo, hay que dividir los dos por el mismo número.' },
      { id: 'solo-arriba', given: [num(rat(n, q))], message: 'Dividiste solo abajo. Para que la fracción valga lo mismo, hay que dividir los dos por el mismo número.' },
      { id: 'dada-vuelta', given: [num(rat(q, p))], message: 'Los números están bien, pero quedaron al revés: lo de arriba va arriba.' },
    ],
  });
}

/** a/b + c/d, o a/b - c/d si sign es -1. */
export function suma(a: number, b: number, c: number, d: number, sign: 1 | -1, dif: Difficulty, seed: number): Exercise {
  const m = lcm(b, d);
  const [x, y] = [(a * m) / b, (c * m) / d];
  const op = sign === 1 ? '+' : '-';
  const total = sign === 1 ? add(rat(a, b), rat(c, d)) : sub(rat(a, b), rat(c, d));
  const top = x + sign * y;
  const reduced = total.d === m || total.n === 0;
  const verbo = sign === 1 ? 'Sumaste' : 'Restaste';
  const cuenta = T`$${frac(a, b)} ${op} ${frac(c, d)}$`;
  return exercise('B2', 'suma', dif, seed, {
    prompt: `¿Cuánto da ${cuenta}?`,
    hint: b === d ? T`Los pedazos ya son del mismo tamaño. Solo hay que ver cuántos quedan arriba; el ${m} de abajo no cambia.`
      : 'Los pedazos tienen que ser del mismo tamaño antes de juntarlos. Buscá un denominador que sirva para las dos.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: b === d ? T`Los pedazos ya son del mismo tamaño: el denominador es ${m}.` : T`El primer número que está en la tabla del ${b} y en la del ${d} es ${m}.`,
        simpler: b === d ? T`El de abajo dice en cuántos pedazos se cortó cada entero. Acá los dos se cortaron en ${m}.` : T`Escribí la tabla del ${Math.max(b, d)} y frená en el primero que también esté en la del ${Math.min(b, d)}.`,
        ask: { prompt: b === d ? '¿Qué denominador tienen las dos?' : T`¿Cuál es el primer número que está en la tabla del ${b} y en la del ${d}?`, field: field('', num(m)) },
      },
      ...(b === d ? [] : [{
        shown: T`Con pedazos iguales: $${frac(a, b)} = ${frac(x, m)}$ y $${frac(c, d)} = ${frac(y, m)}$`,
        simpler: T`En la primera, para pasar de ${b} a ${m} multiplicaste por ${m / b}. Hacé lo mismo arriba. Después repetilo con la segunda.`,
        ask: { prompt: T`Completá lo de arriba: $${frac(a, b)} = ${frac(T`\square`, m)}$`, field: field('', num(x)) },
      }]),
      {
        shown: T`Ahora sí, solo lo de arriba: $${frac(x, m)} ${op} ${frac(y, m)} = ${frac(top, m)}${reduced ? '' : ` = ${tex(total)}`}$`,
        simpler: T`Tenés ${x} pedazos y ${sign === 1 ? 'sumás' : 'sacás'} ${y}, todos del mismo tamaño. El tamaño no cambia.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${x} ${op} ${y}$?`, field: field('', num(top)) },
      },
    ],
    mistakes: [
      b === d && { id: 'suma-directa', given: [num(rat(a + sign * c, 2 * b))],
        message: 'El de abajo no se suma: solo dice de qué tamaño son los pedazos.' },
      b !== d && b + sign * d !== 0 && { id: 'suma-directa', given: [num(rat(a + sign * c, b + sign * d))],
        message: `${verbo} arriba y abajo por separado. Los pedazos son de distinto tamaño: primero hay que cortarlos iguales.` },
      b !== d && { id: 'sin-ajustar', given: [num(rat(a + sign * c, m))],
        message: 'El denominador está bien, pero falta ajustar lo de arriba: si cortás más chico, tenés más pedazos.' },
      { id: 'signo-cambiado', given: [num(sign === 1 ? sub(rat(a, b), rat(c, d)) : add(rat(a, b), rat(c, d)))],
        message: `El método está bien. Fijate el signo: acá hay que ${sign === 1 ? 'sumar' : 'restar'}.` },
    ],
  });
}

function multiplicar(a: number, b: number, c: number, d: number, dif: Difficulty, seed: number): Exercise {
  const total = mul(rat(a, b), rat(c, d));
  const plain = rat(a * c, b * d);
  const cut = plain.d === b * d;
  return exercise('B2', 'producto', dif, seed, {
    prompt: T`¿Cuánto da $${frac(a, b)} \cdot ${frac(c, d)}$?`,
    hint: 'Multiplicar es directo: arriba con arriba y abajo con abajo.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: T`Arriba con arriba: $${a} \cdot ${c < 0 ? `(${c})` : c} = ${a * c}$`,
        simpler: 'Acá no hace falta buscar pedazos iguales: eso es solo para sumar y restar.',
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${a} \cdot ${c < 0 ? `(${c})` : c}$?`, field: field('', num(a * c)) },
      },
      {
        shown: T`Abajo con abajo: $${b} \cdot ${d} = ${b * d}$. Queda $${frac(a * c, b * d)}${cut ? '' : ` = ${tex(total)}`}$`,
        simpler: 'Multiplicá los dos de abajo. Si después podés simplificar, mejor.',
        ask: { prompt: T`¿Cuánto da $${b} \cdot ${d}$?`, field: field('', num(b * d)) },
      },
    ],
    mistakes: [
      { id: 'cruzado', given: [num(rat(a * d, b * c))], message: 'Multiplicaste cruzado. Eso es para dividir: acá va arriba con arriba y abajo con abajo.' },
      { id: 'signo-cambiado', given: [num(rat(-a * c, b * d))], message: 'La cuenta está bien, el signo no. Contá cuántos negativos hay.' },
    ],
  });
}

function dividir(a: number, b: number, c: number, d: number, dif: Difficulty, seed: number): Exercise {
  const total = div(rat(a, b), rat(c, d));
  const cut = rat(a * d, b * c).d === b * c;
  return exercise('B2', 'producto', dif, seed, {
    prompt: T`¿Cuánto da $${frac(a, b)} \div ${frac(c, d)}$?`,
    hint: 'Dividir es multiplicar por la segunda fracción dada vuelta.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: T`Damos vuelta la segunda: $${frac(a, b)} \div ${frac(c, d)} = ${frac(a, b)} \cdot ${frac(d, c)}$`,
        simpler: T`Dividir por un medio es ver cuántas mitades entran: te da el doble. Por eso se da vuelta y se multiplica.`,
        ask: { prompt: T`¿Qué cuenta es igual a $${frac(a, b)} \div ${frac(c, d)}$?`, field: choose('', 'bien', { bien: T`$${frac(a, b)} \cdot ${frac(d, c)}$`, mal: T`$${frac(b, a)} \cdot ${frac(c, d)}$` }) },
      },
      {
        shown: T`Multiplicamos: $${frac(a, b)} \cdot ${frac(d, c)} = ${frac(a * d, b * c)}${cut ? '' : ` = ${tex(total)}`}$`,
        simpler: 'Ahora es una multiplicación común: arriba con arriba y abajo con abajo.',
        uses: 'B1',
        ask: { prompt: T`Arriba: ¿cuánto da $${a} \cdot ${d}$?`, field: field('', num(a * d)) },
      },
    ],
    mistakes: [
      { id: 'sin-invertir', given: [num(rat(a * c, b * d))], message: 'Multiplicaste sin dar vuelta la segunda fracción. Al dividir, la segunda se invierte.' },
      { id: 'dada-vuelta', given: [num(rat(b * c, a * d))], message: 'Diste vuelta la primera. La que se invierte es la segunda, la que está después del signo de dividir.' },
    ],
  });
}

/** (a/b + c/d) ÷ (e/f) */
function combinada(a: number, b: number, c: number, d: number, e: number, f: number, dif: Difficulty, seed: number): Exercise {
  const s = add(rat(a, b), rat(c, d));
  const total = div(s, rat(e, f));
  return exercise('B2', 'producto', dif, seed, {
    prompt: T`¿Cuánto da $\left(${frac(a, b)} + ${frac(c, d)}\right) \div ${frac(e, f)}$?`,
    hint: 'Primero el paréntesis, con denominador común. Después dividí dando vuelta la segunda fracción.',
    fields: [field('Resultado', num(total))],
    steps: [
      {
        shown: T`Primero el paréntesis: $${frac(a, b)} + ${frac(c, d)} = ${tex(s)}$`,
        simpler: T`Buscá un número que esté en la tabla del ${b} y en la del ${d}, y pasá las dos a ese denominador.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${frac(a, b)} + ${frac(c, d)}$?`, field: field('', num(s)) },
      },
      {
        shown: T`Dividir es multiplicar por la dada vuelta: $${tex(s)} \div ${frac(e, f)} = ${tex(s)} \cdot ${frac(f, e)}$`,
        simpler: T`La que se da vuelta es $${frac(e, f)}$, la que está después del signo de dividir.`,
        ask: { prompt: T`¿Por qué fracción hay que multiplicar?`, field: field('', num(rat(f, e))) },
      },
      { shown: T`$${tex(s)} \cdot ${frac(f, e)} = ${tex(total)}$`, simpler: 'Arriba con arriba, abajo con abajo, y simplificá si se puede.' },
    ],
    mistakes: [
      { id: 'sin-invertir', given: [num(mul(s, rat(e, f)))], message: 'La suma está bien. En la división te faltó dar vuelta la segunda fracción.' },
      { id: 'suma-directa', given: [num(div(rat(a + c, b + d), rat(e, f)))], message: 'En el paréntesis sumaste arriba y abajo por separado. Primero llevá las dos al mismo denominador.' },
    ],
  });
}

/** Fracción propia ya simplificada. */
function proper(r: ReturnType<typeof makeRng>, lo: number, hi: number): [number, number] {
  for (;;) {
    const d = r.int(lo, hi);
    const n = r.int(1, d - 1);
    if (gcd(n, d) === 1) return [n, d];
  }
}

const generators: Generator[] = [
  {
    variant: 'simplificar',
    verify: (ex) => verify(ex) && ex.fields[0].answer.kind === 'rat' && ex.fields[0].answer.simplest === true,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B2', 'simplificar', d));
      const [p, q] = proper(r, [2, 3, 5][d - 1], [6, 9, 11][d - 1]);
      return simplificar(p, q, r.int([2, 3, 6][d - 1], [5, 8, 12][d - 1]), d, seed);
    },
  },
  {
    variant: 'suma', verify,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B2', 'suma', d));
      const sign = r.pick([1, 1, -1] as const);
      if (d === 1) {
        const den = r.int(4, 11);
        const c = r.int(1, den - 2);
        return suma(r.int(sign === 1 ? 1 : c + 1, den - 1), den, c, den, sign, d, seed);
      }
      for (;;) {
        const [a, b] = proper(r, 2, d === 2 ? 6 : 10);
        const [c, e] = proper(r, 2, d === 2 ? 6 : 10);
        if (b !== e && lcm(b, e) <= 60) return suma(d === 3 && r.chance(0.4) ? -a : a, b, c, e, sign, d, seed);
      }
    },
  },
  {
    variant: 'producto', verify,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B2', 'producto', d));
      const [a, b] = proper(r, 2, [6, 8, 5][d - 1]);
      const [c, e] = proper(r, 2, [6, 8, 5][d - 1]);
      if (d === 1) return r.chance(0.5) ? multiplicar(a, b, c, e, d, seed) : dividir(a, b, c, e, d, seed);
      if (d === 2) return r.chance(0.35) ? multiplicar(a, b, -c, e, d, seed) : dividir(a, b, c, e, d, seed);
      const [g, h] = proper(r, 2, 4);
      return combinada(a, b, c, e, g, h, d, seed);
    },
  },
];

export const B2: SkillContent = {
  id: 'B2',
  cards: [
    { body: T`$${frac(3, 4)}$ quiere decir: **partí en 4 y tomá 3**. Si cortás cada pedazo al medio, hay el doble de pedazos y la misma cantidad de torta: $${frac(3, 4)} = ${frac(6, 8)}$.`, figure: bars([[3, 4], [6, 8]]) },
    { body: T`**Para sumar o restar, los pedazos tienen que ser iguales.** $${frac(1, 2)} + ${frac(1, 3)} = ${frac(3, 6)} + ${frac(2, 6)} = ${frac(5, 6)}$. Abajo no se suma: solo dice el tamaño.`, figure: bars([[3, 6], [2, 6], [5, 6]]) },
    { body: T`**Multiplicar es directo:** arriba con arriba y abajo con abajo. **Dividir** es multiplicar por la segunda dada vuelta: $${frac(2, 3)} \div ${frac(5, 7)} = ${frac(2, 3)} \cdot ${frac(7, 5)} = ${frac(14, 15)}$.` },
  ],
  worked: [suma(1, 4, 5, 6, 1, 2, 0), combinada(1, 2, 1, 4, 2, 3, 3, 0)],
  generators,
  mistakeNames: {
    'suma-directa': 'Sumar arriba y abajo por separado',
    'sin-ajustar': 'Cambiar el denominador sin ajustar lo de arriba',
    'sin-invertir': 'Dividir sin dar vuelta la segunda fracción',
    'cruzado': 'Multiplicar cruzado cuando no va',
    'solo-arriba': 'Simplificar solo arriba o solo abajo',
    'dada-vuelta': 'Dar vuelta la fracción equivocada',
    'signo-cambiado': 'Equivocar el signo',
  },
};
