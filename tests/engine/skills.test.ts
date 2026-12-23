import { expect, test } from 'vitest';
import { SKILLS, needsAll, skill } from '../../src/engine/skills';

test('las 14 habilidades de base, en un orden que respeta lo previo', () => {
  expect(SKILLS.map((s) => s.id)).toEqual(Array.from({ length: 14 }, (_, i) => `B${i + 1}`));
  SKILLS.forEach((s, i) => s.needs.forEach((n) => expect(SKILLS.findIndex((x) => x.id === n)).toBeLessThan(i)));
});
test('qué necesita cada una', () => {
  expect(skill('B1').needs).toEqual([]);
  expect(skill('B8').needs).toEqual(['B2', 'B5']);
  expect(skill('B9').needs).toEqual(['B8']);
  expect(skill('B10').needs).toEqual(['B4', 'B6']);
  expect(skill('B11').needs).toEqual(['B3', 'B5']);
  expect(skill('B14').needs).toEqual(['B2', 'B13']);
});
test('todo lo previo, también lo indirecto', () => {
  expect(needsAll('B9').sort()).toEqual(['B1', 'B2', 'B5', 'B8']);
});
