import { makeRng } from '../engine/rng';
import { type Rat, add, mul, rat, sub, toTex } from '../math/rational';
import { evalTex, formulas, near } from '../math/texeval';
import { T, exercise, field, frac, mix, notReal, num, par, plus, polyTex } from './build';
import { linearSteps, solve } from './b08';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent } from './types';
import { solvesLinear, val } from './verify';

const line = (a: number, b: number) => polyTex([a, b]);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
/** «+ 3/2» o «- 3/2» */
const plusRat = (v: Rat) => `${v.n < 0 ? '-' : '+'} ${toTex(rat(Math.abs(v.n), v.d))}`;
const TODO = 'Multiplicaste solo las fracciones. Lo que hacés va para todo: también para el término que no tiene fracción.';

/** x/a + b = c */
function unaFraccion(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const x = a * (c - b);
  return exercise('B9', 'una-fraccion', d, seed, {
    prompt: T`Resolvé: $${frac('x', a)} ${plus(b)} = ${c}$`,
    hint: T`Primero sacá el número suelto. Después, lo contrario de dividir por ${a} es multiplicar por ${a}.`,
    fields: [field(T`$x$ vale`, num(x))],
    at: [{ x }],
    steps: [
      { shown: T`${b > 0 ? `Restamos ${b}` : `Sumamos ${-b}`} en los dos lados: $${frac('x', a)} = ${c - b}$`, simpler: 'Dejamos sola a la fracción, igual que en cualquier ecuación.', uses: 'B8', ask: { prompt: T`¿Cuánto da $${c} ${plus(-b)}$?`, field: field('', num(c - b)) } },
      { shown: T`Multiplicamos los dos lados por ${a}: $x = ${x}$`, simpler: T`La $x$ está dividida por ${a}. Lo contrario es multiplicar.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $${par(c - b)} \cdot ${a}$?`, field: field('', num(x)) } },
    ],
    mistakes: [
      { id: 'no-multiplica-todo', given: [num(c * a - b)], message: TODO },
      { id: 'divide-de-nuevo', given: [num(rat(c - b, a))], message: T`La $x$ ya está dividida por ${a}. Para sacarlo hay que multiplicar, no volver a dividir.` },
      { id: 'pasa-sin-cambiar', given: [num(a * (c + b))], message: 'Al pasar el número suelto, se hace la cuenta contraria: si suma, pasa restando.' },
    ],
  });
}

/** (x + p)/a ± (x + q)/b = r. Con p = q = 0 queda x/a ± x/b = r. */
function dosFracciones(a: number, p: number, b: number, q: number, sign: 1 | -1, r: number, d: Difficulty, seed: number): Exercise {
  const m = lcm(a, b);
  const [u, v] = [m / a, m / b];
  const [k, s] = [u + sign * v, u * p + sign * v * q];
  const x = solve(k, s, 0, r * m)!;
  const top = (n: number) => (n === 0 ? 'x' : line(1, n));
  const op = sign === 1 ? '+' : '-';
  const wrap = (n: number, e: number) => (e === 0 ? (n === 1 ? 'x' : `${n}x`) : `${n === 1 ? '' : n}(${line(1, e)})`);
  const open = `${wrap(u, p)} ${op} ${wrap(v, q)}`;
  return exercise('B9', 'una-fraccion', d, seed, {
    prompt: T`Resolvé: $${frac(top(p), a)} ${op} ${frac(top(q), b)} = ${r}$`,
    hint: T`Multiplicá todo por ${m}, que está en la tabla del ${a} y del ${b}. Las fracciones desaparecen.`,
    fields: [field(T`$x$ vale`, num(x))],
    at: [{ x: val(x) }],
    steps: [
      { shown: T`El número que sirve para los dos es ${m}.`, simpler: T`Es el primero que está en la tabla del ${a} y en la del ${b}.`, uses: 'B2', ask: { prompt: T`¿Cuál es el primer número que está en la tabla del ${a} y en la del ${b}?`, field: field('', num(m)) } },
      { shown: T`Multiplicamos todo por ${m}, también la derecha: $${open} = ${r * m}$`, simpler: T`$${m} \div ${a} = ${u}$ y $${m} \div ${b} = ${v}$. El ${r} también se multiplica: $${r} \cdot ${m} = ${r * m}$.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $${r} \cdot ${m}$?`, field: field('', num(r * m)) } },
      { shown: T`Juntamos: $${line(k, s)} = ${r * m}$`, simpler: sign === -1 && q !== 0 ? 'Ojo: el menos le cambia el signo a todo lo que había arriba de la segunda fracción.' : T`Contamos cuántas $x$ hay en total.`, uses: 'B5', ask: { prompt: T`¿Cuántas $x$ quedan?`, field: field('', num(k)) } },
      ...(k === 1 && s === 0 ? [] : linearSteps(k, s, 0, r * m, 'B8').filter((st) => !st.shown.startsWith('Probamos'))),
    ],
    mistakes: [
      { id: 'no-multiplica-todo', given: [num(solve(k, s, 0, r)!)], message: TODO },
      sign === -1 && q !== 0 && { id: 'signo-parentesis', given: [num(solve(k, u * p + v * q, 0, r * m)!)], message: 'La raya de la fracción funciona como un paréntesis: el menos les cambia el signo a los dos de arriba.' },
      { id: 'suma-directa', given: [num(solve(1 + sign, p + sign * q, 0, r * (a + sign * b)) ?? rat(r * (a + b)))], message: 'Juntaste las fracciones arriba y abajo por separado. Primero hay que llevarlas al mismo denominador.' },
    ],
  });
}

/** (ax + b)/(x + c) = r, y qué valor no puede tomar x. */
function valorProhibido(a: number, b: number, c: number, r: number, e: number, d: Difficulty, seed: number): Exercise {
  // Con e: (ax + b)/(x + c) + e = r + e
  const x = solve(a, b, r, r * c)!;
  const top = a === 0 ? `${b}` : line(a, b);
  const bottom = line(1, c);
  const f = frac(top, bottom);
  const right = r + e;
  const ban = num(-c);
  const wrong = (id: string, w: Rat | null, message: string): Mistake | null => w && { id, given: [num(w), ban], message };
  return exercise('B9', 'valor-prohibido', d, seed, {
    prompt: T`Resolvé, y decí qué valor no puede tomar $x$: $${f}${e ? ` ${plus(e)}` : ''} = ${right}$`,
    hint: 'El de abajo nunca puede ser cero: ese es el valor prohibido. Después multiplicá los dos lados por lo de abajo.',
    fields: [field(T`$x$ vale`, num(x)), field(T`$x$ no puede ser`, ban)],
    at: [{ x: val(x) }],
    steps: [
      { shown: T`Abajo no puede haber un cero. $${bottom}$ da cero cuando $x$ vale $${-c}$: ese está prohibido.`, simpler: T`Dividir por cero no existe. Buscamos qué número hace que $${bottom}$ dé cero.`, uses: 'B8', ask: { prompt: T`¿Con qué valor de $x$ da cero $${bottom}$?`, field: field('', ban) } },
      ...(e ? [{ shown: T`Dejamos sola a la fracción: $${f} = ${r}$`, simpler: T`${e > 0 ? `Restamos ${e}` : `Sumamos ${-e}`} en los dos lados.`, uses: 'B8' as const, ask: { prompt: T`¿Cuánto da $${right} ${plus(-e)}$?`, field: field('', num(r)) } }] : []),
      { shown: T`Multiplicamos los dos lados por $${bottom}$: $${top} = ${r === 1 ? bottom : `${r === -1 ? '-' : r}(${bottom})`}$`, simpler: T`Lo que divide pasa multiplicando a todo el otro lado. Por eso va con paréntesis.`, uses: 'B2' },
      { shown: T`Distribuimos: $${top} = ${line(r, r * c)}$`, simpler: T`El $${r}$ multiplica a la $x$ y también al $${c}$.`, uses: 'B5', ask: { prompt: T`¿Cuánto da $${r} \cdot ${par(c)}$?`, field: field('', num(r * c)) } },
      { shown: T`Resolvemos: $x = ${toTex(x)}$. No es el prohibido, así que sirve.`, simpler: T`Las $x$ de un lado, los números del otro, y dividir.`, uses: 'B8', ask: { prompt: T`Resolvé $${top} = ${line(r, r * c)}$`, field: field(T`$x$ vale`, num(x)) } },
    ],
    mistakes: [
      { id: 'signo-prohibido', given: [num(x), num(c)], message: T`La solución está bien. Para el prohibido, poné $${c}$ en lugar de la $x$ en $${bottom}$: no da cero. Va el que sí da cero.` },
      { id: 'olvida-prohibido', given: [num(x), num(0)], message: T`La solución está bien. El 0 acá no molesta: lo prohibido es lo que hace que $${bottom}$ dé cero.` },
      wrong('no-multiplica-todo', solve(a, b, r, 0), T`Al multiplicar por $${bottom}$ va el paréntesis entero, no solo la $x$.`),
      wrong('no-multiplica-todo', solve(a, b, r, c), T`El $${r}$ también multiplica al $${c}$: le toca a todo el paréntesis $(${bottom})$.`),
    ],
  });
}

export interface Param { a: number; c: number; p: Rat; r: number; x: number }

/** La forma del ítem 1a: (ax + k)/(x + c) + p = r, sabiendo la solución. */
export function parametro({ a, c, p, r, x }: Param, d: Difficulty, seed: number): Exercise {
  const m = x + c;
  const t = a * x;
  const s = sub(rat(r), p);
  const u = mul(s, rat(m));
  const k = sub(u, rat(t));
  const extra = p.n === 0 ? '' : ` ${plusRat(p)}`;
  const eq = T`${frac(T`${line(a, 0)} + k`, line(1, c))}${extra} = ${r}`;
  const F = frac(`${t} + k`, m);
  return exercise('B9', 'parametro', d, seed, {
    prompt: T`En $${eq}$, una solución es $x = ${x}$. ¿Cuánto vale $k$?`,
    hint: T`Si es solución, podés poner $${x}$ en lugar de cada $x$. Queda una ecuación donde lo único que no sabés es $k$.`,
    fields: [field(T`$k$ vale`, num(k))],
    at: [{ x, k: val(k) }],
    steps: [
      { shown: T`Ponemos $${x}$ en lugar de $x$. Arriba $${a} \cdot ${par(x)} = ${t}$, abajo $${x} ${plus(c)} = ${m}$: $${F}${extra} = ${r}$`, simpler: T`«Es solución» quiere decir que con ese número la igualdad se cumple. Reemplazá con paréntesis para no perder el signo.`, uses: 'B1', ask: { prompt: T`¿Cuánto da $${a} \cdot ${par(x)}$?`, field: field('', num(t)) } },
      ...(p.n === 0 ? [] : [{ shown: T`Dejamos sola la fracción con $k$: $${F} = ${toTex(s)}$`, simpler: T`Pasamos el ${toTex(rat(Math.abs(p.n), p.d)).startsWith('\\') ? 'número con fracción' : 'número suelto'} al otro lado con la cuenta contraria.`, uses: 'B2' as const, ask: { prompt: T`¿Cuánto da $${r} ${plusRat(rat(-p.n, p.d))}$?`, field: field('', num(s)) } }]),
      { shown: T`Multiplicamos los dos lados por ${m}: $${t} + k = ${toTex(u)}$`, simpler: T`El ${m} está dividiendo a todo lo de arriba. Lo contrario es multiplicar.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $${s.n < 0 ? `\\left(${toTex(s)}\\right)` : toTex(s)} \cdot ${m}$?`, field: field('', num(u)) } },
      { shown: T`Despejamos: $k = ${toTex(k)}$`, simpler: T`${t < 0 ? `Sumamos ${-t}` : `Restamos ${t}`} en los dos lados.`, uses: 'B8', ask: { prompt: T`¿Cuánto da $${toTex(u)} ${plus(-t)}$?`, field: field('', num(k)) } },
    ],
    mistakes: [
      { id: 'signo-al-reemplazar', given: [num(add(u, rat(t)))], message: T`Revisá el paso final o el reemplazo: $${a} \cdot ${par(x)}$ da $${t}$, y al pasarlo de lado cambia.` },
      p.n !== 0 && { id: 'no-multiplica-todo', given: [num(sub(sub(rat(r * m), p), rat(t)))], message: TODO },
      p.n !== 0 && { id: 'pasa-sin-cambiar', given: [num(sub(mul(add(rat(r), p), rat(m)), rat(t)))], message: 'La fracción suelta cambió de lado sin cambiar de signo. Si suma, pasa restando.' },
      { id: 'olvida-abajo', given: [num(sub(s, rat(t)))], message: T`Falta el de abajo: el ${m} está dividiendo, así que pasa multiplicando.` },
    ],
  });
}

const okX = (x: Rat | null, maxD = 1): x is Rat => x !== null && Math.abs(x.n) <= 60 && x.d <= maxD;

const generators: Generator[] = [
  {
    variant: 'una-fraccion', verify: (ex) => solvesLinear(ex),
    make(seed, d) {
      const r = makeRng(mix(seed, 'B9', 'una-fraccion', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        if (d === 1) { const [b, c] = [s() * r.int(1, 9), r.int(-6, 12)]; if (b !== c) return unaFraccion(r.int(2, 7), b, c, d, seed); continue; }
        const [a, b] = [r.int(2, 6), r.int(2, 6)];
        const sign = d === 2 ? r.pick([1, 1, -1] as const) : -1;
        const [p, q] = d === 2 ? [0, 0] : [s() * r.int(1, 7), s() * r.int(1, 7)];
        const right = s() * r.int(1, 6);
        const m = lcm(a, b);
        const [k, t] = [m / a + sign * (m / b), (m / a) * p + sign * (m / b) * q];
        if (a !== b && k > 0 && okX(solve(k, t, 0, right * m), d === 3 ? 3 : 1)) return dosFracciones(a, p, b, q, sign, right, d, seed);
      }
    },
  },
  {
    variant: 'valor-prohibido',
    verify: (ex) => {
      const f = formulas(ex.prompt)[1];
      const [sol, ban] = ex.fields.map((x) => (x.answer.kind === 'rat' ? val(x.answer.value) : NaN));
      const [l, r] = f.split('=');
      const ok = near(evalTex(l, { x: sol }), evalTex(r, { x: sol }));
      let breaks = false;
      try { evalTex(l, { x: ban }); } catch { breaks = true; }
      return ok && breaks && sol !== ban;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B9', 'prohibido', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const [a, b, c, right] = [d === 1 ? 0 : r.int(1, 6), s() * r.int(1, 20), s() * r.int(1, 8), s() * r.int(1, 7)];
        const e = d === 3 ? s() * r.int(1, 6) : 0;
        if (a !== right && b !== a * c && right + e !== 0 && okX(solve(a, b, right, right * c), d === 1 ? 1 : 4)) return valorProhibido(a, b, c, right, e, d, seed);
      }
    },
  },
  notReal({
    variant: 'parametro',
    verify: (ex) => {
      const x = Number(/x = (-?\d+)/.exec(ex.prompt)![1]);
      const a = ex.fields[0].answer;
      const [l, r] = formulas(ex.prompt)[0].split('=');
      const gap = (k: number) => evalTex(l, { x, k }) - evalTex(r, { x, k });
      return a.kind === 'rat' && Math.abs(gap(val(a.value))) < 1e-9 && Math.abs(gap(val(a.value) + 1)) > 1e-9;
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B9', 'parametro', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const q = r.int(2, 5);
        const p = d === 1 ? rat(0) : d === 2 ? rat(s() * r.int(1, 6)) : rat(s() * r.int(1, 7), q);
        const v: Param = { a: r.int(2, 7), c: (d === 1 ? 1 : s()) * r.int(1, 9), p, r: (d === 1 ? 1 : s()) * r.int(1, 6), x: (d === 1 ? 1 : s()) * r.int(1, 7) };
        const m = v.x + v.c;
        const u = mul(sub(rat(v.r), p), rat(m));
        const k = sub(u, rat(v.a * v.x));
        if (m > 1 && (d !== 3 || p.d > 1) && u.d === 1 && u.n !== 0 && k.n !== 0 && Math.abs(k.n) <= 60) return parametro(v, d, seed);
      }
    },
  }),
];

export const B9: SkillContent = {
  id: 'B9',
  cards: [
    { body: T`**Multiplicá todo y las fracciones se van.** En $\frac{x}{2} + \frac{x}{3} = 5$, multiplicás todo por 6: $3x + 2x = 30$. También el 5: todos los términos.`, at: [{ x: 6 }] },
    { body: T`**Lo de abajo nunca puede ser cero.** En $\frac{6}{x - 2} = 3$, la $x$ no puede valer 2. Ese es el valor prohibido. Si tu solución da justo ese, no sirve.`, at: [{ x: 4 }] },
    { body: T`**«Es solución» es un permiso para reemplazar.** Si $x = 1$ es solución de $\frac{x + k}{4} = 2$, ponés 1 en lugar de $x$: $\frac{1 + k}{4} = 2$. Queda $1 + k = 8$, y $k = 7$.`, at: [{ x: 1, k: 7 }] },
  ],
  worked: [valorProhibido(0, 12, -3, 4, 0, 1, 0), parametro({ a: 3, c: 4, p: rat(1, 2), r: 2, x: 2 }, 3, 0)],
  generators,
  mistakeNames: {
    'no-multiplica-todo': 'No multiplicar todos los términos',
    'divide-de-nuevo': 'Dividir cuando había que multiplicar',
    'pasa-sin-cambiar': 'Pasar de lado sin hacer la cuenta contraria',
    'signo-parentesis': 'No cambiar todos los signos después de un menos',
    'suma-directa': 'Juntar fracciones con distinto denominador',
    'signo-prohibido': 'Poner el valor prohibido con el signo cambiado',
    'olvida-prohibido': 'Creer que lo prohibido siempre es cero',
    'signo-al-reemplazar': 'Equivocar un signo al reemplazar o despejar',
    'olvida-abajo': 'Olvidarse del número que divide',
  },
};
