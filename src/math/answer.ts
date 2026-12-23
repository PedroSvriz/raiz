import { type Rat, eq, mul, rat, sub } from './rational';

export type Op = '<' | '<=' | '>' | '>=';

export type Answer =
  /** `simplest` en la esperada: hay que simplificar. En la dada: si vino simplificada. */
  | { kind: 'rat'; value: Rat; simplest?: boolean }
  | { kind: 'ratSet'; values: Rat[] }
  | { kind: 'surd'; coef: Rat; rad: number }
  | { kind: 'pi'; value: Rat; mod2?: boolean }
  /** Un complejo a + bi. */
  | { kind: 'cx'; re: Rat; im: Rat }
  | { kind: 'poly'; coefs: Rat[] }
  | { kind: 'mono'; coef: Rat; exps: Record<string, number> }
  | { kind: 'ineq'; op: Op; value: Rat }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'choice'; id: string }
  | { kind: 'order'; ids: string[] };

/** Un texto por casillero. */
export type RawInput = Record<string, string>;
export type Parsed = { ok: true; value: Answer } | { ok: false; reason: 'incompleto' | 'denominador-cero' };
export type Verdict = 'bien' | 'falta-simplificar' | 'mal';

class Unfinished extends Error {
  constructor(readonly reason: 'incompleto' | 'denominador-cero') { super(reason); }
}

function readRat(text: string | undefined): { value: Rat; reduced: boolean } {
  const m = /^(-?\d+)(?:\/(\d+))?$/.exec((text ?? '').replace('−', '-').trim());
  if (!m) throw new Unfinished('incompleto');
  const n = Number(m[1]);
  const d = m[2] === undefined ? 1 : Number(m[2]);
  if (d === 0) throw new Unfinished('denominador-cero');
  const value = rat(n, d);
  return { value, reduced: m[2] === undefined || (value.d === d && d !== 1) };
}

function readInt(text: string | undefined): number {
  const { value } = readRat(text);
  if (value.d !== 1) throw new Unfinished('incompleto');
  return value.n;
}

function read(kind: Answer['kind'], raw: RawInput): Answer {
  const text = (k: string) => {
    if (!raw[k]) throw new Unfinished('incompleto');
    return raw[k];
  };
  switch (kind) {
    case 'rat': {
      const { value, reduced } = readRat(raw.v);
      return { kind, value, simplest: reduced };
    }
    case 'ratSet': {
      const filled = Object.keys(raw).filter((k) => raw[k] !== '').sort();
      if (filled.length === 0) throw new Unfinished('incompleto');
      return { kind, values: filled.map((k) => readRat(raw[k]).value) };
    }
    case 'surd': {
      if (!raw.coef && !raw.rad) throw new Unfinished('incompleto');
      const coef = raw.coef ? readRat(raw.coef).value : rat(1);
      const rad = raw.rad ? readInt(raw.rad) : 1;
      if (rad < 0) throw new Unfinished('incompleto');
      return { kind, coef, rad };
    }
    case 'pi':
      return { kind, value: readRat(raw.v).value };
    case 'cx':
      return { kind, re: readRat(raw.re).value, im: readRat(raw.im).value };
    case 'poly': {
      const n = Object.keys(raw).length;
      if (n === 0) throw new Unfinished('incompleto');
      return { kind, coefs: Array.from({ length: n }, (_, i) => readRat(raw[`c${i}`]).value) };
    }
    case 'mono': {
      const { coef, ...letters } = raw;
      const exps = Object.fromEntries(Object.entries(letters).map(([k, v]) => [k, readInt(v)]));
      return { kind, coef: readRat(coef).value, exps };
    }
    case 'ineq':
      return { kind, op: text('op') as Op, value: readRat(raw.v).value };
    case 'point':
      return { kind, x: readInt(raw.x), y: readInt(raw.y) };
    case 'choice':
      return { kind, id: text('id') };
    case 'order':
      return { kind, ids: text('ids').split(',') };
  }
}

export function parse(kind: Answer['kind'], raw: RawInput): Parsed {
  try {
    return { ok: true, value: read(kind, raw) };
  } catch (e) {
    if (e instanceof Unfinished) return { ok: false, reason: e.reason };
    // Un número demasiado largo todavía no es una respuesta que se pueda corregir.
    if (e instanceof RangeError) return { ok: false, reason: 'incompleto' };
    throw e;
  }
}

const unique = (xs: Rat[]) => xs.filter((x, i) => xs.findIndex((y) => eq(x, y)) === i);

export function check(expected: Answer, given: Answer): Verdict {
  const ok = (b: boolean): Verdict => (b ? 'bien' : 'mal');
  if (expected.kind === 'rat' && given.kind === 'rat') {
    if (!eq(expected.value, given.value)) return 'mal';
    return expected.simplest && given.simplest === false ? 'falta-simplificar' : 'bien';
  }
  if (expected.kind === 'ratSet' && given.kind === 'ratSet') {
    const a = unique(expected.values);
    const b = unique(given.values);
    return ok(a.length === b.length && a.every((x) => b.some((y) => eq(x, y))));
  }
  if (expected.kind === 'surd' && given.kind === 'surd') {
    const square = (s: { coef: Rat; rad: number }) => mul(mul(s.coef, s.coef), rat(s.rad));
    const sign = (s: { coef: Rat; rad: number }) => (s.rad === 0 ? 0 : Math.sign(s.coef.n));
    if (sign(expected) !== sign(given) || !eq(square(expected), square(given))) return 'mal';
    if (sign(expected) === 0) return 'bien';
    return expected.rad === given.rad ? 'bien' : 'falta-simplificar';
  }
  if (expected.kind === 'pi' && given.kind === 'pi') {
    const diff = sub(expected.value, given.value);
    return ok(expected.mod2 ? diff.d === 1 && diff.n % 2 === 0 : diff.n === 0);
  }
  if (expected.kind === 'cx' && given.kind === 'cx') return ok(eq(expected.re, given.re) && eq(expected.im, given.im));
  if (expected.kind === 'poly' && given.kind === 'poly') {
    return ok(expected.coefs.length === given.coefs.length && expected.coefs.every((c, i) => eq(c, given.coefs[i])));
  }
  if (expected.kind === 'mono' && given.kind === 'mono') {
    const letters = new Set([...Object.keys(expected.exps), ...Object.keys(given.exps)]);
    return ok(eq(expected.coef, given.coef) && [...letters].every((l) => (expected.exps[l] ?? 0) === (given.exps[l] ?? 0)));
  }
  if (expected.kind === 'ineq' && given.kind === 'ineq') return ok(expected.op === given.op && eq(expected.value, given.value));
  if (expected.kind === 'point' && given.kind === 'point') return ok(expected.x === given.x && expected.y === given.y);
  if (expected.kind === 'choice' && given.kind === 'choice') return ok(expected.id === given.id);
  if (expected.kind === 'order' && given.kind === 'order') return ok(expected.ids.join() === given.ids.join());
  return 'mal';
}
