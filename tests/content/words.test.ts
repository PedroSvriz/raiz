import { describe, expect, test } from 'vitest';
import { exercise, field, num } from '../../src/content/build';
import { toFindError } from '../../src/content/formats';
import { REGISTRY } from '../../src/content/registry';
import { showAnswer } from '../../src/content/show';
import type { Difficulty, Exercise } from '../../src/content/types';
import { makeRng } from '../../src/engine/rng';
import type { SkillId } from '../../src/engine/skills';
import { check } from '../../src/math/answer';
import { rat } from '../../src/math/rational';
import { evalTex, formulas, near } from '../../src/math/texeval';

// El contrato comprueba las cuentas; acá, que lo que se dice con palabras sea cierto para ese ejercicio.
const LEVELS: Difficulty[] = [1, 2, 3];
function all(id: SkillId, variant: string, levels = LEVELS, seeds = 400): Exercise[] {
  const g = REGISTRY[id]!.generators.find((x) => x.variant === variant)!;
  return levels.flatMap((d) => Array.from({ length: seeds }, (_, i) => g.make(i + 1, d)));
}
const talk = (ex: Exercise) => [ex.hint, ...ex.steps.flatMap((s) => [s.shown, s.simpler, s.ask?.prompt ?? '']), ...ex.mistakes.map((m) => m.message)].join(' ');

describe('sumar fracciones con el mismo denominador', () => {
  const fractions = (ex: Exercise) => [...ex.prompt.matchAll(/\\frac\{(-?\d+)\}\{(\d+)\}/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const same = all('B2', 'suma').filter((ex) => { const f = fractions(ex); return f.length === 2 && f[0][1] === f[1][1]; });
  test('nunca dice que los pedazos son distintos ni manda a buscar otro denominador', () => {
    expect(same.length).toBeGreaterThan(100);
    for (const ex of same) expect(talk(ex)).not.toMatch(/distinto tamaño|cortarlos iguales|tabla del|Buscá un denominador/);
  });
  test('sumar también lo de abajo tiene su explicación', () => {
    for (const ex of same.filter((e) => formulas(e.prompt)[0].includes('+'))) {
      const [[a, b], [c, d]] = fractions(ex);
      const typical = ex.mistakes.find((m) => check(num(rat(a + c, b + d)), m.given[0]) === 'bien')!;
      expect(typical.message).toContain('El de abajo no se suma');
    }
  });
});

test('raíces: la ayuda para buscar el cuadrado siempre lleva al más grande', () => {
  for (const ex of all('B4', 'extraer')) {
    const [, n, list] = /Probá dividir (\d+) por ([\d, y]+)/.exec(ex.steps[0].simpler)!;
    const best = Math.max(...list.match(/\d+/g)!.map(Number).filter((s) => Number(n) % s === 0));
    expect(ex.steps[0].shown).toContain(`divide a ${n} es ${best}:`);
  }
});

test('valor prohibido: «no solo la x» corresponde a haber multiplicado solo la x', () => {
  let seen = 0;
  for (const ex of all('B9', 'valor-prohibido')) {
    const m = ex.mistakes.find((x) => x.message.includes('no solo la $x$'));
    const parts = /^\\frac\{([^{}]*)\}\{[^{}]*\} = (-?\d+)$/.exec(formulas(ex.prompt).at(-1)!);
    if (!m || !parts || m.given[0].kind !== 'rat') continue;
    seen++;
    const x = m.given[0].value.n / m.given[0].value.d;
    expect(near(evalTex(parts[1], { x }), Number(parts[2]) * x)).toBe(true);
  }
  expect(seen).toBeGreaterThan(50);
});

test('dominio: si la letra que falta está abajo, no le echa la culpa a un exponente negativo', () => {
  const kinds = new Set<boolean>();
  for (const ex of all('B11', 'parcial')) {
    const below = formulas(ex.prompt).at(-1)!.split('}{').at(-1)!;
    for (const m of ex.mistakes.filter((x) => x.id === 'dominio-parcial')) {
      const chosen = m.given[1].kind === 'choice' ? m.given[1].id : '';
      const missing = chosen === 'a' ? 'b' : 'a';
      kinds.add(below.includes(missing));
      expect(m.message).toContain(below.includes(missing) ? `Falta la $${missing}$: está abajo` : 'exponente negativo');
    }
  }
  expect(kinds.has(true)).toBe(true);
});

test('en la lección, los pasos a la vista no muestran ya el resultado', () => {
  for (const [id, c] of Object.entries(REGISTRY)) {
    for (const g of c!.generators) {
      // Ahí lo que falta es el signo, que es justo lo que se practica.
      if (id === 'B1' && g.variant === 'producto') continue;
      const shown = all(id as SkillId, g.variant, [1], 200).filter((ex) => {
        const last = ex.steps[(ex.reveals ?? ex.steps.length - 1) - 1];
        if (!last) return false;
        const ends = formulas(last.shown).map((f) => f.split('=').at(-1)!.trim());
        const answer = ex.fields.map((f) => formulas(showAnswer(f)));
        // Lo que se elige con palabras, como «Sí», no se puede ver así: se prueba en su tema.
        return answer.every((a) => a.length > 0 && a.every((v) => ends.includes(v)));
      });
      expect(shown.length / 200, `${id} ${g.variant}: ${shown[0]?.prompt}`).toBeLessThan(0.05);
    }
  }
});

test('lo que se pregunta en un paso usa solo letras que ya aparecieron', () => {
  for (const [id, c] of Object.entries(REGISTRY)) for (const g of c!.generators) for (const ex of all(id as SkillId, g.variant, LEVELS, 60)) {
    let seen = ex.prompt;
    for (const s of ex.steps) {
      for (const f of formulas(s.ask?.prompt ?? '')) for (const letter of f.replace(/\\[a-z]+/gi, ' ').match(/[zwu]/g) ?? []) {
        expect(formulas(seen).some((x) => x.replace(/\\[a-z]+/gi, ' ').includes(letter)), `${ex.key}: «${s.ask!.prompt}» nombra ${letter}`).toBe(true);
      }
      seen += s.shown;
    }
  }
});

test('«¿Qué pasó?»: dos errores que dan lo mismo nunca aparecen como opciones enfrentadas', () => {
  const ex = exercise('B4', 'valor', 2, 1, {
    prompt: '', hint: '', fields: [field('', num(rat(2, 9)))], steps: [{ shown: 'a', simpler: 'b' }],
    mistakes: [{ id: 'mitad', given: [num(rat(2, 81))], message: 'm' }, { id: 'raiz-parcial', given: [num(rat(2, 81))], message: 'r' }],
  });
  for (let seed = 1; seed < 60; seed++) {
    const ids = toFindError(ex, makeRng(seed))!.fields[0].options!.map((o) => o.id);
    expect(ids).toContain('mitad');
    expect(ids).not.toContain('raiz-parcial');
    expect(ids.length).toBeGreaterThan(1);
  }
});
