import { type Rng, makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { type Rat, add, div, eq, mul, rat, sub } from '../math/rational';
import { type Cx, evalCx, formulas, nearCx } from '../math/texeval';
import { QUAD, place, quadOf, refOf, via } from './b14';
import { T, choose, exercise, field, frac, mix, notReal, num } from './build';
import { type Polar, type Surd, angleOf, arg, argVal, expTex, given, notable, polar, sPar, sSquare, sTex, size, sizeVal, turn, value, wrong, zOf } from './complejos';
import { piTex } from './show';
import type { Difficulty, Exercise, Field, Generator, SkillContent, Step } from './types';
import { val } from './verify';

export const TRUE_FALSE = { si: 'Verdadero', no: 'Falso' };
export const verdict = (yes: boolean, label = '¿Verdadero o falso?'): Field => choose(label, yes ? 'si' : 'no', TRUE_FALSE);
export const says = (yes: boolean): Answer => ({ kind: 'choice', id: yes ? 'si' : 'no' });
export const sameAngle = (a: Rat, b: Rat) => eq(turn(a), turn(b));
export const powS = ([c, r]: Surd, n: number): Surd => [c ** n * r ** Math.floor(n / 2), n % 2 ? r : 1];

/** Un número con su letra: escrito en exponencial o como a + bi. */
export interface Num { shown: string; mod: Surd; a: Rat; z: Cx; from?: Polar }
export const expNum = (mod: Surd, a: Rat): Num => ({ shown: expTex(mod, a), mod, a, z: polar(sizeVal(size(mod)), a) });
export const binNum = (p: Polar): Num => ({ shown: zOf(p), mod: p.mod, a: angleOf(p), z: value(p), from: p });
const AXIS = ['a la derecha', 'arriba', 'a la izquierda', 'abajo'];

/** El argumento de un número, en un solo paso. */
export function argLine(n: Num, letter: string): Step {
  const a = piTex(n.a);
  const ask = { prompt: T`¿Cuál es el argumento de $${letter} = ${n.shown}$?`, field: field('', arg(n.a)) };
  if (!n.from) return { shown: T`En $${letter}$ el argumento ya se ve: es $${a}$.`, simpler: T`Es lo que acompaña a la $i$ arriba de la $e$.`, uses: 'C6', ask };
  const { deg } = n.from;
  if (deg % 90 === 0) return { shown: T`$${letter} = ${n.shown}$ está justo en un eje, ${AXIS[deg / 90]}: $\arg(${letter}) = ${a}$`, simpler: T`En los ejes: a la derecha $0$, arriba $\frac{\pi}{2}$, a la izquierda $\pi$, abajo $\frac{3\pi}{2}$.`, uses: 'C5', ask };
  const ref = refOf(deg);
  return {
    shown: T`$${letter} = ${n.shown}$ está en el ${QUAD[quadOf(deg)]} cuadrante: $\arg(${letter}) = ${deg < 90 ? a : `${via(deg, ref)} = ${a}`}$`,
    simpler: T`${ref === 45 ? 'Las dos partes miden lo mismo' : 'Dividiendo por el módulo salen el coseno y el seno'}: forma $${piTex(rat(ref, 180))}$ con el eje, y queda ${place(deg).split(', ')[1]}.`, uses: 'C5', ask,
  };
}

const unit = (n: number) => T`${n === 1 ? '' : n}\pi`;
/** Suma o resta de ángulos, y si se pasa, la misma sin la vuelta de más. */
export function angleSum(a: Rat, b: Rat, sign: 1 | -1): { tex: string; total: Rat; simpler: string } {
  const raw = sign > 0 ? add(a, b) : sub(a, b);
  const total = turn(raw);
  const over = val(raw) >= 2 ? T` - 2\pi` : val(raw) < 0 ? T` + 2\pi` : '';
  const s = sign > 0 ? '+' : '-';
  const common = a.d * rat(a.d, b.d).d;
  const up = (r: Rat) => (r.n * common) / r.d;
  return {
    total, tex: `${piTex(a)} ${s} ${piTex(b)}${over} = ${piTex(total)}`,
    simpler: `${a.d === b.d ? 'Tienen el mismo número abajo: se hace la cuenta arriba.' : T`Con el mismo número abajo: $${frac(unit(up(a)), common)} ${s} ${frac(unit(up(b)), common)}$.`}${over ? T` Una vuelta entera, $2\pi$, no cambia el lugar.` : ''}`,
  };
}

/** Producto o división en forma exponencial. */
export function cuentas(m1: number, a: Rat, m2: number, b: Rat, op: 'por' | 'dividido', d: Difficulty, seed: number): Exercise {
  const by = op === 'por';
  const [z, w] = [expTex([m1, 1], a), expTex([m2, 1], b)];
  const shown = by ? T`${z} \cdot ${w}` : frac(z, w);
  const mod = by ? m1 * m2 : m1 / m2;
  const s = angleSum(a, b, by ? 1 : -1);
  const [Mods, args] = by ? ['multiplican', 'suman'] : ['dividen', 'restan'];
  const badSum = rat(by ? a.n + b.n : a.n - b.n, by || a.d === b.d ? a.d + b.d : Math.abs(a.d - b.d));
  return exercise('C7', 'cuentas', d, seed, {
    prompt: T`¿Qué módulo y qué argumento tiene $${shown}$?`,
    hint: `En forma exponencial, los módulos se ${Mods} y los argumentos se ${args}.`,
    fields: [field('Módulo', num(mod)), field('Argumento', arg(s.total))],
    steps: [
      { shown: T`Los módulos se ${Mods}: $${by ? T`${m1} \cdot ${m2}` : T`${m1} \div ${m2}`} = ${mod}$`, simpler: `Son números comunes: los de adelante de cada $e$.`, uses: 'C6', ask: { prompt: '¿Cuál es el módulo?', field: field('', num(mod)) } },
      { shown: T`Los argumentos se ${args}: $${s.tex}$`, simpler: s.simpler, uses: 'B2', ask: { prompt: '¿Cuál es el argumento?', field: field('', arg(s.total)) } },
      { shown: T`Lo armamos: $${shown} = ${expTex([mod, 1], s.total)}$`, simpler: T`Es la regla de siempre: con la misma base, los exponentes se ${args}.`, uses: 'B3' },
    ],
    reveals: 1,
    mistakes: [
      wrong('suma-modulos', [num(by ? m1 + m2 : m1 - m2), arg(s.total)], `El argumento está bien. Los módulos se ${Mods}: los que se ${args} son los argumentos.`),
      wrong('multiplica-angulos', [num(mod), arg(by ? mul(a, b) : div(a, b))], `El módulo está bien. Los argumentos están arriba, como exponentes: se ${args}.`),
      wrong('suma-fracciones', [num(mod), arg(badSum)], 'El módulo está bien. Para las fracciones hace falta el mismo número abajo: no se hace la cuenta arriba y abajo por separado.'),
    ],
  });
}

/** Los pasos de elevar: módulo y argumento. `of` completa la pregunta: «¿Cuál es el módulo…?». */
export function powerSteps(w: Num, n: number, of: string): { steps: [Step, Step]; mod: Surd; a: Rat } {
  const mod = powS(w.mod, n);
  const raw = mul(w.a, rat(n));
  const a = turn(raw);
  const turns = Math.floor(val(raw) / 2);
  const m = w.mod[1] > 1 ? sPar(w.mod) : sTex(w.mod);
  return {
    mod, a, steps: [
      { shown: T`El módulo se eleva: $${m}^${n} = ${sTex(mod)}$`, simpler: w.mod[1] > 1 ? T`Cada dos raíces iguales se arma un número entero: $${m}^2 = ${sSquare(w.mod)}$.` : T`Es ${w.mod[0]} por sí mismo ${n} veces. No es $${w.mod[0]} \cdot ${n}$.`, uses: 'B3', ask: { prompt: `¿Cuál es el módulo ${of}?`, field: field('', size(mod)) } },
      {
        shown: T`El argumento se multiplica: $${n} \cdot ${/[+-]/.test(piTex(w.a)) ? `(${piTex(w.a)})` : piTex(w.a)} = ${piTex(raw)}$${turns ? T`. Sacando vueltas enteras, queda $${piTex(a)}$` : ''}`,
        simpler: turns ? T`Cada vuelta son $2\pi$ y no cambia el lugar: $${piTex(raw)} - ${unit(2 * turns)} = ${piTex(a)}$` : `Elevar es multiplicarlo por sí mismo ${n} veces: el ángulo se suma ${n} veces.`,
        uses: 'B2', ask: { prompt: `¿Cuál es el argumento ${of}?`, field: field('', arg(a)) },
      },
    ],
  };
}

export function potencia(w: Num, n: number, d: Difficulty, seed: number): Exercise {
  const p = powerSteps(w, n, 'del resultado');
  const shown = T`\left(${w.shown}\right)^${n}`;
  const first: Step[] = w.from ? [{ shown: T`Primero lo pasamos a exponencial: $${w.shown} = ${expTex(w.mod, w.a)}$`, simpler: `El módulo sale con Pitágoras, y está en el ${place(w.from.deg)}.`, uses: 'C6', ask: { prompt: T`¿Cuál es el argumento de $${w.shown}$?`, field: field('', arg(w.a)) } }] : [];
  return exercise('C7', 'potencia', d, seed, {
    prompt: T`¿Qué módulo y qué argumento tiene $${shown}$?`,
    hint: `${w.from ? 'Conviene pasarlo primero a exponencial. ' : ''}Al elevar, el módulo se eleva y el argumento se multiplica.`,
    fields: [field('Módulo', size(p.mod)), field('Argumento', arg(p.a))],
    steps: [...first, ...p.steps, { shown: T`Lo armamos: $${shown} = ${expTex(p.mod, p.a)}$`, simpler: 'Mucho más corto que multiplicar tantas veces.', uses: 'C6' }],
    reveals: first.length + 1,
    mistakes: powerMistakes(w, n, p.mod, p.a).map((m) => wrong(m.id, m.given, m.message)),
  });
}
function powerMistakes(w: Num, n: number, mod: Surd, a: Rat): { id: string; given: (Answer | null)[]; angle: Rat; mod: Surd; message: string }[] {
  const times: Surd = [w.mod[0] * n, w.mod[1]];
  return [
    { id: 'modulo-por-n', mod: times, angle: a, given: [times[1] === mod[1] ? size(times) : null, arg(a)], message: T`El argumento está bien. El módulo se eleva, no se multiplica: es $${w.mod[1] > 1 ? sPar(w.mod) : sTex(w.mod)}^${n}$.` },
    { id: 'angulo-igual', mod, angle: w.a, given: [size(mod), arg(w.a)], message: T`El módulo está bien. Al argumento también le toca: se multiplica por ${n}.` },
  ];
}

/** La forma del ítem 3a: el argumento de un producto. */
export function vfProducto(z: Num, w: Num, claim: Rat, d: Difficulty, seed: number): Exercise {
  const s = angleSum(z.a, w.a, 1);
  const yes = sameAngle(claim, s.total);
  const answers = (x: Rat) => [arg(turn(x)), says(sameAngle(x, claim))];
  return exercise('C7', 'vf-producto', d, seed, {
    prompt: T`Con $z = ${z.shown}$ y $w = ${w.shown}$, ¿es verdad que el argumento de $z \cdot w$ es $${piTex(claim)}$?`,
    hint: 'No hace falta multiplicar: al multiplicar, los argumentos se suman. Buscá el de cada uno.',
    fields: [field(T`Argumento de $z \cdot w$`, arg(s.total)), verdict(yes)],
    at: [{ z: z.z, w: w.z }],
    mode: d === 3 ? 'papel' : 'escribir',
    steps: [
      argLine(z, 'z'), argLine(w, 'w'),
      { shown: T`Al multiplicar se suman: $${s.tex}$`, simpler: s.simpler, uses: 'B2', ask: { prompt: T`¿Cuál es el argumento de $z \cdot w$?`, field: field('', arg(s.total)) } },
      { shown: T`Da $${piTex(s.total)}$ y decía $${piTex(claim)}$: es ${yes ? 'verdadero' : 'falso'}.`, simpler: 'En el parcial, la cuenta que hiciste es la justificación: escribila siempre.', uses: 'C5', ask: { prompt: 'Entonces, ¿verdadero o falso?', field: verdict(yes, '') } },
    ],
    mistakes: [
      wrong('conclusion', [arg(s.total), says(!yes)], T`La cuenta está bien. Compará: te dio $${piTex(s.total)}$ y el enunciado dice $${piTex(claim)}$.`),
      wrong('multiplica-angulos', answers(mul(z.a, w.a)), 'Multiplicaste los argumentos. Se multiplican los módulos; los argumentos se suman.'),
      wrong('resta-angulos', answers(sub(z.a, w.a)), 'Restaste los argumentos: eso es para dividir. Al multiplicar se suman.'),
      wrong('un-solo-angulo', answers(z.a), T`Ese es el argumento de $z$ solo. Falta sumarle el de $w$.`),
      wrong('un-solo-angulo', answers(w.a), T`Ese es el argumento de $w$ solo. Falta sumarle el de $z$.`),
    ],
  });
}

/** La forma del ítem 3c: módulo y argumento de una potencia. */
export function vfPotencia(w: Num, n: number, claim: { mod: Surd; a: Rat }, d: Difficulty, seed: number): Exercise {
  const p = powerSteps(w, n, T`de $w^${n}$`);
  const okMod = sSquare(claim.mod) === sSquare(p.mod);
  const okArg = sameAngle(claim.a, p.a);
  const yes = okMod && okArg;
  const m = w.mod;
  const why = yes ? 'Coinciden los dos: es verdadero.' : `${okMod ? 'El módulo coincide, el argumento no' : okArg ? 'El argumento coincide, el módulo no' : 'No coincide ninguno'}: es falso.`;
  return exercise('C7', 'vf-potencia', d, seed, {
    prompt: T`Con $w = ${w.shown}$, ¿es verdad que $w^${n}$ tiene módulo $${sTex(claim.mod)}$ y argumento $${piTex(claim.a)}$?`,
    hint: T`Buscá el módulo y el argumento de $w$. Al elevar, el módulo se eleva y el argumento se multiplica.`,
    fields: [field(T`Módulo de $w^${n}$`, size(p.mod)), field(T`Argumento de $w^${n}$`, arg(p.a)), verdict(yes)],
    at: [{ w: w.z }],
    mode: d === 3 ? 'papel' : 'escribir',
    steps: [
      { shown: T`El módulo de $w$ es $${sTex(m)}$.`, simpler: !w.from ? T`Es el número de adelante de la $e$.` : w.from.deg % 90 === 0 ? 'Está justo en un eje: es la distancia al centro.' : T`Con Pitágoras: la raíz de ${sSquare(m)}.`, uses: 'C4', ask: { prompt: T`¿Cuál es el módulo de $w$?`, field: field('', size(m)) } },
      argLine(w, 'w'), ...p.steps,
      { shown: why, simpler: 'Tienen que estar bien las dos cosas. Con que falle una, ya es falso.', uses: 'C6', ask: { prompt: 'Entonces, ¿verdadero o falso?', field: verdict(yes, '') } },
    ],
    mistakes: [
      wrong('conclusion', [size(p.mod), arg(p.a), says(!yes)], T`Las cuentas están bien. Compará de nuevo: tienen que coincidir el módulo y el argumento.`),
      ...powerMistakes(w, n, p.mod, p.a).map((x) => wrong(x.id, [...x.given, says(sSquare(x.mod) === sSquare(claim.mod) && sameAngle(x.angle, claim.a))], x.message)),
    ],
  });
}

const ANGLES = [2, 3, 4, 6].flatMap((den) => Array.from({ length: 2 * den - 1 }, (_, i) => rat(i + 1, den)).filter((x) => x.d === den));
const small = (a: Rat) => val(a) < 1;
const [DIAGONAL, REST, AXES3] = [[45, 135, 225, 315], [30, 60, 120, 150, 210, 240, 300, 330], [90, 180, 270]];
/** Un número para el verdadero o falso: exponencial o a + bi, según la dificultad. */
function numFor(r: Rng, kind: 'exp' | 'eje' | 'bin'): Num {
  if (kind === 'exp') return expNum([r.int(2, 6), 1], r.pick(ANGLES.filter(small)));
  if (kind === 'eje') return binNum(notable(r.pick(AXES3), r.int(1, 6)));
  return binNum(notable(r.pick([...DIAGONAL, ...REST]), r.int(1, 4)));
}
/** Potencias que no se van de tamaño. */
const powerFor = (r: Rng, mod: Surd, min = 2) => { const ok = [2, 3, 4, 5, 6, 7, 8].filter((n) => n >= min && sSquare(mod) ** n <= 200 ** 2); return ok.length ? r.pick(ok) : 0; };

const asked = (ex: Exercise, z: Cx) => nearCx(polar(sizeVal(ex.fields[0].answer), argVal(ex.fields[1].answer)), z);
const chosen = (ex: Exercise) => { const a = ex.fields.at(-1)!.answer; return a.kind === 'choice' && a.id === 'si'; };
const inTurn = (a: Rat) => val(a) >= 0 && val(a) < 2;
const cis = (t: number): Cx => [Math.cos(t), Math.sin(t)];
const unitOf = ([re, im]: Cx): Cx => { const r = Math.hypot(re, im); return [re / r, im / r]; };

const generators: Generator[] = [
  {
    variant: 'cuentas',
    verify: (ex) => asked(ex, evalCx(formulas(ex.prompt)[0])) && inTurn(argVal(ex.fields[1].answer)),
    make(seed, d) {
      const r = makeRng(mix(seed, 'C7', 'cuentas', d));
      for (;;) {
        const [a, b] = [r.pick(ANGLES), r.pick(ANGLES)];
        const [m, k] = [r.int(2, 9), r.int(2, 6)];
        const [plus, less] = [val(add(a, b)), val(sub(a, b))];
        if (d === 1 && small(a) && small(b) && m !== k) return cuentas(m, a, k, b, 'por', d, seed);
        if (d === 2 && less > 0) return cuentas(m * k, a, k, b, 'dividido', d, seed);
        if (d === 3 && plus > 2 && r.chance(0.5)) return cuentas(m, a, k, b, 'por', d, seed);
        if (d === 3 && less < 0) return cuentas(m * k, a, k, b, 'dividido', d, seed);
      }
    },
  },
  {
    variant: 'potencia',
    verify: (ex) => asked(ex, evalCx(formulas(ex.prompt)[0])) && inTurn(argVal(ex.fields[1].answer)),
    make(seed, d) {
      const r = makeRng(mix(seed, 'C7', 'potencia', d));
      for (;;) {
        const w = d === 3 ? numFor(r, 'bin') : expNum([r.int(2, 5), 1], r.pick(ANGLES));
        const n = powerFor(r, w.mod, d === 3 ? 3 : 2);
        if (n && (d !== 1 || val(w.a) * n < 2)) return potencia(w, n, d, seed);
      }
    },
  },
  notReal({
    variant: 'vf-producto',
    verify: (ex) => {
      const [z, w] = [unitOf(given(ex, 'z')), unitOf(given(ex, 'w'))];
      const real: Cx = [z[0] * w[0] - z[1] * w[1], z[0] * w[1] + z[1] * w[0]];
      const claim = evalCx(formulas(ex.prompt).at(-1)!)[0];
      return nearCx(cis(val(argVal(ex.fields[0].answer)) * Math.PI), real) && nearCx(cis(claim), real) === chosen(ex);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C7', 'vf-producto', d));
      for (;;) {
        const kinds = d === 1 ? ['exp', 'exp'] as const : d === 2 ? r.pick([['eje', 'exp'], ['exp', 'eje']] as const) : r.pick([['bin', 'eje'], ['eje', 'bin'], ['bin', 'bin']] as const);
        const [z, w] = [numFor(r, kinds[0]), numFor(r, kinds[1])];
        if (z.shown === w.shown) continue;
        const total = turn(add(z.a, w.a));
        // Lo que se afirma cuando es falso sale de un error común, no de cualquier número.
        const lies = [mul(z.a, w.a), sub(z.a, w.a), add(total, rat(1)), z.a].map(turn).filter((x) => !eq(x, total) && x.d <= 12);
        return vfProducto(z, w, r.chance(0.5) || !lies.length ? total : r.pick(lies), d, seed);
      }
    },
  }),
  notReal({
    variant: 'vf-potencia',
    verify: (ex) => {
      const f = formulas(ex.prompt);
      const n = Number(/^w\^(\d)$/.exec(f[1])![1]);
      const w = given(ex, 'w');
      let real: Cx = [1, 0];
      for (let i = 0; i < n; i++) real = [real[0] * w[0] - real[1] * w[1], real[0] * w[1] + real[1] * w[0]];
      const [m, t] = [evalCx(f[2])[0], evalCx(f[3])[0]];
      return asked(ex, real) && nearCx([m * Math.cos(t), m * Math.sin(t)], real) === chosen(ex);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C7', 'vf-potencia', d));
      for (;;) {
        const w = numFor(r, d === 1 ? 'exp' : d === 2 ? 'eje' : 'bin');
        const n = powerFor(r, w.mod, d === 1 ? 2 : 3);
        if (!n || sSquare(w.mod) === 1) continue;
        const p = powerSteps(w, n, T`de $w^${n}$`);
        const lies = [
          { mod: [w.mod[0] * n, w.mod[1]] as Surd, a: p.a }, { mod: p.mod, a: w.a }, { mod: p.mod, a: turn(add(p.a, rat(1))) },
        ].filter((c) => !(sSquare(c.mod) === sSquare(p.mod) && eq(c.a, p.a)));
        return vfPotencia(w, n, r.chance(0.5) || !lies.length ? p : r.pick(lies), d, seed);
      }
    },
  }),
];

export const C7: SkillContent = {
  id: 'C7',
  cards: [
    { body: T`**En exponencial, multiplicar es fácil:** los módulos se multiplican y los argumentos se suman. Para dividir, al revés: se dividen y se restan.` },
    { body: T`**Mirá uno:** $2e^{\frac{\pi}{3}i} \cdot 3e^{\frac{\pi}{6}i} = 6e^{\frac{\pi}{2}i}$. El 6 sale de $2 \cdot 3$, y el ángulo de $\frac{\pi}{3} + \frac{\pi}{6} = \frac{\pi}{2}$.` },
    { body: T`**Para elevar, el módulo se eleva y el argumento se multiplica.** Si el ángulo se pasa de $2\pi$, le sacás vueltas enteras: es el mismo lugar.` },
  ],
  worked: [cuentas(2, rat(1, 3), 4, rat(1, 4), 'por', 1, 0), potencia(binNum(notable(135, 1)), 6, 3, 0)],
  generators,
  mistakeNames: {
    'suma-modulos': 'Sumar o restar los módulos',
    'multiplica-angulos': 'Multiplicar o dividir los argumentos',
    'suma-fracciones': 'Hacer mal la cuenta con fracciones',
    'modulo-por-n': 'Multiplicar el módulo por el exponente en vez de elevarlo',
    'angulo-igual': 'Olvidarse de multiplicar el argumento por el exponente',
    'resta-angulos': 'Restar los argumentos en un producto',
    'un-solo-angulo': 'Usar el argumento de uno solo',
    'conclusion': 'Hacer bien las cuentas y comparar mal',
  },
};
