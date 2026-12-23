/**
 * Evalúa fórmulas tal como se muestran en pantalla.
 * Sirve para comprobar, por un camino distinto al que las generó, que lo que se enseña es cierto.
 */
export type Vars = Record<string, number>;

const TOKEN = /\s+|\\(?:left|right)\b|\\operatorname\{sen\}|\\[a-zA-Z]+|\\[,;: ]|\d+|[a-zA-Z]|[-+^(){}[\]=]|./gu;

const divide = (a: number, b: number) => {
  if (b === 0) throw new RangeError('divide por cero');
  return a / b;
};
const power = (base: number, e: number) => {
  if (base === 0 && e <= 0) throw new RangeError('divide por cero');
  return base ** e;
};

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
  all(): number {
    const v = this.sum();
    if (this.i !== this.t.length) throw new Error(`sobra ${this.t.slice(this.i).join('')}`);
    return v;
  }
  private sum(): number {
    // Un menos solo puede abrir la cuenta: «3 - -5» sin paréntesis no se escribe así.
    const negative = this.peek() === '-';
    if (negative) this.i++;
    let v = negative ? -this.product() : this.product();
    while (this.peek() === '+' || this.peek() === '-') v = this.t[this.i++] === '+' ? v + this.product() : v - this.product();
    return v;
  }
  private product(): number {
    let v = this.power();
    for (;;) {
      const p = this.peek();
      if (p === '\\cdot') { this.i++; v *= this.power(); }
      else if (p === '\\div') { this.i++; v = divide(v, this.power()); }
      else if (p !== undefined && (/^[a-zA-Z\d(]$/.test(p) || /^\d+$/.test(p) || /^\\(frac|sqrt|pi|cos|operatorname)/.test(p))) v *= this.power();
      else return v;
    }
  }
  private power(): number {
    const base = this.atom();
    if (this.peek() !== '^') return base;
    this.i++;
    if (this.peek() === '\\circ') { this.i++; return (base * Math.PI) / 180; }
    if (this.peek() === '{') {
      if (this.t[this.i + 1] === '\\circ') { this.i += 3; return (base * Math.PI) / 180; }
      return power(base, this.group());
    }
    const e = this.t[this.i++];
    if (/^\d+$/.test(e ?? '')) {
      // Sin llaves, LaTeX solo sube el primer dígito.
      if (e.length > 1) throw new Error(`exponente sin llaves: ${e}`);
      return power(base, Number(e));
    }
    return power(base, this.letter(e));
  }
  /** Lo que sigue a sen o cos: un solo factor, que puede venir en grados. */
  private angle(): number {
    const v = this.atom();
    if (this.peek() !== '^' || this.t[this.i + 1] !== '\\circ') return v;
    this.i += 2;
    return (v * Math.PI) / 180;
  }
  private group(): number { this.eat('{'); const v = this.sum(); this.eat('}'); return v; }
  private letter(x: string | undefined): number {
    if (x === undefined || !/^[a-zA-Z]$/.test(x) || !(x in this.vars)) throw new Error(`no conozco ${x ?? 'el final'}`);
    return this.vars[x];
  }
  private atom(): number {
    const x = this.t[this.i++];
    if (x === undefined) throw new Error('fórmula incompleta');
    if (/^\d+$/.test(x)) return Number(x);
    if (x === '(') { const v = this.sum(); this.eat(')'); return v; }
    if (x === '{') { this.i--; return this.group(); }
    if (x === '\\frac') { const a = this.group(); return divide(a, this.group()); }
    if (x === '\\sqrt') return Math.sqrt(this.group());
    if (x === '\\pi') return Math.PI;
    if (x === '\\cos') return Math.cos(this.angle());
    if (x === '\\operatorname{sen}') return Math.sin(this.angle());
    if (x === '\\alpha' && 'alpha' in this.vars) return this.vars.alpha;
    return this.letter(x);
  }
}

export function evalTex(tex: string, vars: Vars = {}): number {
  return new Parser(tex, vars).all();
}

export const formulas = (rich: string): string[] => [...rich.matchAll(/\$([^$]*)\$/g)].map((m) => m[1]);

export const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const ANY: Vars[] = [
  { a: 2, b: 3, c: 5, d: 7, m: 3, n: 2, k: 4, x: 1.5, y: 2.5, p: 1.2, q: 3.4, r: 2.2, z: 0.7 },
  { a: 1.3, b: 0.6, c: 2.1, d: 3.7, m: 2, n: 5, k: 1.9, x: 4.2, y: 0.3, p: 2.8, q: 0.9, r: 1.1, z: 3.3 },
];

/** Lo que no es una igualdad (desigualdades, casilleros vacíos, ±) no se comprueba acá. */
const NOT_CHECKED = /[<>]|\\(le|ge|leq|geq|pm|approx|in|square|text|ldots|dots|to)\b|,/;

/** ¿Es cierta la fórmula? Con letras: para cualquier valor, o en los valores de `at` si se pasan. */
export function holds(formula: string, at?: Vars[]): boolean {
  return formula.split('\\Rightarrow').every((part) => {
    if (NOT_CHECKED.test(part)) return true;
    const sets = at?.length ? at.map((v) => ({ ...ANY[0], ...v })) : ANY;
    if (part.includes('\\neq')) {
      const [l, r] = part.split('\\neq');
      if (/[a-zA-Z]/.test(part.replace(/\\[a-zA-Z]+/g, '')) && r.trim() === '0') return true; // condición de dominio
      return sets.some((v) => !near(evalTex(l, v), evalTex(r, v)));
    }
    const sides = part.split('=');
    if (sides.length < 2) return true;
    return sets.every((v) => {
      const values = sides.map((s) => evalTex(s, v));
      return values.every((x) => near(x, values[0]));
    });
  });
}
