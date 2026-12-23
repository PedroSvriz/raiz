import { describe, expect, test } from 'vitest';
import { dataPrint, notReal } from '../../src/content/build';
import { EXAM, itemOf, mainSkill } from '../../src/content/exam';
import { toFindError, toOrder } from '../../src/content/formats';
import type { Difficulty, Generator } from '../../src/content/types';
import { makeRng } from '../../src/engine/rng';
import { fingerprint } from '../../src/content/build';

test('8 ítems, cada uno con su ejercicio', () => {
  expect(EXAM.items.map((i) => i.id)).toEqual(['1a', '1b', '1c', '2a', '2b', '3a', '3b', '3c']);
  for (const i of EXAM.items) expect(i.generator.make(1, 3).skill).toBe(mainSkill(i));
  expect(EXAM.needed).toBe(4);
});

describe.each(EXAM.items.map((i) => [i.id, i] as const))('ítem %s', (id, item) => {
  const all = Array.from({ length: 1000 }, (_, seed) => item.generator.make(seed, 3));
  test('1.000 semillas: el resultado se comprueba y es la habilidad del ítem', () => {
    for (const ex of all) {
      expect(item.generator.verify(ex), ex.key).toBe(true);
      expect(item.skills).toContain(ex.skill);
    }
  });
  test('se reconoce su forma, pero solo entera y en su versión difícil', () => {
    const rng = makeRng(1);
    expect(itemOf(all[0])).toBe(id);
    expect(itemOf(item.generator.make(0, 1))).toBeNull();
    for (const other of [toOrder(all[0], rng), toFindError(all[0], rng)]) if (other) expect(itemOf(other)).toBeNull();
  });
});

test('si sale justo un enunciado real, se sortea otro', () => {
  const base = EXAM.items[0].generator;
  const [first, second] = [base.make(1, 3), base.make(2, 3)];
  let calls = 0;
  const g: Generator = { ...base, make: (_: number, __: Difficulty) => (calls++ === 0 ? first : second) };
  expect(notReal(g, [fingerprint(first.prompt)]).make(1, 3).prompt).toBe(second.prompt);
});

test('con los mismos datos y otra pregunta también se sortea otro', () => {
  const base = EXAM.items.find((i) => i.id === '3a')!.generator;
  const [first, second] = [base.make(1, 3), base.make(2, 3)];
  const other = { ...first, prompt: first.prompt.replace(/\$[^$]*\$\?$/, '$0$?') };
  expect(other.prompt).not.toBe(first.prompt);
  let calls = 0;
  const g: Generator = { ...base, make: (_: number, __: Difficulty) => (calls++ === 0 ? other : second) };
  expect(notReal(g, [dataPrint(first.prompt)]).make(1, 3).prompt).toBe(second.prompt);
});
