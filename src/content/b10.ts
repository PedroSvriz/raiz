import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { type Rat, eq, rat, toTex } from '../math/rational';
import { formulas } from '../math/texeval';
import { T, choose, exercise, field, mix, notReal, num, par, plus, polyTex } from './build';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent, Step } from './types';
import { realRoots, solvesQuadratic, val } from './verify';

const set = (...xs: Rat[]): Answer => ({ kind: 'ratSet', values: xs });
const neg = (x: Rat) => rat(-x.n, x.d);
const line = (a: number, b: number) => polyTex([a, b]);
const quad = (a: number, b: number, c: number) => polyTex([a, b, c]);
const at = (...xs: Rat[]) => xs.map((x) => ({ x: val(x) }));
const both = (p: Rat, q: Rat) => T`$${toTex(p)}$ y $${toTex(q)}$`;
const square = (n: number) => Number.isInteger(Math.sqrt(n));
const LABEL = T`$x$ puede ser`;

/** kx² - m = 0, con k y m cuadrados después de simplificar. `solved` ya viene despejada. */
function sinB(k: number, m: number, solved: boolean, d: Difficulty, seed: number): Exercise {
  const q = rat(m, k);
  const root = rat(Math.sqrt(q.n), Math.sqrt(q.d));
  const steps: Step[] = [];
  if (!solved) steps.push({
    shown: T`Sumamos ${m} en los dos lados: $${polyTex([k, 0, 0])} = ${m}$`,
    simpler: T`Dejamos solo al $x^2$. Si resta ${m}, para sacarlo se suma.`, uses: 'B8',
  });
  if (k !== 1) steps.push({
    shown: T`Dividimos por ${k}: $x^2 = ${toTex(q)}$`,
    simpler: T`El ${k} está multiplicando. Lo contrario es dividir.`, uses: 'B2',
    ask: { prompt: T`¿Cuánto da $${m} \div ${k}$?`, field: field('', num(q)) },
  });
  steps.push(
    {
      shown: T`Buscamos qué número al cuadrado da $${toTex(q)}$. El positivo es $${toTex(root)}$.`,
      simpler: root.d === 1 ? T`$${root.n} \cdot ${root.n} = ${q.n}$` : T`Raíz de arriba y raíz de abajo: $${root.n} \cdot ${root.n} = ${q.n}$ y $${root.d} \cdot ${root.d} = ${q.d}$.`, uses: 'B4',
      ask: { prompt: T`¿Qué número positivo al cuadrado da $${toTex(q)}$?`, field: field('', num(root)) },
    },
    {
      shown: T`También sirve el negativo. Las soluciones son ${both(root, neg(root))}.`,
      simpler: 'Menos por menos da más: un número negativo al cuadrado también da positivo.', uses: 'B1',
      ask: { prompt: T`¿Y qué número negativo al cuadrado da $${toTex(q)}$?`, field: field('', num(neg(root))) },
    },
  );
  return exercise('B10', 'incompleta', d, seed, {
    prompt: solved ? T`Resolvé: $${polyTex([k, 0, 0])} = ${m}$` : T`Resolvé: $${quad(k, 0, -m)} = 0$`,
    hint: T`Dejá solo al $x^2$ y pensá qué números al cuadrado dan eso. Son dos.`,
    fields: [field(LABEL, set(root, neg(root)))],
    at: at(root, neg(root)),
    steps,
    mistakes: [
      { id: 'solo-positiva', given: [set(root)], message: T`Bien, esa es una. Falta la negativa: $\left(${toTex(neg(root))}\right)^2$ también da $${toTex(q)}$.` },
      !eq(q, root) && { id: 'sin-raiz', given: [set(q, neg(q))], message: T`Llegaste a $x^2$. Falta la raíz: el número que multiplicado por sí mismo da $${toTex(q)}$.` },
      k !== 1 && square(m) && { id: 'olvida-coef', given: [set(rat(Math.sqrt(m)), rat(-Math.sqrt(m)))], message: T`Falta dividir por ${k} antes de hacer la raíz.` },
    ],
  });
}

/** kx² + bx = 0 */
function sinC(k: number, b: number, d: Difficulty, seed: number): Exercise {
  const x = rat(-b, k);
  const inside = line(k, b);
  return exercise('B10', 'incompleta', d, seed, {
    prompt: T`Resolvé: $${quad(k, b, 0)} = 0$`,
    hint: T`Los dos términos tienen $x$. Sacala afuera: si un producto da cero, alguno de los dos es cero.`,
    fields: [field(LABEL, set(rat(0), x))],
    at: at(rat(0), x),
    steps: [
      { shown: T`Sacamos $x$ afuera: $x(${inside}) = 0$`, simpler: T`Los dos términos tienen al menos una $x$. La sacamos y dejamos adentro lo que queda.`, uses: 'B7', ask: { prompt: T`Al sacar la $x$, ¿qué número queda suelto adentro?`, field: field('', num(b)) } },
      { shown: T`Si un producto da cero, alguno es cero. El primero es $x$: da cero con 0.`, simpler: 'La única forma de multiplicar dos cosas y que dé cero es que una de las dos sea cero.', uses: 'B1' },
      { shown: T`El otro es $${inside}$: da cero con $${toTex(x)}$. Las soluciones son ${both(rat(0), x)}.`, simpler: T`Es una ecuación común: pasás el número y dividís.`, uses: 'B8', ask: { prompt: T`¿Con qué valor de $x$ da cero $${inside}$?`, field: field('', num(x)) } },
    ],
    mistakes: [
      { id: 'pierde-cero', given: [set(x)], message: T`Esa está bien, pero se perdió el 0. Pasa cuando dividís todo por $x$: mejor sacala afuera.` },
      { id: 'signo-b', given: [set(rat(0), neg(x))], message: T`El 0 está bien. Probá el otro en $${inside}$: tiene que dar cero.` },
      { id: 'solo-cero', given: [set(rat(0))], message: T`El 0 está bien, y hay otra más: la que hace cero a $${inside}$.` },
    ],
  });
}

const letters = (a: number, b: number, c: number) => T`$a = ${a}$, $b = ${b}$ y $c = ${c}$`;
const under = (a: number, b: number, c: number) => T`${par(b)}^2 - 4 \cdot ${par(a)} \cdot ${par(c)}`;
const firstSteps = (a: number, b: number, c: number): Step[] => {
  const disc = b * b - 4 * a * c;
  return [
    { shown: T`Anotamos los tres números con su signo: ${letters(a, b, c)}`, simpler: T`$a$ acompaña a $x^2$, $b$ acompaña a $x$ y $c$ está suelto. Si no se ve ningún número, es un 1.`, uses: 'B5', ask: { prompt: T`¿Cuánto vale $b$?`, field: field('', num(b)) } },
    { shown: T`Lo de adentro de la raíz: $b^2 - 4ac = ${under(a, b, c)} = ${disc}$`, simpler: T`Por partes: $${par(b)}^2 = ${b * b}$ y $4 \cdot ${par(a)} \cdot ${par(c)} = ${4 * a * c}$. Después restás.`, uses: 'B1', ask: { prompt: T`¿Cuánto da $${under(a, b, c)}$?`, field: field('', num(disc)) } },
  ];
};

/** ax² + bx + c = 0 con dos soluciones, por la fórmula. */
function formula(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const disc = b * b - 4 * a * c;
  const s = Math.sqrt(disc);
  const [p, q] = [rat(-b + s, 2 * a), rat(-b - s, 2 * a)];
  const swapped = b * b + 4 * a * c;
  const s2 = Math.sqrt(swapped);
  return exercise('B10', 'formula', d, seed, {
    prompt: T`Resolvé: $${quad(a, b, c)} = 0$`,
    hint: T`Usá la fórmula: $x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$. Primero anotá $a$, $b$ y $c$ con su signo.`,
    fields: [field(LABEL, set(p, q))],
    at: at(p, q).map((v) => ({ ...v, a, b, c })),
    steps: [
      ...firstSteps(a, b, c),
      { shown: T`Reemplazamos: $x = \frac{-${par(b)} \pm \sqrt{${disc}}}{2 \cdot ${a}} = \frac{${-b} \pm ${s}}{${2 * a}}$`, simpler: T`Al principio va $-b$: el contrario de $${b}$ es $${-b}$. Y la raíz de ${disc} es ${s}.`, uses: 'B4', ask: { prompt: T`¿Cuánto da $\sqrt{${disc}}$?`, field: field('', num(s)) } },
      { shown: T`Con más: $\frac{${-b} + ${s}}{${2 * a}} = ${toTex(p)}$. Con menos: $\frac{${-b} - ${s}}{${2 * a}} = ${toTex(q)}$.`, simpler: T`El $\pm$ son dos cuentas distintas: una sumando y otra restando.`, uses: 'B2', ask: { prompt: T`¿Cuánto da $\frac{${-b} - ${s}}{${2 * a}}$?`, field: field('', num(q)) } },
    ],
    mistakes: [
      { id: 'signo-b', given: [set(neg(p), neg(q))], message: T`Los números están bien, los signos al revés. La fórmula empieza con $-b$, y $b$ es $${b}$.` },
      { id: 'solo-positiva', given: [set(p)], message: T`Esa está bien. El $\pm$ da dos caminos: falta la cuenta con el menos.` },
      { id: 'sin-dividir', given: [set(rat(-b + s), rat(-b - s))], message: T`Falta dividir. Todo lo de arriba se divide por $2a$, que acá es ${2 * a}.` },
      a !== 1 && { id: 'sin-dividir', given: [set(rat(-b + s, 2), rat(-b - s, 2))], message: T`Dividiste por 2, y abajo va $2a$: acá es ${2 * a}.` },
      swapped > 0 && square(swapped) && { id: 'signo-discriminante', given: [set(rat(-b + s2, 2 * a), rat(-b - s2, 2 * a))], message: T`Revisá el signo de $4ac$: con $c = ${c}$, la resta cambia.` },
    ],
  });
}

/** ¿Cuántas soluciones reales? */
function cuantas(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const disc = b * b - 4 * a * c;
  const id = disc < 0 ? '0' : disc === 0 ? '1' : '2';
  const options = { 0: 'Ninguna', 1: 'Una sola', 2: 'Dos distintas' };
  const why = {
    0: T`Da negativo, y ningún número real al cuadrado da negativo: no hay ninguna solución real.`,
    1: 'Da cero. Sumar cero o restar cero es lo mismo: hay una sola solución.',
    2: 'Da positivo. La raíz se suma y se resta: hay dos soluciones distintas.',
  }[id];
  const f = choose('Soluciones reales', id, options);
  const wrong = (other: string, message: string): Mistake | false => other !== id && { id: 'signo-discriminante', given: [{ kind: 'choice', id: other }], message };
  return exercise('B10', 'formula', d, seed, {
    prompt: T`Si igualás a cero $${quad(a, b, c)}$, ¿cuántas soluciones reales hay?`,
    hint: T`No hace falta resolverla. Alcanza con el signo de $b^2 - 4ac$.`,
    fields: [f],
    at: [{ a, b, c }],
    mode: 'elegir',
    steps: [
      ...firstSteps(a, b, c),
      { shown: why, simpler: 'Positivo: dos. Cero: una. Negativo: ninguna, porque no existe la raíz real de un negativo.', uses: 'B4', ask: { prompt: T`Si da $${disc}$, ¿cuántas soluciones reales hay?`, field: f } },
    ],
    mistakes: [
      wrong('0', T`Ninguna es cuando $b^2 - 4ac$ da negativo. Acá da $${disc}$.`),
      wrong('1', T`Una sola es cuando $b^2 - 4ac$ da justo cero. Acá da $${disc}$.`),
      wrong('2', T`Dos es cuando $b^2 - 4ac$ da positivo. Acá da $${disc}$.`),
    ],
  });
}

export interface Shape { p: number; q: number; r: number; s: number; t: number }
/** Coeficientes al pasar todo al lado que deja a x² en positivo. */
const reduced = ({ p, q, r, s, t }: Shape): [number, number, number] => {
  const k = s > 1 ? -1 : 1;
  return [k * (1 - s), k * (2 * p + q - s * t), k * (p * p + q * r)];
};

/** La forma del ítem 1b: (x + p)² + q(x + r) = s·x(x + t). Con s = 0, a la derecha hay un cero. */
export function parcial(shape: Shape, [u, v]: [number, number], d: Difficulty, seed: number): Exercise {
  const { p, q, r, s, t } = shape;
  const [, B, C] = reduced(shape);
  const qt = Math.abs(q) === 1 ? '' : Math.abs(q);
  const right = s === 0 ? '0' : `${s}x(${line(1, t)})`;
  const openRight = s === 0 ? '0' : quad(s, s * t, 0);
  // Con q negativo, el menos les toca a los dos.
  const opened = `${quad(1, 2 * p, p * p)} ${q < 0 ? '-' : '+'} ${line(Math.abs(q), 0)} ${plus(q * r)}`;
  const [ru, rv] = [rat(u), rat(v)];
  const both2 = (x: number, y: number) => set(rat(x), rat(y));
  /** Lo que sale si el cuadrado se abre sin el término del medio. */
  const noMiddle = realRootsOf(1, s > 1 ? B + 2 * p : B - 2 * p, C);
  return exercise('B10', 'parcial', d, seed, {
    prompt: T`Resolvé: $(${line(1, p)})^2 ${q < 0 ? '-' : '+'} ${qt}(${line(1, r)}) = ${right}$`,
    hint: T`Primero abrí los paréntesis. Después pasá todo a un lado, y te queda una cuadrática común.`,
    fields: [field(LABEL, set(ru, rv))],
    at: at(ru, rv),
    mode: d === 3 ? 'papel' : 'escribir',
    steps: [
      { shown: T`El cuadrado: $(${line(1, p)})^2 = ${quad(1, 2 * p, p * p)}$`, simpler: T`Tres partes: $x^2$, el doble producto $2 \cdot ${par(p)} \cdot x$, y $${par(p)}^2 = ${p * p}$.`, uses: 'B6', ask: { prompt: T`En $(${line(1, p)})^2$, ¿qué número acompaña a la $x$ del medio?`, field: field('', num(2 * p)) } },
      { shown: T`Los otros paréntesis: $${opened} = ${openRight}$`, simpler: s === 0 ? T`El ${q} multiplica a los dos: $${q} \cdot ${par(r)} = ${q * r}$.` : T`A la izquierda $${q} \cdot ${par(r)} = ${q * r}$. A la derecha, el $${s}x$ multiplica a los dos.`, uses: 'B5', ask: { prompt: T`¿Cuánto da $${q} \cdot ${par(r)}$?`, field: field('', num(q * r)) } },
      { shown: T`${s === 0 ? 'Juntamos lo parecido' : 'Todo a un solo lado y juntamos'}: $${quad(1, B, C)} = 0$`, simpler: s === 0 ? T`Las $x$ con las $x$ y los números entre ellos.` : T`Conviene pasar al lado que tiene más $x^2$, así queda positivo. Todo lo que pasa cambia de signo.`, uses: 'B5', ask: { prompt: T`¿Qué número queda suelto en la cuadrática?`, field: field('', num(C)) } },
      { shown: T`La resolvemos con la fórmula o buscando dos números. Da ${both(ru, rv)}.`, simpler: T`$${quad(1, B, C)}$ es $(${line(1, -u)})(${line(1, -v)})$. Cada paréntesis da cero con una solución.`, uses: 'B7', ask: { prompt: T`Una solución es $${u}$. ¿Cuál es la otra?`, field: field('', num(v)) } },
    ],
    mistakes: [
      { id: 'signo-b', given: [both2(-u, -v)], message: 'Los números están bien, los signos al revés. Probá uno en la ecuación original.' },
      noMiddle && { id: 'sin-medio', given: [set(...noMiddle)], message: T`Al abrir $(${line(1, p)})^2$ falta el término del medio, el doble producto.` },
      { id: 'solo-positiva', given: [set(rat(Math.max(u, v)))], message: 'Esa está bien. Una cuadrática puede tener dos: falta la otra.' },
    ],
  });
}
function realRootsOf(a: number, b: number, c: number): [Rat, Rat] | null {
  const disc = b * b - 4 * a * c;
  return disc > 0 && square(disc) ? [rat(-b + Math.sqrt(disc), 2 * a), rat(-b - Math.sqrt(disc), 2 * a)] : null;
}

const generators: Generator[] = [
  {
    variant: 'incompleta', verify: solvesQuadratic,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B10', 'incompleta', d));
      const sign = () => r.pick([-1, 1]);
      if (r.chance(0.5)) {
        if (d === 1) { const n = r.int(2, 12); return sinB(1, n * n, r.chance(0.5), d, seed); }
        if (d === 2) { const [k, n] = [r.int(2, 5), r.int(1, 6)]; return sinB(k, k * n * n, r.chance(0.3), d, seed); }
        for (;;) { const [q, n] = [r.int(2, 5), r.int(1, 9)]; const x = rat(n, q); if (x.d === q) return sinB(q * q, n * n, false, d, seed); }
      }
      if (d === 1) return sinC(1, sign() * r.int(2, 12), d, seed);
      if (d === 2) { const k = r.int(2, 6); return sinC(k, sign() * k * r.int(1, 7), d, seed); }
      for (;;) { const [k, b] = [r.int(2, 7), sign() * r.int(1, 12)]; if (rat(b, k).d !== 1) return sinC(k, b, d, seed); }
    },
  },
  {
    variant: 'formula',
    verify: (ex) => {
      const a = ex.fields[0].answer;
      return a.kind === 'choice' ? a.id === String(realRoots(`${formulas(ex.prompt)[0]} = 0`).length) : solvesQuadratic(ex);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B10', 'formula', d));
      const sign = () => r.pick([-1, 1]);
      if (d === 3 && r.chance(0.4)) {
        // La mitad de estas preguntas no tiene solución: 1 de cada 5 en total.
        const want = r.pick([0, 0, 1, 2]);
        if (want === 1) { const [k, m] = [r.int(1, 3), sign() * r.int(1, 6)]; return cuantas(k * k, 2 * k * m, m * m, d, seed); }
        for (;;) {
          const [a, b, c] = [r.int(1, 4), sign() * r.int(1, 9), sign() * r.int(1, 9)];
          const disc = b * b - 4 * a * c;
          if (want === 0 ? disc < 0 : disc > 0) return cuantas(a, b, c, d, seed);
        }
      }
      for (;;) {
        const a = d === 1 ? 1 : d === 2 ? r.pick([1, 1, 2]) : r.int(2, 5);
        const [u, v] = [sign() * r.int(1, d === 1 ? 6 : 9), sign() * r.int(1, d === 1 ? 6 : 9)];
        // a(x - u)(x - v), o (ax - u)(x - v) en la más difícil.
        const [b, c] = d === 3 ? [-u - a * v, u * v] : [-a * (u + v), a * u * v];
        if (b !== 0 && b * b - 4 * a * c > 0 && Math.abs(c) <= 80 && (d !== 3 || rat(u, a).d > 1)) return formula(a, b, c, d, seed);
      }
    },
  },
  notReal({
    variant: 'parcial', verify: solvesQuadratic,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B10', 'parcial', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const shape: Shape = { p: s() * r.int(1, d === 1 ? 4 : 6), q: (d === 1 ? 1 : s()) * r.int(2, 7), r: s() * r.int(1, 7), s: d === 3 ? 2 : 0, t: d === 3 ? s() * r.int(1, 6) : 0 };
        const [A, B, C] = reduced(shape);
        const roots = realRootsOf(A, B, C);
        if (roots && B !== 0 && C !== 0 && roots.every((x) => x.d === 1 && Math.abs(x.n) <= 20)) return parcial(shape, [roots[0].n, roots[1].n], d, seed);
      }
    },
  }),
];

export const B10: SkillContent = {
  id: 'B10',
  cards: [
    { body: T`**Si hay $x^2$, puede haber dos soluciones.** En $x^2 = 25$ sirven el 5 y el $-5$: los dos al cuadrado dan 25.`, at: [{ x: 5 }, { x: -5 }] },
    { body: T`**Sin número suelto, sacá $x$ afuera.** $x^2 - 3x = 0$ es $x(x - 3) = 0$. Un producto da cero si alguno es cero: sirven el 0 y el 3.`, at: [{ x: 0 }, { x: 3 }] },
    { body: T`**Con los tres términos, la fórmula resuelve siempre:** $x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$. Si adentro de la raíz da negativo, no hay solución real.` },
  ],
  worked: [sinC(2, -6, 2, 0), formula(1, -5, 6, 1, 0)],
  generators,
  mistakeNames: {
    'solo-positiva': 'Olvidarse de la segunda solución',
    'sin-raiz': 'No hacer la raíz al final',
    'olvida-coef': 'No dividir antes de hacer la raíz',
    'pierde-cero': 'Dividir por x y perder el cero',
    'solo-cero': 'Quedarse solo con el cero',
    'signo-b': 'Dar las soluciones con el signo cambiado',
    'sin-dividir': 'No dividir todo por 2a',
    'signo-discriminante': 'Leer mal lo que da adentro de la raíz',
    'sin-medio': 'Olvidarse del término del medio al abrir el cuadrado',
  },
};
