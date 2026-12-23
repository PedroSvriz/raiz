export interface Rat { n: number; d: number }

function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function safe(x: number): number {
  if (!Number.isSafeInteger(x)) throw new RangeError(`Fuera de los enteros seguros: ${x}`);
  return x;
}

export function rat(n: number, d = 1): Rat {
  safe(n); safe(d);
  if (d === 0) throw new RangeError('Denominador cero');
  if (n === 0) return { n: 0, d: 1 };
  const g = gcd(n, d) * Math.sign(d);
  return { n: n / g, d: d / g };
}

export const add = (a: Rat, b: Rat): Rat => rat(safe(a.n * b.d) + safe(b.n * a.d), safe(a.d * b.d));
export const neg = (a: Rat): Rat => rat(-a.n, a.d);
export const sub = (a: Rat, b: Rat): Rat => add(a, neg(b));
export const mul = (a: Rat, b: Rat): Rat => rat(safe(a.n * b.n), safe(a.d * b.d));
export const div = (a: Rat, b: Rat): Rat => rat(safe(a.n * b.d), safe(a.d * b.n));

export function pow(a: Rat, e: number): Rat {
  let out = rat(1);
  const base = e < 0 ? div(rat(1), a) : a;
  for (let i = 0; i < Math.abs(e); i++) out = mul(out, base);
  return out;
}

export const eq = (a: Rat, b: Rat): boolean => a.n === b.n && a.d === b.d;
export const cmp = (a: Rat, b: Rat): -1 | 0 | 1 => Math.sign(safe(a.n * b.d) - safe(b.n * a.d)) as -1 | 0 | 1;

export function toTex(a: Rat): string {
  if (a.d === 1) return String(a.n);
  return `${a.n < 0 ? '-' : ''}\\frac{${Math.abs(a.n)}}{${a.d}}`;
}
