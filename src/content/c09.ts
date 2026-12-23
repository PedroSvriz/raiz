import { type Rng, makeRng } from '../engine/rng';
import type { Answer, Op } from '../math/answer';
import { evalCx, formulas, near } from '../math/texeval';
import { T, choose, exercise, field, mix, notReal, num } from './build';
import { cx, cxVal, given, rootOf, size, sizeLike, sizeVal, wrong, zTex } from './complejos';
import { type Cond, closed, condTex, distTex, inside, less, region } from './region';
import { opTex } from './show';
import type { Difficulty, Exercise, Field, Generator, Mistake, Option, SkillContent, Step } from './types';

type Z = readonly [re: number, im: number];
type Line = Extract<Cond, { kind: 're' | 'im' }>;
type Disk = Extract<Cond, { kind: 'disco' }>;
const FLIP: Record<Op, Op> = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' };
const RIM: Record<Op, Op> = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };
const both = (cs: Cond[]) => cs.map((c) => `$${condTex(c)}$`).join(' y ');
const YES_NO = { si: 'Sí', no: 'No' };

/** Las opciones con dibujo: la correcta y tres con un error cada una. */
interface Draw { id: string; conds: Cond[]; error: string; message: string }
function drawings(right: Cond[]): Draw[] {
  const line = right.find((c): c is Line => c.kind !== 'disco');
  const disk = right.find((c): c is Disk => c.kind === 'disco');
  const swap = (c: Cond, by: (c: Cond) => Cond) => right.map((x) => (x === c ? by(x) : x));
  const rim = right.map((c) => ({ ...c, op: RIM[c.op] }));
  const out: Draw[] = [{ id: 'borde', conds: rim, error: 'borde', message: 'La zona está bien, el borde no. Línea llena es «incluido» y va con «o igual». Línea cortada, sin el igual.' }];
  if (line) {
    const [mine, other] = line.kind === 're' ? ['real', 'costados'] : ['imaginaria', 'arriba o abajo'];
    out.push(
      { id: 'lado', conds: swap(line, (c) => ({ ...c, op: FLIP[c.op] })), error: 'otro-lado', message: T`La línea está bien, el lado no. Probá un punto pintado: ¿cumple $${condTex(line)}$?` },
      { id: 'ejes', conds: swap(line, (c) => ({ ...c, kind: line.kind === 're' ? 'im' : 're' }) as Cond), error: 'cruza-re-im', message: `La parte ${mine} se mide para ${line.kind === 're' ? 'los ' : ''}${other}. Esa línea mide la otra parte.` },
    );
  }
  if (disk) out.push({ id: 'afuera', conds: swap(disk, (c) => ({ ...c, op: FLIP[c.op] })), error: 'otro-lado', message: T`El círculo está bien, la zona no. Acá la distancia ${less(disk.op) ? 'es menor: son los de adentro' : 'es mayor: son los de afuera'}.` });
  if (disk && !line) {
    out.push(disk.x || disk.y
      ? { id: 'centro', conds: [{ ...disk, x: -disk.x, y: -disk.y }], error: 'signo-centro', message: T`El centro está del otro lado. Es lo que se le resta a $z$: acá, $${zTex(disk.x, disk.y)}$.` }
      : { id: 'afuera-borde', conds: [{ ...disk, op: RIM[FLIP[disk.op]] }], error: 'otro-lado', message: 'Revisá las dos cosas: si va adentro o afuera, y si el borde entra.' });
  }
  return out.slice(0, 3);
}
function drawField(right: Cond[], rng: Rng, label = ''): Field {
  const list = rng.shuffle([{ id: 'bien', conds: right }, ...drawings(right)]);
  const options: Option[] = list.map((o, i) => ({ id: o.id, text: `Dibujo ${'ABCD'[i]}`, figure: region(o.conds) }));
  return { label, answer: { kind: 'choice', id: 'bien' }, options, pairs: true };
}
const pick = (id: string): Answer => ({ kind: 'choice', id });

/** Explica de dónde sale cada borde. */
function condStep(c: Cond): Step {
  if (c.kind === 'disco') {
    const middle = c.x || c.y ? T`$${zTex(c.x, c.y)}$` : 'el centro';
    return {
      shown: T`$${distTex(c.x, c.y)}$ es la distancia hasta ${middle}. El borde es un círculo de radio ${c.r}, y van los de ${less(c.op) ? 'adentro' : 'afuera'}.`,
      simpler: T`Todos los puntos que están a distancia ${c.r} forman un círculo. Los que están más ${less(c.op) ? 'cerca quedan adentro' : 'lejos quedan afuera'}.`,
      uses: 'C4', ask: { prompt: T`¿Qué puntos cumplen $${condTex(c)}$?`, field: choose('', less(c.op) ? 'adentro' : 'afuera', { adentro: 'Los de adentro del círculo', afuera: 'Los de afuera' }) },
    };
  }
  const re = c.kind === 're';
  const options = re ? { menos: 'A la izquierda', mas: 'A la derecha' } : { menos: 'Abajo', mas: 'Arriba' };
  return {
    shown: `La parte ${re ? 'real va para los costados' : 'imaginaria va para arriba o abajo'}. El borde es una línea ${re ? 'parada' : 'acostada'} en el $${c.v}$, y van los de ${less(c.op) ? (re ? 'la izquierda' : 'abajo') : re ? 'la derecha' : 'arriba'}.`,
    simpler: T`Todos los de la línea tienen la misma parte ${re ? 'real' : 'imaginaria'}, $${c.v}$. De un lado es más chica y del otro más grande.`,
    uses: 'B12', ask: { prompt: T`¿Dónde están los que cumplen $${condTex(c)}$?`, field: choose('', less(c.op) ? 'menos' : 'mas', options) },
  };
}
const rimStep = (cs: Cond[], f: Field): Step => {
  const kinds = new Set(cs.map((c) => closed(c.op)));
  const say = kinds.size > 1 ? 'Donde dice «o igual», la línea va llena. Donde no, cortada.' : kinds.has(true) ? 'Dice «o igual»: el borde entra y la línea va llena.' : 'No dice «o igual»: el borde no entra y la línea va cortada.';
  return {
    shown: `${say}${cs.length > 1 ? ' La región es donde se cumplen las dos.' : ''}`,
    simpler: cs.length > 1 ? 'Pintá una zona, después la otra. Te quedás solo con lo que se pintó dos veces.' : 'Probá con un punto que esté justo en la línea: ¿cumple o no cumple?',
    uses: 'B12', ask: { prompt: '¿Cuál es el dibujo?', field: { ...f, label: '' } },
  };
};
const HINT = T`$|z|$ es la distancia al centro, $\operatorname{Re}$ mide para los costados e $\operatorname{Im}$ para arriba o abajo.`;

function dibujo(cs: Cond[], d: Difficulty, seed: number, rng: Rng): Exercise {
  const f = drawField(cs, rng);
  return exercise('C9', 'dibujo', d, seed, {
    prompt: `¿Qué dibujo muestra ${both(cs)}?`,
    hint: cs.length > 1 ? `${HINT} Tienen que cumplirse las dos.` : `${HINT} Línea cortada: el borde no entra.`,
    fields: [f],
    mode: 'elegir',
    steps: [...cs.map(condStep), rimStep(cs, f)],
    mistakes: drawings(cs).map((o) => wrong(o.error, [pick(o.id)], o.message)),
  });
}

/** Centro y radio. `form`: cómo viene escrito. */
export function circulo([a, b]: Z, r: number, op: Op, form: 'junto' | 'suelto' | 'xy', d: Difficulty, seed: number): Exercise {
  const part = (l: string, n: number) => (n === 0 ? `${l}^2` : `(${l} ${n < 0 ? '+' : '-'} ${Math.abs(n)})^2`);
  const inner = form === 'junto' ? T`|z - (${zTex(a, b)})|` : distTex(a, b);
  const shown = form === 'xy' ? T`${part('x', a)} + ${part('y', b)} ${opTex[op]} ${r * r}` : T`${inner} ${opTex[op]} ${r}`;
  const center = field('Centro', cx(a, b));
  return exercise('C9', 'circulo', d, seed, {
    prompt: form === 'xy' ? T`Si $z = x + yi$, ¿qué centro y qué radio tiene el círculo $${shown}$?` : T`¿Qué centro y qué radio tiene el círculo $${shown}$?`,
    hint: form === 'xy' ? 'El centro es lo que se resta en cada paréntesis. Y del otro lado está el radio al cuadrado, no el radio.' : T`$|z - c|$ es la distancia de $z$ a $c$. El centro es lo que se le resta a $z$.`,
    fields: [center, field('Radio', num(r))],
    at: [{ x: a, y: b, z: [a, b], c: 0 }],
    steps: [
      form === 'xy'
        ? { shown: T`El centro es lo que se resta: $${a}$ en la $x$ y $${b}$ en la $y$. Es $${zTex(a, b)}$.`, simpler: T`Si dice más, se está restando un negativo. La $x$ es la parte real y la $y$ la imaginaria.`, uses: 'B1', ask: { prompt: '¿Cuál es el centro?', field: { ...center, label: '' } } }
        : { shown: T`Lo escribimos como $z$ menos algo: $|z - (${zTex(a, b)})|$. Ese algo es el centro: $${zTex(a, b)}$.`, simpler: form === 'junto' ? 'Ya viene escrito así: es lo que está entre paréntesis.' : T`Al sacar un menos afuera, cambian los dos signos.`, uses: form === 'junto' ? 'C4' : 'C2', ask: { prompt: T`¿Cuál es el centro?`, field: { ...center, label: '' } } },
      form === 'xy'
        ? { shown: T`A la derecha está el radio al cuadrado: el radio es $\sqrt{${r * r}} = ${r}$.`, simpler: 'Es Pitágoras: los dos cuadrados suman la distancia al cuadrado.', uses: 'B4', ask: { prompt: T`¿Cuánto es $\sqrt{${r * r}}$?`, field: field('', num(r)) } }
        : { shown: `El radio es el número del otro lado: ${r}.`, simpler: 'Es la distancia máxima que se permite desde el centro.', uses: 'C4', ask: { prompt: '¿Cuál es el radio?', field: field('', num(r)) } },
    ],
    mistakes: [
      wrong('signo-centro', [cx(-a, -b), num(r)], T`El radio está bien. El centro es lo que se resta, así que los dos signos son al revés.`),
      form !== 'junto' && wrong('signo-centro', [cx(a, -b), num(r)], T`El radio y la parte real están bien. Revisá el signo de la parte con $i$: el centro es lo que se resta.`),
      form !== 'junto' && wrong('signo-centro', [cx(-a, b), num(r)], T`El radio y la parte con $i$ están bien. Revisá el signo de la parte real: el centro es lo que se resta.`),
      form === 'xy' && wrong('radio-cuadrado', [cx(a, b), num(r * r)], T`El centro está bien. Del otro lado está el radio al cuadrado: falta la raíz.`),
    ],
  });
}

/** ¿Está adentro? Con cuentas: módulo, y la parte que haga falta. */
function pertenece(w: Z, cs: Cond[], d: Difficulty, seed: number): Exercise {
  const [a, b] = w;
  const disk = cs.find((c): c is Disk => c.kind === 'disco')!;
  const line = cs.find((c): c is Line => c.kind !== 'disco');
  const mod = rootOf(a * a + b * b);
  const yes = inside(cs, w);
  const okDisk = inside([disk], w);
  const v = line ? (line.kind === 're' ? a : b) : 0;
  const extra = (x: number) => (line ? [num(x)] : []);
  const answers = (m: Answer | null, x: number, y: boolean) => [m, ...extra(x), pick(y ? 'si' : 'no')];
  const n = a * a + b * b;
  const rim = n === disk.r ** 2 || (line !== undefined && v === line.v);
  const compare = (value: string, c: Cond, ok: boolean) => T`${value} ${ok ? 'cumple' : 'no cumple'} $${condTex(c)}$`;
  const modTex = T`\sqrt{${n}}`;
  return exercise('C9', 'pertenece', d, seed, {
    prompt: T`¿Está $w = ${zTex(a, b)}$ en la región ${both(cs)}?`,
    hint: `Poné el número en lugar de la $z$. ${line ? 'Tiene que cumplir las dos condiciones.' : 'Calculá su módulo y compará.'}`,
    fields: [field(T`$|w|$`, size(mod)), ...(line ? [field(line.kind === 're' ? 'Parte real' : 'Parte imaginaria', num(v))] : []), choose('¿Está en la región?', yes ? 'si' : 'no', YES_NO)],
    at: [{ w }],
    steps: [
      { shown: T`El módulo: $|w| = \sqrt{${a * a} + ${b * b}} = ${modTex}$${mod[1] === 1 ? T`, que es ${mod[0]}` : ''}.${line ? ` ${compare('Eso', disk, okDisk)}.` : ''}`, simpler: T`Para comparar una raíz, compará los cuadrados: ${n} contra ${disk.r} al cuadrado, que es ${disk.r ** 2}.`, uses: 'C4', ask: { prompt: T`¿Cuánto es $|w|$?`, field: field('', size(mod)) } },
      ...(line ? [{ shown: T`La parte ${line.kind === 're' ? 'real' : 'imaginaria'} es $${v}$: ${compare('eso', line, inside([line], w))}.`, simpler: T`Es el número ${line.kind === 're' ? T`que va sin la $i$` : T`que acompaña a la $i$`}. Compará con $${line.v}$ en la recta.`, uses: 'C1' as const, ask: { prompt: T`¿Cuál es la parte ${line.kind === 're' ? 'real' : 'imaginaria'} de $w$?`, field: field('', num(v)) } }] : []),
      { shown: line ? (yes ? 'Cumple las dos: está en la región.' : 'Falla por lo menos una: no está en la región.') : `${compare(T`$${modTex}$`, disk, yes)}: ${yes ? '' : 'no '}está en la región.`, simpler: line ? 'Tienen que cumplirse las dos al mismo tiempo. Con que falle una, ya queda afuera.' : 'Si el borde no entra, estar justo en la línea también es quedar afuera.', uses: 'B12', ask: { prompt: T`¿Está $w$ en la región?`, field: choose('', yes ? 'si' : 'no', YES_NO) } },
    ],
    mistakes: [
      wrong(rim ? 'borde' : 'conclusion', answers(size(mod), v, !yes), rim ? `Las cuentas están bien. Está justo en el borde: solo entra si dice «o igual».` : `Las cuentas están bien. Compará de nuevo: ${line ? 'tienen que cumplirse las dos.' : T`¿$${modTex}$ cumple $${condTex(disk)}$?`}`),
      ...[true, false].map((y) => wrong('suma-lados', answers(sizeLike(mod, [Math.abs(a) + Math.abs(b), 1]), v, y), 'Para el módulo sumaste las dos partes. Va con Pitágoras: la raíz de los cuadrados sumados.')),
      ...[true, false].map((y) => wrong('sin-raiz', answers(sizeLike(mod, [n, 1]), v, y), T`Al módulo le falta la raíz: ese es $|w|^2$.`)),
    ],
  });
}

/** La forma del ítem 2b: dibujar la región y decidir si un número está adentro. */
export function parcial(w: Z, cs: Cond[], d: Difficulty, seed: number, rng: Rng): Exercise {
  const f = drawField(cs, rng, 'Tu dibujo');
  const yes = inside(cs, w);
  const last = choose(T`¿Está $w$ en la región?`, yes ? 'si' : 'no', YES_NO);
  const failed = cs.find((c) => !inside([c], w));
  const n = w[0] ** 2 + w[1] ** 2;
  const why = yes ? 'Cumple las dos condiciones: está en la región.' : failed!.kind === 'disco'
    ? T`$|w| = \sqrt{${n}}$ no cumple $${condTex(failed!)}$: no está en la región.`
    : T`Su parte ${failed!.kind === 're' ? 'real' : 'imaginaria'}, $${failed!.kind === 're' ? w[0] : w[1]}$, no cumple $${condTex(failed!)}$: no está en la región.`;
  const rim = !yes && cs.some((c) => !inside([c], w) && inside([{ ...c, op: RIM[c.op] }], w));
  const wrongs = drawings(cs);
  return exercise('C9', 'pertenece', d, seed, {
    prompt: T`Dibujá la región de los $z$ que cumplen ${both(cs)}. ¿Está adentro $w = ${zTex(...w)}$?`,
    hint: `${HINT} La región es donde se cumplen las dos.`,
    fields: [f, last],
    at: [{ w }],
    mode: 'papel',
    steps: [
      ...cs.map(condStep), rimStep(cs, f),
      { shown: why, simpler: T`Marcá el punto en tu dibujo: ${w[0]} para los costados y ${w[1]} para arriba o abajo. Si dudás por el borde, hacé la cuenta.`, uses: 'C4', ask: { prompt: T`¿Está $w = ${zTex(...w)}$ en la región?`, field: { ...last, label: '' } } },
    ],
    mistakes: [
      wrong(rim ? 'borde' : 'conclusion', [pick('bien'), pick(yes ? 'no' : 'si')], rim ? T`El dibujo está bien. Pero $w$ cae justo en el borde, y ahí el borde no entra.` : T`El dibujo está bien. Ubicá otra vez $w$: ¿cumple las dos condiciones?`),
      ...wrongs.flatMap((o) => ['si', 'no'].map((y): Mistake => ({ id: o.error, given: [pick(o.id), pick(y)], message: o.message }))),
    ],
  });
}

/** Lee las condiciones del enunciado, sin usar las del generador. */
function read(ex: Exercise): Cond[] {
  const OPS: Record<string, Op> = { '<': '<', '\\le': '<=', '>': '>', '\\ge': '>=' };
  return formulas(ex.prompt).flatMap((f): Cond[] => {
    const m = /^(.*?) (<|>|\\le|\\ge) (-?\d+)$/.exec(f);
    if (!m) return [];
    const [op, v] = [OPS[m[2]], Number(m[3])];
    const part = /^\\operatorname\{(Re|Im)\}/.exec(m[1]);
    if (part) return [{ kind: part[1] === 'Re' ? 're' : 'im', op, v }];
    if (!m[1].startsWith('|')) return [];
    // Con z = 0, lo de adentro es menos el centro.
    const [x, y] = evalCx(m[1].slice(1, -1), { z: 0 });
    return [{ kind: 'disco', op, x: 0 - x, y: 0 - y, r: v }];
  });
}
const goodDrawing = (ex: Exercise) => {
  const f = ex.fields[0];
  const cs = read(ex);
  const same = f.options!.filter((o) => o.figure === region(cs));
  return same.length === 1 && f.answer.kind === 'choice' && same[0].id === f.answer.id && new Set(f.options!.map((o) => o.figure)).size === f.options!.length;
};
const last = (ex: Exercise) => { const a = ex.fields.at(-1)!.answer; return a.kind === 'choice' && a.id === 'si'; };

const OPS: Op[] = ['<', '<=', '>', '>='];
const disk = (op: Op, r: number, x = 0, y = 0): Disk => ({ kind: 'disco', op, x, y, r });
/** Un círculo con una franja: la región nunca queda vacía ni la línea pasa por afuera. */
function pair(r: Rng): [Disk, Line] {
  const radius = r.int(2, 4);
  const v = r.pick([-1, 1]) * r.int(1, radius - 1);
  return [disk(r.pick(['<', '<=']), radius), { kind: r.pick(['re', 'im'] as const), op: r.pick(OPS), v }];
}
/** Un número para probar: adentro, justo en el borde o cumpliendo una sola. */
function trial(cs: Cond[], r: Rng): Z {
  for (;;) {
    const w: Z = [r.int(-4, 4), r.int(-4, 4)];
    const good = cs.filter((c) => inside([c], w)).length;
    if (w[0] !== 0 && w[1] !== 0 && (good === cs.length ? r.chance(0.8) : good > 0 && r.chance(0.5))) return w;
  }
}

const generators: Generator[] = [
  {
    variant: 'dibujo', verify: goodDrawing,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C9', 'dibujo', d));
      if (d === 1) return dibujo([disk(r.pick(OPS), r.int(1, 4))], d, seed, r);
      if (d === 3) return dibujo(pair(r), d, seed, r);
      if (r.chance(0.5)) return dibujo([{ kind: r.pick(['re', 'im'] as const), op: r.pick(OPS), v: r.pick([-1, 1]) * r.int(1, 4) }], d, seed, r);
      const n = () => r.pick([-1, 1]) * r.int(1, 2);
      return dibujo([disk(r.pick(OPS), r.int(1, 3), n(), n())], d, seed, r);
    },
  },
  {
    variant: 'circulo',
    verify: (ex) => {
      const f = formulas(ex.prompt).at(-1)!;
      const [left, right] = f.split(/ (?:<|>|\\le|\\ge) /);
      const [a, b] = cxVal(ex.fields[0].answer);
      const r = sizeVal(ex.fields[1].answer);
      // Cuatro puntos a distancia r del centro tienen que caer justo en el borde.
      return [[r, 0], [-r, 0], [0, r], [0, -r]].every(([p, q]) => near(evalCx(left, { x: a + p, y: b + q, z: [a + p, b + q] })[0], Number(right)));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C9', 'circulo', d));
      const s = () => r.pick([-1, 1]);
      const op = r.pick(OPS.slice(0, 2));
      if (d === 1) return circulo([s() * r.int(1, 6), s() * r.int(1, 6)], r.int(1, 9), op, 'junto', d, seed);
      if (d === 2 || r.chance(0.4)) { const z: Z = r.chance(0.25) ? (r.chance(0.5) ? [s() * r.int(1, 6), 0] : [0, s() * r.int(1, 6)]) : [s() * r.int(1, 9), s() * r.int(1, 9)]; return circulo(z, r.int(2, 9), op, 'suelto', d, seed); }
      return circulo([s() * r.int(1, 7), s() * r.int(1, 7)], r.int(2, 9), op, 'xy', d, seed);
    },
  },
  notReal({
    variant: 'pertenece',
    verify: (ex) => {
      const w = given(ex, 'w');
      const cs = read(ex);
      if (last(ex) !== inside(cs, w)) return false;
      return ex.mode === 'papel' ? goodDrawing(ex) : near(sizeVal(ex.fields[0].answer), Math.hypot(...w)) && (cs.length === 1 || near(sizeVal(ex.fields[1].answer), cs[1].kind === 're' ? w[0] : w[1]));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C9', 'pertenece', d));
      const s = () => r.pick([-1, 1]);
      if (d === 1) {
        const w: Z = r.chance(0.3) ? r.pick([[3, 4], [4, 3], [-3, 4], [3, -4], [-4, -3]] as Z[]) : [s() * r.int(1, 6), s() * r.int(1, 6)];
        const m = Math.hypot(...w);
        const near2 = Math.max(1, Math.round(m) + r.pick([-1, 0, 1]));
        return pertenece(w, [disk(r.pick(OPS), Number.isInteger(m) && r.chance(0.5) ? m : near2)], d, seed);
      }
      const cs = pair(r);
      const w = trial(cs, r);
      return d === 2 ? pertenece(w, cs, d, seed) : parcial(w, cs, d, seed, r);
    },
  }),
];

const sample = makeRng(7);
export const C9: SkillContent = {
  id: 'C9',
  cards: [
    { body: T`**$|z|$ es la distancia al centro.** Entonces $|z| < 3$ son todos los que están a menos de 3: el círculo por adentro. El borde va cortado porque no dice «o igual».`, figure: region([disk('<', 3)]) },
    { body: T`**La parte real corta con una línea parada.** $\operatorname{Re}(z) \ge 1$ es todo lo que está del 1 para la derecha. Con $\operatorname{Im}$, la línea es acostada.`, figure: region([{ kind: 're', op: '>=', v: 1 }]) },
    { body: T`**Si el centro no es el 0, es lo que se resta.** $|z - (2 + i)| < 3$ tiene centro en $2 + i$. Si dice $|z + 2|$, el centro es $-2$.` },
  ],
  worked: [parcial([1, 2], [disk('<=', 3), { kind: 'im', op: '>', v: -1 }], 3, 0, sample), circulo([2, -3], 4, '<', 'suelto', 2, 0)],
  generators,
  mistakeNames: {
    'borde': 'Equivocarse con el borde: si entra o no entra',
    'otro-lado': 'Pintar el lado contrario',
    'cruza-re-im': 'Confundir parte real con imaginaria en el plano',
    'signo-centro': 'Poner el centro con el signo cambiado',
    'radio-cuadrado': 'Tomar el radio al cuadrado como el radio',
    'conclusion': 'Hacer bien las cuentas y comparar mal',
    'suma-lados': 'Sumar las dos partes en vez de usar Pitágoras',
    'sin-raiz': 'Olvidarse de la raíz del módulo',
  },
};
