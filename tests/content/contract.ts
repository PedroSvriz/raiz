import { describe, expect, test } from 'vitest';
import type { Exercise, Rich, SkillContent } from '../../src/content/types';
import { skill } from '../../src/engine/skills';
import { type Answer, check } from '../../src/math/answer';
import type { Rat } from '../../src/math/rational';
import { type Vars, formulas, holds } from '../../src/math/texeval';

const SEEDS = 1000;
const WIDE = new Set(['B3', 'B4', 'B11', 'B14']);

export const words = (t: Rich) => t.replace(/\$[^$]*\$/g, ' F ').replace(/\*\*/g, '').split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

function rats(a: Answer): Rat[] {
  switch (a.kind) {
    case 'rat': case 'pi': case 'ineq': return [a.value];
    case 'ratSet': return a.values;
    case 'surd': return [a.coef, { n: a.rad, d: 1 }];
    case 'poly': return a.coefs;
    case 'cx': return [a.re, a.im];
    case 'mono': return [a.coef];
    default: return [];
  }
}

/** Todo texto entra en 40 palabras y toda igualdad escrita es verdadera. */
export function assertText(where: string, text: Rich, at?: Vars[]) {
  if (words(text) > 40) throw new Error(`${where}: ${words(text)} palabras: ${text}`);
  if ((text.match(/\$/g) ?? []).length % 2) throw new Error(`${where}: fórmula sin cerrar: ${text}`);
  if (/undefined|NaN|\[object/.test(text)) throw new Error(`${where}: texto roto: ${text}`);
  for (const f of formulas(text)) {
    if (/(?<![\d}.])1(?=[a-z(])|(?<!\d)0[a-z]|[-+] 0(?!\d)|\^\{?1\}?(?!\d)|[-+]\s*[-+]|\\(cdot|div) -/.test(f)) throw new Error(`${where}: escritura rara: ${f}`);
    let ok: boolean;
    try { ok = holds(f, at); } catch (e) { throw new Error(`${where}: no se puede comprobar «${f}»: ${(e as Error).message}`); }
    if (!ok) throw new Error(`${where}: es falso: ${f}`);
  }
}

export function assertExercise(ex: Exercise, limit: number, names: Record<string, string>) {
  const w = ex.key;
  const fail = (m: string): never => { throw new Error(`${w}: ${m}\n${ex.prompt}`); };
  assertText(`${w} enunciado`, ex.prompt, ex.at);
  assertText(`${w} pista`, ex.hint, ex.at);
  if (ex.fields.length === 0) fail('sin casilleros');
  for (const f of ex.fields) {
    if (check(f.answer, f.answer) !== 'bien') fail('la respuesta correcta no se acepta');
    for (const r of rats(f.answer)) if (Math.abs(r.n) > limit || r.d > limit) fail(`número feo ${r.n}/${r.d}`);
    if (['choice', 'order'].includes(f.answer.kind) !== (f.options !== undefined)) fail('opciones mal puestas');
    if (f.answer.kind === 'order' && [...f.answer.ids].sort().join() !== f.options!.map((o) => o.id).sort().join()) fail('orden con pasos de más o de menos');
    if (f.answer.kind === 'choice') {
      const ids = f.options!.map((o) => o.id);
      const answer = f.answer.id;
      if (new Set(ids).size !== ids.length || !ids.includes(answer)) fail('opciones repetidas o sin la correcta');
      if (new Set(f.options!.map((o) => o.text)).size !== ids.length) fail('dos opciones dicen lo mismo');
    }
  }
  if (ex.steps.length < 2) fail('menos de 2 pasos');
  if (!ex.steps.some((s) => s.ask)) fail('ningún paso pregunta');
  ex.steps.forEach((s, i) => {
    assertText(`${w} paso ${i + 1}`, s.shown, ex.at);
    assertText(`${w} paso ${i + 1} más simple`, s.simpler, ex.at);
    if (s.simpler === s.shown) fail('la explicación simple repite el paso');
    if (s.ask) {
      assertText(`${w} paso ${i + 1} pregunta`, s.ask.prompt, ex.at);
      const a = s.ask.field.answer;
      if (a.kind === 'choice' && !s.ask.field.options!.some((o) => o.id === a.id)) fail('paso sin la opción correcta');
    }
  });
  const same = (a: Answer[], b: Answer[]) => a.every((x, i) => check(x, b[i]) !== 'mal');
  ex.mistakes.forEach((m, i) => {
    assertText(`${w} error ${m.id}`, m.message, ex.at);
    if (!names[m.id]) fail(`error sin nombre: ${m.id}`);
    if (m.given.length !== ex.fields.length) fail('el error no llena todos los casilleros');
    if (same(ex.fields.map((f) => f.answer), m.given)) fail(`el error ${m.id} coincide con lo correcto`);
    if (ex.mistakes.slice(0, i).some((o) => same(o.given, m.given))) fail(`errores repetidos: ${m.id}`);
  });
}

export function contract(content: SkillContent) {
  const limit = WIDE.has(content.id) ? 400 : 200;
  describe(`contenido de ${content.id}`, () => {
    test('tarjetas, ejemplos y errores típicos', () => {
      expect(content.cards.length).toBeGreaterThanOrEqual(1);
      expect(content.cards.length).toBeLessThanOrEqual(3);
      content.cards.forEach((c, i) => assertText(`${content.id} tarjeta ${i + 1}`, c.body, c.at));
      expect(Object.keys(content.mistakeNames).length).toBeGreaterThanOrEqual(3);
      for (const n of Object.values(content.mistakeNames)) expect(words(n)).toBeLessThanOrEqual(14);
      expect(content.worked).toHaveLength(2);
      for (const ex of content.worked) {
        assertExercise(ex, limit, content.mistakeNames);
        if (skill(content.id).needs.length) expect(ex.steps.some((s) => s.uses)).toBe(true);
        for (const s of ex.steps) if (s.uses) expect(s.uses).not.toBe(content.id);
      }
    });
    test('al menos 3 variantes, y 2 de escribir', () => {
      expect(content.generators.length).toBeGreaterThanOrEqual(3);
      const writing = content.generators.filter((g) => ['escribir', 'papel'].includes(g.make(1, 1).mode));
      expect(writing.length).toBeGreaterThanOrEqual(2);
    });
    const seen = new Set<string>();
    for (const g of content.generators) {
      test(`${g.variant}: ${SEEDS} ejercicios por dificultad`, () => {
        for (const d of [1, 2, 3] as const) {
          const prompts = new Set<string>();
          for (let seed = 1; seed <= SEEDS; seed++) {
            const ex = g.make(seed, d);
            assertExercise(ex, limit, content.mistakeNames);
            if (ex.skill !== content.id || ex.variant !== g.variant || ex.difficulty !== d || ex.seed !== seed) throw new Error(`${ex.key}: datos cruzados`);
            if (!g.verify(ex)) throw new Error(`${ex.key}: no verifica: ${ex.prompt} -> ${JSON.stringify(ex.fields.map((f) => f.answer))}`);
            ex.mistakes.forEach((m) => seen.add(m.id));
            prompts.add(ex.prompt + JSON.stringify(ex.fields.map((f) => f.answer)));
          }
          expect(g.make(77, d)).toEqual(g.make(77, d));
          expect(prompts.size, `variedad en dificultad ${d}`).toBeGreaterThanOrEqual(8);
        }
      });
    }
    test('cada error con nombre aparece alguna vez', () => {
      expect(Object.keys(content.mistakeNames).filter((id) => !seen.has(id))).toEqual([]);
    });
  });
}
