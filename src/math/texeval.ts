/**
 * Evalúa fórmulas tal como se muestran en pantalla.
 * Sirve para comprobar, por un camino distinto al que las generó, que lo que se enseña es cierto.
 */
export type Cx = readonly [re: number, im: number];
/** Una letra puede valer un número o un complejo [parte real, parte imaginaria]. */
export type Vars = Record<string, number | Cx>;

const TOKEN = /\s+|\\(?:left|right)\b|\\operatorname\{(?:sen|Re|Im)\}|\\[a-zA-Z]+|\\[,;: ]|\d+|[a-zA-Z]|[-+^(){}[\]=]|./gu;

const real = (x: number): Cx => [x, 0];
const plus = (a: Cx, b: Cx): Cx => [a[0] + b[0], a[1] + b[1]];
const minus = (a: Cx): Cx => [-a[0], -a[1]];
const times = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const divide = (a: Cx, b: Cx): Cx => {
  const n = b[0] ** 2 + b[1] ** 2;
  if (n === 0) throw new RangeError('divide por cero');
  return b[1] === 0 ? [a[0] / b[0], a[1] / b[0]] : [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n];
};
const onlyReal = (z: Cx): number => {
  if (Math.abs(z[1]) > 1e-9 * Math.max(1, Math.abs(z[0]))) throw new Error('no es real');
  return z[0];
};
function power(base: Cx, e: Cx): Cx {
  if (e[1] !== 0) {
    if (base[1] !== 0 || base[0] <= 0) throw new Error('exponente que no sé calcular');
    const [size, turn] = [base[0] ** e[0], e[1] * Math.log(base[0])];
    return [size * Math.cos(turn), size * Math.sin(turn)];
  }
  if (base[0] === 0 && base[1] === 0 && e[0] <= 0) throw new RangeError('divide por cero');
  if (base[1] === 0) return real(base[0] ** e[0]);
  if (!Number.isInteger(e[0])) throw new Error('exponente que no sé calcular');
  let out = real(1);
  for (let i = 0; i < Math.abs(e[0]); i++) out = times(out, base);
  return e[0] < 0 ? divide(real(1), out) : out;
}
/** El argumento entre 0 y 2π. */
function argument([re, im]: Cx): number {
  if (re === 0 && im === 0) throw new RangeError('el cero no tiene argumento');
  const t = Math.atan2(im, re);
  const full = t < 0 ? t + 2 * Math.PI : t;
  return 2 * Math.PI - full < 1e-9 ? 0 : full;
}

class Parser {
  private i = 0;
  private readonly t: string[];
  constructor(tex: string, private readonly vars: Vars) {
    this.t = (tex.match(TOKEN) ?? []).filter((x) => x.trim() !== '' && !/^\\(left|right|[,;: ])$/.test(x));
  }
  private peek() { return this.t[this.i]; }
  private eat(x: string) {
    if (this.t[this.i] !== x) throw new Error(`esperaba ${x} y encontré ${this.t[this.i] ?? 'el final'}`);
    this.i++;
  }
  all(): Cx {
    const v = this.sum();
    if (this.i !== this.t.length) throw new Error(`sobra ${this.t.slice(this.i).join('')}`);
    return v;
  }
  private sum(): Cx {
    // Un menos solo puede abrir la cuenta: «3 - -5» sin paréntesis no se escribe así.
    const negative = this.peek() === '-';
    if (negative) this.i++;
    let v = negative ? minus(this.product()) : this.product();
    while (this.peek() === '+' || this.peek() === '-') v = this.t[this.i++] === '+' ? plus(v, this.product()) : plus(v, minus(this.product()));
    return v;
  }
  private product(): Cx {
    let v = this.power();
    for (;;) {
      const p = this.peek();
      if (p === '\\cdot') { this.i++; v = times(v, this.power()); }
      else if (p === '\\div') { this.i++; v = divide(v, this.power()); }
      else if (p !== undefined && (/^[a-zA-Z\d(]$/.test(p) || /^\d+$/.test(p) || /^\\(frac|sqrt|pi|cos|operatorname|overline|arg)/.test(p))) v = times(v, this.power());
      else return v;
    }
  }
  private power(): Cx {
    const base = this.atom();
    if (this.peek() !== '^') return base;
    this.i++;
    const degrees = (): Cx => real((onlyReal(base) * Math.PI) / 180);
    if (this.peek() === '\\circ') { this.i++; return degrees(); }
    if (this.peek() === '{') {
      if (this.t[this.i + 1] === '\\circ') { this.i += 3; return degrees(); }
      return power(base, this.group());
    }
    const e = this.t[this.i++];
    if (/^\d+$/.test(e ?? '')) {
      // Sin llaves, LaTeX solo sube el primer dígito.
      if (e.length > 1) throw new Error(`exponente sin llaves: ${e}`);
      return power(base, real(Number(e)));
    }
    return power(base, this.letter(e));
  }
  /** Lo que sigue a sen o cos: un solo factor, que puede venir en grados. */
  private angle(): number {
    const v = onlyReal(this.atom());
    if (this.peek() !== '^' || this.t[this.i + 1] !== '\\circ') return v;
    this.i += 2;
    return (v * Math.PI) / 180;
  }
  private group(): Cx { this.eat('{'); const v = this.sum(); this.eat('}'); return v; }
  private inside(): Cx { this.eat('('); const v = this.sum(); this.eat(')'); return v; }
  private letter(x: string | undefined): Cx {
    if (x !== undefined && x in this.vars) { const v = this.vars[x]; return typeof v === 'number' ? real(v) : v; }
    if (x === 'i') return [0, 1];
    if (x === 'e') return real(Math.E);
    throw new Error(`no conozco ${x ?? 'el final'}`);
  }
  private root(): Cx {
    if (this.peek() === '[') {
      this.i++;
      const n = Number(this.t[this.i++]);
      this.eat(']');
      const v = onlyReal(this.group());
      if (!(n >= 2) || v < 0) throw new Error('raíz que no sé calcular');
      return real(v ** (1 / n));
    }
    const v = onlyReal(this.group());
    return v < 0 ? [0, Math.sqrt(-v)] : real(Math.sqrt(v));
  }
  private atom(): Cx {
    const x = this.t[this.i++];
    if (x === undefined) throw new Error('fórmula incompleta');
    if (/^\d+$/.test(x)) return real(Number(x));
    if (x === '(') { this.i--; return this.inside(); }
    if (x === '{') { this.i--; return this.group(); }
    if (x === '|') { const v = this.sum(); this.eat('|'); return real(Math.hypot(...v)); }
    if (x === '\\frac') { const a = this.group(); return divide(a, this.group()); }
    if (x === '\\sqrt') return this.root();
    if (x === '\\pi') return real(Math.PI);
    if (x === '\\cos') return real(Math.cos(this.angle()));
    if (x === '\\operatorname{sen}') return real(Math.sin(this.angle()));
    if (x === '\\operatorname{Re}') return real(this.inside()[0]);
    if (x === '\\operatorname{Im}') return real(this.inside()[1]);
    if (x === '\\arg') return real(argument(this.inside()));
    if (x === '\\overline') { const [re, im] = this.group(); return [re, -im]; }
    if (x === '\\alpha') return this.letter('alpha');
    return this.letter(x);
  }
}

export const evalCx = (tex: string, vars: Vars = {}): Cx => new Parser(tex, vars).all();
export const evalTex = (tex: string, vars: Vars = {}): number => onlyReal(evalCx(tex, vars));

export const formulas = (rich: string): string[] => [...rich.matchAll(/\$([^$]*)\$/g)].map((m) => m[1]);

export const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
export const nearCx = (a: Cx, b: Cx) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-9 * Math.max(1, Math.hypot(...a), Math.hypot(...b));

const ANY: Vars[] = [
  { a: 2, b: 3, c: 5, d: 7, m: 3, n: 2, k: 4, x: 1.5, y: 2.5, p: 1.2, q: 3.4, r: 2.2, z: 0.7 },
  { a: 1.3, b: 0.6, c: 2.1, d: 3.7, m: 2, n: 5, k: 1.9, x: 4.2, y: 0.3, p: 2.8, q: 0.9, r: 1.1, z: 3.3 },
];

/** Lo que no es una igualdad (desigualdades, casilleros vacíos, ±) no se comprueba acá. */
const NOT_CHECKED = /[<>]|\\(le|ge|leq|geq|pm|approx|in|square|text|ldots|dots|to)\b|(?<!\\),/;

/** ¿Es cierta la fórmula? Con letras: para cualquier valor, o en los valores de `at` si se pasan. */
export function holds(formula: string, at?: Vars[]): boolean {
  return formula.split('\\Rightarrow').every((part) => {
    if (NOT_CHECKED.test(part)) return true;
    const sets = at?.length ? at.map((v) => ({ ...ANY[0], ...v })) : ANY;
    if (part.includes('\\neq')) {
      const [l, r] = part.split('\\neq');
      if (/[a-zA-Z]/.test(part.replace(/\\[a-zA-Z]+/g, '')) && r.trim() === '0') return true; // condición de dominio
      return sets.some((v) => !nearCx(evalCx(l, v), evalCx(r, v)));
    }
    const sides = part.split('=');
    if (sides.length < 2) return true;
    return sets.every((v) => {
      const values = sides.map((s) => evalCx(s, v));
      return values.every((x) => nearCx(x, values[0]));
    });
  });
}
